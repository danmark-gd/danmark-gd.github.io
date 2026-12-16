// Redirect target of the Microsoft sign-in. Hands the authorization code back to the launcher.
const params = new URLSearchParams(location.search);
const data = {
  type: 'kubik-auth',
  code: params.get('code'),
  state: params.get('state'),
  error: params.get('error'),
  error_description: params.get('error_description'),
};
// Remove the code from the address bar and history.
history.replaceState(null, '', location.pathname);

// Popup case: tell the launcher window (two channels, in case the opener link was cut).
try {
  const bc = new BroadcastChannel('kubik-auth');
  bc.postMessage(data);
  bc.close();
} catch {
  // BroadcastChannel is optional.
}
try {
  window.opener?.postMessage(data, location.origin);
} catch {
  // The opener may be gone.
}
window.close();

// Still open? Then this was a full-page redirect: keep the result and go back to the launcher.
setTimeout(() => {
  sessionStorage.setItem('kubik-auth-result', JSON.stringify(data));
  location.replace('./#account');
}, 400);
