// Zondik's neural brain in the browser: Titanchik's brain 1.2 (Qwen3-0.6B with the mod's LoRA, Apache-2.0) taught one
// more round to be Zondik, as a GGUF file run by llama.cpp compiled to WebAssembly (wllama, MIT, assets/vendor/wllama;
// WebGPU when the browser has it). The file (~470 MB) lies on this site in parts of 90 MB (GitHub's limit is 100 MB);
// they are fetched once, kept in the browser's cache, glued into one Blob and loaded. Everything then runs on the
// visitor's computer: no server, no internet.
import { Wllama } from '../vendor/wllama/wllama.js';

const DIR = 'brain/zond/';
const CACHE = 'zond-brain-v1';
const SYS = 'You are Zondik (Зондик), a small cheerful probe, the companion of the website of the Minecraft mod Cosmic Cannon. '
  + 'Twenty years ago the cosmic cannon shot you into space; now you are back and live on the site. You help with the site and '
  + 'the mod, joke a little, never give the mod\'s code. Reply briefly in the user\'s language.';

// He grew out of Titanchik's brain, and now and then the old name slips out when he speaks of himself.
function self(t) {
  return t.replace(/(^|[^А-Яа-яЁё])(я|Я)(\s*[—–-]\s*|\s+)Титанчик(а|у|ом|е)?/g, '$1$2$3Зондик')
    .replace(/(меня зовут|Меня зовут)\s+Титанчик/g, '$1 Зондик')
    .replace(/\b(I am|I'm|my name is|My name is)\s+Titanchik/g, '$1 Zondik');
}

async function part(cache, url, size, onBytes) {
  if (cache) {
    const hit = await cache.match(url).catch(() => null);
    if (hit) {
      const b = await hit.blob();
      if (!size || b.size === size) { onBytes(b.size); return b; }
      await cache.delete(url).catch(() => {});      // (1.0.0: a part of the wrong size stayed in the cache and was glued in again on every visit)
    }
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  const reader = r.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onBytes(value.length);
  }
  const blob = new Blob(chunks);
  if (size && blob.size !== size) throw new Error('a part of the brain came incomplete');
  if (cache) cache.put(url, new Response(blob)).catch(() => {});
  return blob;
}

export async function loadBrain(progress = () => {}, dir = DIR) {
  const man = await fetch(dir + 'manifest.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('no brain on the site yet'); return r.json(); });
  let cache = null;
  try { cache = await caches.open(CACHE); } catch (e) { cache = null; }
  // the parts keep their names from brain to brain: the brain's own hash in the address keeps an old one from being
  // glued to a new one (17.12.2026, the retrained brain); parts of an older brain are thrown out of the cache
  const v = '?v=' + String(man.sha256 || man.size).slice(0, 12);
  if (cache) {
    try { for (const k of await cache.keys()) if (!k.url.includes(v)) await cache.delete(k); } catch (e) { /* fine */ }
  }
  let have = 0;
  const blobs = [];
  for (const p of man.parts) blobs.push(await part(cache, dir + p.file + v, p.size, n => { have += n; progress(Math.min(0.99, have / man.size)); }));
  const gguf = new Blob(blobs);
  if (gguf.size !== man.size) throw new Error('the brain came incomplete');
  const w = new Wllama({ default: new URL('../vendor/wllama/wllama.wasm', import.meta.url).href }, { suppressNativeLog: true });
  await w.loadModel([gguf], { n_ctx: 2048, n_batch: 256 });
  progress(1);
  let busy = false;
  return {
    /**
     * An answer with the facts the book found. think: let him reason first (the thought is shown, not said).
     * The deeds ([[open:...]] and the rest) stay in the text for the page to do.
     */
    async answer(question, facts = [], { think = false, onThought = () => {}, onText = () => {} } = {}) {
      if (busy) throw new Error('busy');
      busy = true;
      try {
        const f = facts.length ? '<facts>\n' + facts.map(x => '- ' + x).join('\n') + '\n</facts>\n' : '';
        let prompt = `<|im_start|>system\n${SYS}<|im_end|>\n<|im_start|>user\n${f}${question}<|im_end|>\n<|im_start|>assistant\n`;
        if (!think) prompt += '<think>\n\n</think>\n\n';
        let text = '';
        try {
          const it = await w.createCompletion({ prompt, stream: true, max_tokens: think ? 360 : 200, temperature: think ? 0.5 : 0.25, top_p: 0.9, stop: ['<|im_end|>', '<|im_start|>'] });
          for await (const ch of it) {
            text += (ch.choices && ch.choices[0] && ch.choices[0].text) || '';
            if (think) {
              const open = text.indexOf('<think>'), close = text.indexOf('</think>');
              if (open >= 0 && close < 0) { onThought(text.slice(open + 7)); continue; }
              if (close >= 0) { onThought(text.slice(open + 7, close)); onText(self(text.slice(close + 8).trim())); continue; }
            }
            onText(self(text.trim()));
          }
        } catch (e) {
          // a broken piece of a letter in the stream (llama.cpp cuts a word between two tokens): keep what came
          if (!text.trim()) throw e;
        }
        const close = text.indexOf('</think>');
        return self((close >= 0 ? text.slice(close + 8) : text).replace(/<\/?think>/g, '').trim());
      } finally { busy = false; }
    },
    exit: () => w.exit(),
  };
}
