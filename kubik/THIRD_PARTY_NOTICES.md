# Third-party components

| Component | Where | License | Notes |
|---|---|---|---|
| [fflate](https://github.com/101arrowz/fflate) 0.8.2 | `vendor/fflate.mjs` (included) | MIT, see `vendor/fflate.LICENSE` | zip/jar reading and writing, PNG compression |
| [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) via Fontsource 5.3.1 | `vendor/fonts/` (included) | SIL Open Font License 1.1, see `vendor/fonts/OFL.txt` | headings of the launcher |
| [CheerpJ](https://cheerpj.com) 5.0 | loaded from `cjrtnc.leaningtech.com` at runtime | CheerpJ Community licence | free for non-commercial open-source projects that load it from the CheerpJ CDN and show “Built with CheerpJ” |
| [LWJGL](https://github.com/LWJGL/lwjgl) 2.9.3 | `lwjgl/*.jar`, downloaded by `npm run setup` from Maven Central | BSD-3-Clause | unmodified jars, SHA-256 pinned |
| LWJGL 2 native part for CheerpJ (`liblwjgl.so`) and [gl4es](https://github.com/ptitSeb/gl4es) 1.1.6 (`libgl4es.so`) | `lwjgl/*.so`, downloaded by `npm run setup` from [leaningtech/cheerpj-wasm-libs](https://github.com/leaningtech/cheerpj-wasm-libs) | LWJGL: BSD-3-Clause; gl4es: MIT | WebAssembly builds published by Leaning Technologies for use with CheerpJ; not stored in this repository |
| [Browsercraft](https://github.com/leaningtech/browsercraft) | approach only | Apache-2.0 | the CheerpJ + LWJGL + gl4es set-up and the `lwjgl.js` loader pattern follow Browsercraft and the cheerpj-wasm-libs README |

Game files are not part of Kubik. Each player's browser downloads the official client from Mojang's servers.
