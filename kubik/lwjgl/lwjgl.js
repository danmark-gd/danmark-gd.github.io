// CheerpJ imports this module when LWJGL calls System.loadLibrary("lwjgl").
// It hands CheerpJ the WebAssembly build of LWJGL's native part (liblwjgl.so).
// The module is imported from a blob: URL, so a path relative to this file would not work:
// the page puts the absolute URL in globalThis.KUBIK_LWJGL_URL before starting Java.
const url = globalThis.KUBIK_LWJGL_URL || new URL('lwjgl/liblwjgl.so', self.location.href).href;
const response = await fetch(url);
if (!response.ok) throw new Error(`liblwjgl.so: HTTP ${response.status}`);
const buf = await response.arrayBuffer();
export default {
  wasmModule: buf,
};
