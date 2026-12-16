// Microsoft sign-in, used only to confirm that the player owns Minecraft: Java Edition.
// Flow: Microsoft OAuth (PKCE, in a popup) → Xbox Live → XSTS → Minecraft services.
// Browsers may not call the Xbox and Minecraft endpoints directly (no CORS), so those
// requests go through the site's small relay (proxy/worker.js). Tokens are never stored:
// the launcher keeps only the player name, UUID, the ownership result and its date.
import config from '../../config.js';

const AUTHORIZE = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize';
const TOKEN = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token';
const SCOPE = 'XboxLive.signin offline_access';

const XERR = {
  2148916227: 'Этот аккаунт заблокирован в Xbox.',
  2148916233: 'У этого аккаунта Microsoft ещё нет профиля Xbox. Войдите один раз на minecraft.net, чтобы создать его.',
  2148916235: 'Xbox Live недоступен в стране этого аккаунта.',
  2148916236: 'Нужно подтвердить возраст аккаунта (Южная Корея).',
  2148916237: 'Нужно подтвердить возраст аккаунта (Южная Корея).',
  2148916238: 'Детский аккаунт: взрослый должен добавить его в семейную группу Microsoft.',
  2148916262: 'Сессия Xbox устарела. Попробуйте войти ещё раз.',
};

export function isConfigured() {
  return Boolean(config.microsoftClientId && config.authProxyUrl);
}

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function random(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

export async function pkcePair() {
  const verifier = b64url(random(48));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return { verifier, challenge: b64url(digest) };
}

export function redirectUri() {
  return new URL('auth.html', location.href).href;
}

export function authorizeUrl({ challenge, state }) {
  return `${AUTHORIZE}?${new URLSearchParams({
    client_id: config.microsoftClientId,
    response_type: 'code',
    redirect_uri: redirectUri(),
    scope: SCOPE,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    prompt: 'select_account',
  })}`;
}

/**
 * Waits for auth.html to report back (postMessage or BroadcastChannel).
 * The popup's "closed" flag is not trusted: some sign-in pages cut the link to the opener.
 */
function waitForCode(state, signal) {
  return new Promise((resolve, reject) => {
    const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('kubik-auth') : null;
    const timeout = setTimeout(() => { cleanup(); reject(new Error('Время входа истекло')); }, 10 * 60_000);
    const finish = (data) => {
      if (!data || data.type !== 'kubik-auth' || data.state !== state) return;
      cleanup();
      if (data.error) reject(new Error(data.error_description || data.error));
      else resolve(data.code);
    };
    const onMessage = (e) => { if (e.origin === location.origin) finish(e.data); };
    const onAbort = () => { cleanup(); reject(new Error('Вход отменён')); };
    function cleanup() {
      clearTimeout(timeout);
      window.removeEventListener('message', onMessage);
      signal?.removeEventListener('abort', onAbort);
      channel?.close();
    }
    window.addEventListener('message', onMessage);
    signal?.addEventListener('abort', onAbort);
    if (channel) channel.onmessage = (e) => finish(e.data);
  });
}

async function relay(path, init) {
  const base = config.authProxyUrl.replace(/\/+$/, '');
  const res = await fetch(`${base}${path}`, init);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status: res.status, ok: res.ok, json, text };
}

const jsonPost = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify(body),
});

/** Popup sign-in. Falls back to a full-page redirect if popups are blocked. */
export async function signIn(onStep = () => {}, signal) {
  if (!isConfigured()) throw new Error('Вход через Microsoft на этом сайте не настроен (см. docs/DEPLOY.md).');
  const { verifier, challenge } = await pkcePair();
  const state = b64url(random(16));
  sessionStorage.setItem('kubik-auth', JSON.stringify({ verifier, state }));
  const url = authorizeUrl({ challenge, state });
  const popup = window.open(url, 'kubik-auth', 'width=520,height=700');
  if (!popup) {
    location.assign(url);
    return new Promise(() => {});
  }
  onStep('Ожидаю вход в окне Microsoft…');
  const code = await waitForCode(state, signal);
  return completeSignIn(code, verifier, onStep);
}

/** Called after a redirect-based sign-in, with the result saved by auth.html. */
export async function resumeRedirectSignIn(onStep = () => {}) {
  const raw = sessionStorage.getItem('kubik-auth-result');
  const saved = JSON.parse(sessionStorage.getItem('kubik-auth') || 'null');
  if (!raw || !saved) return null;
  sessionStorage.removeItem('kubik-auth-result');
  const data = JSON.parse(raw);
  if (data.state !== saved.state) throw new Error('Ответ входа не совпал с запросом. Попробуйте ещё раз.');
  if (data.error) throw new Error(data.error_description || data.error);
  return completeSignIn(data.code, saved.verifier, onStep);
}

export async function completeSignIn(code, verifier, onStep = () => {}) {
  onStep('Получаю ключ Microsoft…');
  const tokenRes = await fetch(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.microsoftClientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
      scope: SCOPE,
    }),
  });
  const token = await tokenRes.json();
  if (!tokenRes.ok) throw new Error(`Microsoft: ${token.error_description || token.error || tokenRes.status}`);

  onStep('Вход в Xbox Live…');
  const xbl = await relay('/xbl/user/authenticate', jsonPost({
    Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: `d=${token.access_token}` },
    RelyingParty: 'http://auth.xboxlive.com',
    TokenType: 'JWT',
  }));
  if (!xbl.ok) throw new Error(`Xbox Live: ошибка ${xbl.status}`);
  const userHash = xbl.json?.DisplayClaims?.xui?.[0]?.uhs;

  onStep('Проверка Xbox (XSTS)…');
  const xsts = await relay('/xsts/xsts/authorize', jsonPost({
    Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.json.Token] },
    RelyingParty: 'rp://api.minecraftservices.com/',
    TokenType: 'JWT',
  }));
  if (!xsts.ok) {
    const code = xsts.json?.XErr;
    throw new Error(XERR[code] ?? `Xbox: ошибка ${xsts.status}${code ? ` (${code})` : ''}`);
  }

  onStep('Вход в сервисы Minecraft…');
  const mc = await relay('/mc/authentication/login_with_xbox', jsonPost({
    identityToken: `XBL3.0 x=${userHash};${xsts.json.Token}`,
  }));
  if (mc.status === 403 && /app registration/i.test(mc.text)) {
    throw new Error('Mojang ещё не одобрил приложение Microsoft этого сайта. Владельцу сайта нужно подать заявку: https://aka.ms/mce-reviewappid');
  }
  if (!mc.ok) throw new Error(`Minecraft: ошибка ${mc.status}`);
  const bearer = { headers: { Authorization: `Bearer ${mc.json.access_token}`, Accept: 'application/json' } };

  onStep('Проверка покупки Minecraft: Java Edition…');
  const [ent, profile] = await Promise.all([
    relay('/mc/entitlements/mcstore', bearer),
    relay('/mc/minecraft/profile', bearer),
  ]);
  const items = ent.json?.items?.map((i) => i.name) ?? [];
  const ownsByEntitlement = items.includes('product_minecraft') || items.includes('game_minecraft');
  if (!profile.ok) {
    throw new Error(ownsByEntitlement
      ? 'Игра куплена, но игровой профиль ещё не создан. Запустите официальный лаунчер один раз и выберите ник.'
      : 'На этом аккаунте нет Minecraft: Java Edition. Купить игру можно на minecraft.net.');
  }
  return {
    method: 'microsoft',
    name: profile.json.name,
    uuid: profile.json.id,
    owns: true,
    entitlements: items,
    verifiedAt: Date.now(),
  };
}
