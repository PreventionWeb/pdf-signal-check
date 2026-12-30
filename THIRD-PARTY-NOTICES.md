# References and third party software

PDF Signal Check is independently authored by Ken Hawkins under the Apache License 2.0.

## Reference projects

[PDF-A-go-actionable](https://github.com/khawkins98/PDF-A-go-actionable), Ken Hawkins, MIT. Its browser-local analysis architecture and accessibility checks informed this project. No application modules were copied. Its evidence-to-preview interaction informed the independently authored viewer.

[pdf-a-go-go](https://github.com/khawkins98/pdf-a-go-go), Ken Hawkins, MIT. Its PDF.js rendering and canvas resource management informed the independently authored evidence preview. The bundled pdf-a-go-go viewer that previously showed a sample preview was removed in 2026-10; sample reports are now illustrated with original SVG covers.

## Runtime dependencies

| Software | License | Source |
| --- | --- | --- |
| PDF.js and its distributed decoding assets | Apache 2.0; individual bundled assets may include their own notices | [Mozilla PDF.js](https://github.com/mozilla/pdf.js) |
| pdf-lib | MIT | [pdf-lib](https://github.com/Hopding/pdf-lib) |
| @pdf-lib/fontkit 1.1.1 | MIT | [fontkit](https://github.com/Hopding/fontkit) |
| Transformers.js | Apache 2.0 | [Transformers.js](https://github.com/huggingface/transformers.js) |
| ONNX Runtime, included through Transformers.js | MIT | [ONNX Runtime](https://github.com/microsoft/onnxruntime) |
| xmldom | MIT | [xmldom](https://github.com/xmldom/xmldom) |
| all-MiniLM-L6-v2 model, optional download | Apache 2.0 | [Original model](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2), [ONNX export](https://huggingface.co/Xenova/all-MiniLM-L6-v2) |
| Bekko embedding v1 a8m model, optional download | MIT | [Original model and ONNX file](https://huggingface.co/hotchpotch/bekko-embedding-v1-a8m) |
| Granite embedding 97M multilingual R2 model, optional download | Apache 2.0 | [IBM original model](https://huggingface.co/ibm-granite/granite-embedding-97m-multilingual-r2), [ONNX export](https://huggingface.co/onnx-community/granite-embedding-97m-multilingual-r2-ONNX) |

The build copies dependency license notices into `dist/licenses`. Model files retain the original model terms. Other researched models are not distributed by this application.

The ONNX Runtime notice in `third-party/onnxruntime-LICENSE.txt` was obtained from upstream revision `8d85527a010e294a26b274749f74294b2a32cec5`, matching the installed web runtime's recorded source commit.

## Report font and font embedding

`public/fonts/NotoSans-Regular.ttf` is unmodified Noto Sans Regular from the Noto Project's archived font repository: https://github.com/notofonts/noto-fonts/blob/main/hinted/ttf/NotoSans/NotoSans-Regular.ttf . Copyright 2018 The Noto Project Authors. Licensed under SIL Open Font License 1.1; full notice is bundled at `public/fonts/OFL.txt`. The vendored font's SHA-256 is `b85c38ecea8a7cfb39c24e395a4007474fa5a4fc864f6ee33309eb4948d232d5`. No external font host is contacted at export time.

`@pdf-lib/fontkit` 1.1.1 is the MIT-licensed pdf-lib font embedding library: https://github.com/Hopding/fontkit . Its package metadata and upstream README declare MIT; that distribution omits a standalone license file. The preparation step preserves the upstream README and actual bundled legal comment blocks in `licenses/fontkit-README.txt` and `licenses/fontkit-bundled-NOTICES.txt`. Report fonts are subset into generated PDFs. Font coverage is checked per code point; text outside it uses a conspicuously disclosed browser-raster fallback, not silent transliteration or replacement. Raster fallback depends on fonts available to the browser; tagged replacement text preserves exact Unicode for supporting readers, and detailed JSON retains the original values.

## Mangrove presentation assets

The PreventionWeb theme of [Mangrove 2.2.0](https://github.com/PreventionWeb/undrr-mangrove) (Apache License 2.0) is loaded at runtime from UNDRR’s versioned asset library, https://assets.undrr.org/mangrove/2.2.0/css/style-preventionweb.css, pinned with a Subresource Integrity hash. It is not redistributed in this repository. The stylesheet references Roboto and Roboto Condensed (Apache License 2.0) and Noto Kufi Arabic (SIL OFL 1.1) from the same library.

The application header uses the official UNDRR horizontal logo from the UNDRR asset library. The story retains both UNDRR and PreventionWeb logos. The project’s Apache licence does not relicense these institutional identity assets. See [migration and refresh instructions](docs/MANGROVE.md) for the pinned theme and external-asset policy.

React and React DOM 19.3.1 are distributed under the MIT license; Vite’s React plugin 6.3.1 is MIT. The published `@undrr/undrr-mangrove` 2.2.0 React components are Apache-2.0 and use the same independently attributed CDN theme/fonts/assets described above. Package component imports do not load remote institutional widgets or styles.
