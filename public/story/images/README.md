# Story images (AI-generated)

These JPEG and WebP images are the archival cut-paper backdrop layers, figures, props, and icons in `story.html`. They are **AI-generated** illustrations, not photographs and not hand-made paper.

All 21 raster files in `public/story/images/` currently total 423,885 bytes.

## Initial character, figure, and icon cutouts (2026-10-08)

- Model: Nano Banana 2, Google Gemini 3.1 Flash Image (`google/gemini-3.1-flash-image`), through OpenRouter's `/api/v1/images` endpoint at 1K resolution
- Generated: 2026-10-08
- Initial asset set: 9 generations ($0.61 in total): a figure reference sheet, its re-take on a chroma-key background, two icon sheets, a folder, a laptop and two passports (the first had text and a stamp, so it was rejected). An additional search illustration was added for the 13-scene revision; its generation cost was not recorded with the initial set.
- Processing: keyed locally from a flat #00ff00 background (green spill removed), split into pieces, trimmed and saved as transparent WebP. The page adds its own crisp drop shadow.
- 2026-12-14 halo-cleanup audit: all 14 existing cutouts were inspected against warm cream `#efe7dc`. Six (`assistant.webp`, `laptop.webp`, `nosign.webp`, `passport.webp`, `reader.webp`, `tick.webp`) were kept intact; eight (`folder.webp`, `listener.webp`, `q-coral.webp`, `q-mustard.webp`, `q-purple.webp`, `q-teal.webp`, `search.webp`, `warning.webp`) showed 1–2 px dark/olive chroma-key edge halos and had their outer silhouette boundary RGB replaced locally from nearest clean interior pixels while preserving exact `[width, height]` pixel dimensions.

| File | Dimensions | Bytes | Content |
| --- | --- | --- | --- |
| `reader.webp`, `listener.webp`, `assistant.webp` | `363×481`, `376×492`, `373×344` | 13,552 / 15,474 / 10,288 | A person reading an open book, a person with coral headphones, a sky-blue speech bubble with a white star |
| `tick.webp`, `nosign.webp`, `warning.webp` | `296×296`, `325×325`, `356×323` | 7,280 / 11,408 / 12,174 | A teal tick disc, a red no sign, a mustard warning triangle |
| `q-purple.webp`, `q-teal.webp`, `q-coral.webp`, `q-mustard.webp` | `222×360`, `221×360`, `220×360`, `222×360` | 8,646 / 8,160 / 9,324 / 9,704 | Question marks |
| `folder.webp`, `passport.webp`, `laptop.webp` | `900×728`, `1000×734`, `688×563` | 18,738 / 16,908 / 16,308 | A manila folder, an open passport with blank pages, a paper laptop |
| `search.webp` | `520×492` | 26,014 | A search box, result cards and a magnifier, used for the web search reader |

## Initial prompts (2026-10-08)

Every prompt began with this base:

> Cut-paper collage illustration, flat construction paper with slightly irregular hand-cut edges, visible paper fibre and grain, soft drop shadow as if photographed on a table, stop-motion craft style, bold simple shapes, no outlines, no gradients, no text. Palette strictly: magenta-purple #962987, teal #00807f, coral #d9472b, mustard #f2b134, sky blue #3e9bd6, cream #f2e8d5, ink #2b2340, white paper. Isolated on a plain flat #00ff00 background, centred, generous margin.

The first figure sheet ignored the green background, so every later call added: “IMPORTANT: the entire background is one solid flat chroma-key green colour, pure #00ff00, edge to edge …” and passed the figure sheet as a reference image for consistency. The subject lines were:

- **Figures:** three pieces in a row: a person with short dark hair, warm medium-brown skin and a teal jumper holding an open white book; a person with deep brown skin, short black hair, a magenta-purple jumper and big coral over-ear headphones, eyes closed; a sky-blue rounded speech bubble with a white four-point sparkle star and a tiny mustard sparkle.
- **Icons 1:** a teal circle with a white tick; a red “no” sign; a mustard rounded warning triangle with a white border and an ink exclamation mark; mustard sound-wave arcs (not used: they came out like a broadcast icon, so the page draws its own arcs).
- **Icons 2:** four chunky question marks in purple, teal, coral and mustard.
- **Folder:** a manila folder with a tab, its front blank for a label.
- **Passport:** an open passport lying flat, seen from directly above, a purple cover around two completely blank cream pages, a coral ribbon bookmark.
- **Laptop:** a paper laptop with a dark frame, a blank white screen and an aubergine base.

## Archival backdrop suite & bespoke props (2026-12-14)

- Model: Nano Banana Pro (`google/gemini-3-pro-image`) through OpenRouter at 1K resolution (`scripts/generate-story-art.mjs`)
- Generated: 2026-12-14
- Calls & cost: 8 sequential image generations totalling $1.109878 ($0.970786 across the 7 retained assets + $0.139092 for 1 rejected `pencil` draft that included a detached duplicate eraser fragment). OpenRouter's `/api/v1/images` endpoint returned HTTP 402 `weight_exceeds_budget` under the account's ~$4.12 remaining credit balance (because `/api/v1/images` reserves full 32,768 completion tokens = ~$4.33 without accepting `max_tokens`), so `scripts/generate-story-art.mjs` uses OpenRouter's documented `/api/v1/chat/completions` endpoint (`modalities: ['image', 'text']`, `max_tokens: 4096`, `image_config: { aspect_ratio, image_size: '1K' }`) as an automatic sequential fallback for `google/gemini-3-pro-image`.
- Extraction & processing:
  - `paper-ground.jpg` scaled and centre-cropped cleanly to `1280×720` progressive JPEG.
  - Chroma-keyed assets (`paper-edge-*`, `data-tool.webp`, `cake.webp`, `pencil.webp`) extracted locally in Python (`Pillow` + `NumPy` + `SciPy`): border-seeded flood-fill `#00ff00` keying, interior alpha remapped so `>= 95%` of visible cardstock pixels reach `alpha == 255`, green-spill suppression preserving `#00807f` teal (`G ≈ B`), pale ivory deckle-core bounce neutralisation, and boundary-band (`0 < alpha < 0.95`) high-chroma fringe desaturation toward warm ivory (`#f2e8d5`) at pixel luminance `L = 0.299R + 0.587G + 0.114B` plus a `+38 * (1 - alpha)` luminance lift (never dividing `RGB / alpha`).
  - `paper-edge-left.webp`, `paper-edge-right.webp`, and `paper-edge-bottom.webp` trimmed flush along their outer stage borders at `alpha == 255` with zero transparent perimeter gap and exact aspect-matched sizes (`160×800`, `200×800`, `1280×174`). Props (`data-tool.webp`, `cake.webp`, `pencil.webp`) tightly cropped with 4 px transparent padding.

| File | Dimensions | Bytes | Aspect | Cost (USD) | Content |
| --- | --- | --- | --- | --- | --- |
| `paper-ground.jpg` | `1280×720` | 92,411 | `16:9` | $0.138488 | Continuous warm cream archival cotton board (`#efe7dc`), natural paper fibres and soft diffuse overhead light |
| `paper-edge-left.webp` | `160×800` | 22,986 | `1:5` | $0.138500 | Flush-left dusty magenta-plum (`#8c3b7a`) cotton-rag cardstock strip with hand-torn deckle right edge |
| `paper-edge-right.webp` | `200×800` | 36,186 | `1:4` | $0.138674 | Flush-right archival ocean teal (`#0d7b7a`) cotton-rag cardstock strip with hand-torn deckle left edge |
| `paper-edge-bottom.webp` | `1280×174` | 35,364 | `~7.4:1` | $0.138756 | Flush-bottom warm archival sand (`#e4d3b8`) cotton-rag cardstock strip with wave-like deckle top edge |
| `data-tool.webp` | `580×445` | 24,808 | `~4:3` | $0.138486 | Cut-paper data analytics card: cream sheet, teal header, slate table blocks, sky-blue/teal/coral bar strips, no text |
| `cake.webp` | `400×357` | 18,652 | `~1.12:1` | $0.139290 | Cut-paper two-tier layer cake: mustard-gold sponge layers with scalloped soft pink and coral frosting |
| `pencil.webp` | `500×119` | 9,500 | `~4.2:1` | $0.138592 | Single cut-paper wooden pencil: mustard-gold barrel, coral eraser, silver-cream ferrule, cream cone, dark ink tip |

### 2026-12-14 prompts

- **`paper-ground`** (`16:9`): Full-bleed 16:9 ground of continuous warm cream archival cotton board (#efe7dc), fine natural paper fibres and subtle cold-press grain, soft even diffuse overhead lighting. Quiet, unmarked matte archival cotton paper surface from corner to corner, completely unadorned surface.
- **`paper-edge-left`** (`9:16`): Top-down flatbed photograph of a single flat vertical strip of muted dusty magenta-plum (#8c3b7a) archival cotton-rag cardstock anchored flush along the left, top, and bottom edges of the vertical 9:16 frame, occupying roughly the left quarter of the canvas width. The entire right edge of the strip is an irregular hand-torn deckle tear showing fine real ivory paper fibres and a narrow pale exposed cotton paper core. Softly mottled translucent gouache wash and natural archival matte paper grain within the plum paper. Completely flat paper, no curl, no cast shadow onto the background. Solid flat chroma-key green (#00ff00) fills the entire remaining area to the right of the tear. No text.
- **`paper-edge-right`** (`9:16`): Top-down flatbed photograph of a single flat vertical strip of archival ocean teal (#0d7b7a) cotton-rag cardstock anchored flush along the right, top, and bottom edges of the vertical 9:16 frame, occupying roughly the right third of the canvas width. The entire left edge of the strip is an irregular hand-torn deckle tear showing fine real ivory paper fibres and a narrow pale exposed cotton paper core. Softly mottled translucent gouache wash and natural archival matte paper grain within the teal paper. Completely flat paper, no curl, no cast shadow onto the background. Solid flat chroma-key green (#00ff00) fills the entire remaining area to the left of the tear. No text.
- **`paper-edge-bottom`** (`21:9`): Top-down flatbed photograph of a single flat horizontal strip of warm archival sand (#e4d3b8) cotton-rag cardstock anchored flush along the bottom, left, and right edges of the wide 21:9 frame, occupying roughly the bottom third to half of the canvas height. The entire top edge of the strip is an irregular hand-torn deckle tear with broad gentle organic wave-like changes in height, fine real ivory paper fibres, and a visible pale exposed paper core. Subtle softly mottled warm sand gouache wash and archival matte paper grain. Completely flat paper, no curl, no cast shadow onto the background. Solid flat chroma-key green (#00ff00) fills the entire open area above the tear. No text.
- **`data-tool`** (`1:1`): Cut-paper collage illustration, flat matte construction paper with slightly irregular hand-cut edges, visible cotton paper fibre and grain, stop-motion craft style, bold simple shapes, no outlines, no gradients, no text, no numbers, no letters. A tactile cut-paper data analytics card seen straight-on: a warm cream (#f2e8d5) slightly rounded paper sheet with a solid teal (#00807f) header bar across the top, stacked rows of small muted slate (#5b5170) paper table grid blocks on the left, and layered sky-blue (#3e9bd6), teal (#00807f), and coral (#d9472b) horizontal paper bar strips on the right. Subtle thin paper-layer shadows between internal stacked pieces, completely flat on the table with NO outer drop shadow cast onto the green background. Centred with generous margin on a solid flat pure chroma-key green (#00ff00) background.
- **`cake`** (`1:1`): Cut-paper collage illustration, flat matte construction paper with slightly irregular hand-cut edges, visible cotton paper fibre and grain, stop-motion craft style matching simple flat hand-cut characters, bold simple shapes, no outlines, no gradients, no text. A charming simple two-tier cut-paper layer cake viewed straight-on from the side: warm mustard-gold (#f2b134) sponge cake layers stacked with thick scalloped soft pink (#f4a7b9) and coral (#d9472b) paper frosting piped across the top and dripping gently along the upper rim, plus a tiny coral paper swirl on top. Subtle internal paper-layer shadows between stacked paper pieces, NO outer drop shadow cast onto the green background. Centred with generous margin on a solid flat pure chroma-key green (#00ff00) background.
- **`pencil`** (`16:9`): Cut-paper collage illustration, flat matte construction paper with slightly irregular hand-cut edges, visible cotton paper fibre and grain, stop-motion craft style, bold simple shapes, no outlines, no gradients, no text. ONE SINGLE isolated hand-cut paper wooden pencil lying horizontally across the centre with a very gentle 8-degree tilt (strictly one pencil only, no extra pieces, no detached parts, no duplicate eraser): warm mustard-gold (#f2b134) paper barrel, coral (#d9472b) rounded paper eraser on the left end, light silver-cream (#dcd5ca) paper ferrule band, warm cream (#f2e8d5) triangular wood cone and dark ink (#2b2340) pencil point on the right end. Subtle internal paper-layer shadows between stacked pieces, NO outer drop shadow cast onto the green background. Centred with generous margin on a solid flat pure chroma-key green (#00ff00) background.

Everything that carries meaning stays as code: captions, word strips, letter tiles, the bar chart and its values, extracted text, step tags and their order, the saved title, pins, the headline in the cameo and the stamps.
