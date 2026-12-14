// Generate and process the cut-paper backdrop suite and bespoke prop cutouts for story.html.
// Run with OPENROUTER_API_KEY in the environment (never stored or logged):
//   node --env-file=<path-to-.env> scripts/generate-story-art.mjs
// Options:
//   --dry-run           Print planned jobs without making API calls or writing outputs
//   --only <names>      Comma-separated subset of asset names (e.g. paper-ground,cake)
//   --force             Force paid regeneration even if untouched provider originals exist
//   --reprocess         Re-run local Python extraction from saved scratch originals (no API calls)

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const MODEL = 'google/gemini-3-pro-image';
export const OPENROUTER_IMAGES_URL = 'https://openrouter.ai/api/v1/images';
export const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const SCRATCH_DIR = process.env.STORY_SCRATCH_DIR || resolve(tmpdir(), 'pdf-signal-check-story-art');

const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));
const OUT_DIR = resolve(ROOT_DIR, 'public/story/images');
const ORIGINALS_DIR = resolve(SCRATCH_DIR, 'originals');

export const ASSETS = [
  {
    name: 'paper-ground',
    kind: 'ground',
    outFile: 'paper-ground.jpg',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    maxBytes: 220 * 1024,
    prompt:
      'Full-bleed 16:9 ground of continuous warm cream archival cotton board (#efe7dc), fine natural paper fibres and subtle cold-press grain, soft even diffuse overhead lighting. Quiet, unmarked matte archival cotton paper surface from corner to corner, completely unadorned surface.',
  },
  {
    name: 'paper-edge-left',
    kind: 'edge',
    side: 'left',
    outFile: 'paper-edge-left.webp',
    aspectRatio: '9:16',
    width: 160,
    height: 800,
    maxBytes: 60 * 1024,
    prompt:
      'Top-down flatbed photograph of a single flat vertical strip of muted dusty magenta-plum (#8c3b7a) archival cotton-rag cardstock anchored flush along the left, top, and bottom edges of the vertical 9:16 frame, occupying roughly the left quarter of the canvas width. The entire right edge of the strip is an irregular hand-torn deckle tear showing fine real ivory paper fibres and a narrow pale exposed cotton paper core. Softly mottled translucent gouache wash and natural archival matte paper grain within the plum paper. Completely flat paper, no curl, no cast shadow onto the background. Solid flat chroma-key green (#00ff00) fills the entire remaining area to the right of the tear. No text.',
  },
  {
    name: 'paper-edge-right',
    kind: 'edge',
    side: 'right',
    outFile: 'paper-edge-right.webp',
    aspectRatio: '9:16',
    width: 200,
    height: 800,
    maxBytes: 60 * 1024,
    prompt:
      'Top-down flatbed photograph of a single flat vertical strip of archival ocean teal (#0d7b7a) cotton-rag cardstock anchored flush along the right, top, and bottom edges of the vertical 9:16 frame, occupying roughly the right third of the canvas width. The entire left edge of the strip is an irregular hand-torn deckle tear showing fine real ivory paper fibres and a narrow pale exposed cotton paper core. Softly mottled translucent gouache wash and natural archival matte paper grain within the teal paper. Completely flat paper, no curl, no cast shadow onto the background. Solid flat chroma-key green (#00ff00) fills the entire remaining area to the left of the tear. No text.',
  },
  {
    name: 'paper-edge-bottom',
    kind: 'edge',
    side: 'bottom',
    outFile: 'paper-edge-bottom.webp',
    aspectRatio: '21:9',
    width: 1280,
    height: 174,
    maxBytes: 75 * 1024,
    prompt:
      'Top-down flatbed photograph of a single flat horizontal strip of warm archival sand (#e4d3b8) cotton-rag cardstock anchored flush along the bottom, left, and right edges of the wide 21:9 frame, occupying roughly the bottom third to half of the canvas height. The entire top edge of the strip is an irregular hand-torn deckle tear with broad gentle organic wave-like changes in height, fine real ivory paper fibres, and a visible pale exposed paper core. Subtle softly mottled warm sand gouache wash and archival matte paper grain. Completely flat paper, no curl, no cast shadow onto the background. Solid flat chroma-key green (#00ff00) fills the entire open area above the tear. No text.',
  },
  {
    name: 'data-tool',
    kind: 'prop',
    outFile: 'data-tool.webp',
    aspectRatio: '1:1',
    targetWidth: 580,
    pad: 4,
    prompt:
      'Cut-paper collage illustration, flat matte construction paper with slightly irregular hand-cut edges, visible cotton paper fibre and grain, stop-motion craft style, bold simple shapes, no outlines, no gradients, no text, no numbers, no letters. A tactile cut-paper data analytics card seen straight-on: a warm cream (#f2e8d5) slightly rounded paper sheet with a solid teal (#00807f) header bar across the top, stacked rows of small muted slate (#5b5170) paper table grid blocks on the left, and layered sky-blue (#3e9bd6), teal (#00807f), and coral (#d9472b) horizontal paper bar strips on the right. Subtle thin paper-layer shadows between internal stacked pieces, completely flat on the table with NO outer drop shadow cast onto the green background. Centred with generous margin on a solid flat pure chroma-key green (#00ff00) background.',
  },
  {
    name: 'cake',
    kind: 'prop',
    outFile: 'cake.webp',
    aspectRatio: '1:1',
    targetWidth: 400,
    pad: 4,
    prompt:
      'Cut-paper collage illustration, flat matte construction paper with slightly irregular hand-cut edges, visible cotton paper fibre and grain, stop-motion craft style matching simple flat hand-cut characters, bold simple shapes, no outlines, no gradients, no text. A charming simple two-tier cut-paper layer cake viewed straight-on from the side: warm mustard-gold (#f2b134) sponge cake layers stacked with thick scalloped soft pink (#f4a7b9) and coral (#d9472b) paper frosting piped across the top and dripping gently along the upper rim, plus a tiny coral paper swirl on top. Subtle internal paper-layer shadows between stacked paper pieces, NO outer drop shadow cast onto the green background. Centred with generous margin on a solid flat pure chroma-key green (#00ff00) background.',
  },
  {
    name: 'pencil',
    kind: 'prop',
    outFile: 'pencil.webp',
    aspectRatio: '16:9',
    targetWidth: 500,
    pad: 4,
    prompt:
      'Cut-paper collage illustration, flat matte construction paper with slightly irregular hand-cut edges, visible cotton paper fibre and grain, stop-motion craft style, bold simple shapes, no outlines, no gradients, no text. ONE SINGLE isolated hand-cut paper wooden pencil lying horizontally across the centre with a very gentle 8-degree tilt (strictly one pencil only, no extra pieces, no detached parts, no duplicate eraser): warm mustard-gold (#f2b134) paper barrel, coral (#d9472b) rounded paper eraser on the left end, light silver-cream (#dcd5ca) paper ferrule band, warm cream (#f2e8d5) triangular wood cone and dark ink (#2b2340) pencil point on the right end. Subtle internal paper-layer shadows between stacked pieces, NO outer drop shadow cast onto the green background. Centred with generous margin on a solid flat pure chroma-key green (#00ff00) background.',
  },
];

// Embedded Python PR #7 extractor: border flood-fill chroma-key, >=70% opaque interior,
// green despill without damaging #00807f teal, warm-ivory boundary desaturation + +38*(1-alpha) lift
// (never RGB/alpha division), flush aspect-matched edge trimming, and tight prop cropping.
const PYTHON_PROCESSOR = String.raw`
import json
import os
import sys
from collections import deque
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_erosion, distance_transform_edt, label

cfg = json.loads(sys.argv[1])
src_path = cfg["srcPath"]
dst_path = cfg["dstPath"]
kind = cfg["kind"]

im = Image.open(src_path)

if kind == "ground":
    tw, th = cfg["width"], cfg["height"]
    rgb = im.convert("RGB")
    sw, sh = rgb.size
    scale = max(tw / sw, th / sh)
    nw, nh = int(round(sw * scale)), int(round(sh * scale))
    resized = rgb.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = max(0, (nw - tw) // 2)
    y0 = max(0, (nh - th) // 2)
    cropped = resized.crop((x0, y0, x0 + tw, y0 + th))
    max_bytes = int(cfg.get("maxBytes") or 220 * 1024)
    for q in (88, 85, 82, 78, 74):
        cropped.save(dst_path, "JPEG", quality=q, optimize=True, progressive=True)
        if os.path.getsize(dst_path) <= max_bytes:
            break
    print(json.dumps({"size": list(cropped.size), "bytes": os.path.getsize(dst_path)}))
    sys.exit(0)

rgba = im.convert("RGBA")
arr = np.array(rgba, dtype=np.float32)
h, w = arr.shape[:2]
r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

# Estimate green background RGB from border pixels
border = np.zeros((h, w), dtype=bool)
pad_b = min(12, h // 10, w // 10)
border[:pad_b, :] = True
border[-pad_b:, :] = True
border[:, :pad_b] = True
border[:, -pad_b:] = True

g_excess_raw = g - np.maximum(r, b)
bg_samples = border & (g_excess_raw > 50)
if bg_samples.sum() >= 20:
    bg_r = float(np.median(r[bg_samples]))
    bg_g = float(np.median(g[bg_samples]))
    bg_b = float(np.median(b[bg_samples]))
else:
    bg_r, bg_g, bg_b = 0.0, 255.0, 0.0

d_bg = np.sqrt((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2)

# Exterior connected green background seeded from image edges (and clean enclosed holes if strongly green)
bg_candidate = (g_excess_raw > 24.0) & ((g - b) > 18.0) & (d_bg < 195.0)
exterior = np.zeros((h, w), dtype=bool)
q_pts = deque()
for x in range(w):
    if bg_candidate[0, x]:
        exterior[0, x] = True
        q_pts.append((0, x))
    if bg_candidate[h - 1, x]:
        exterior[h - 1, x] = True
        q_pts.append((h - 1, x))
for y in range(h):
    if bg_candidate[y, 0] and not exterior[y, 0]:
        exterior[y, 0] = True
        q_pts.append((y, 0))
    if bg_candidate[y, w - 1] and not exterior[y, w - 1]:
        exterior[y, w - 1] = True
        q_pts.append((y, w - 1))

while q_pts:
    cy, cx = q_pts.popleft()
    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
        if 0 <= ny < h and 0 <= nx < w and not exterior[ny, nx] and bg_candidate[ny, nx]:
            exterior[ny, nx] = True
            q_pts.append((ny, nx))

# Also allow clearly pure chroma-key holes inside props (e.g. handle cutout) if very green
pure_green_hole = (g_excess_raw > 90.0) & ((g - b) > 70.0) & (d_bg < 115.0)
bg_zone = binary_dilation(exterior | pure_green_hole, iterations=3)

# Raw alpha matte in bg_zone only; interior outside bg_zone stays 1.0
raw_alpha = np.ones((h, w), dtype=np.float32)
matte = np.clip((92.0 - g_excess_raw) / (92.0 - 16.0), 0.0, 1.0)
raw_alpha[bg_zone] = matte[bg_zone]
raw_alpha[(g_excess_raw >= 92.0) & bg_zone] = 0.0

# Remap alpha so >= 70% of visible cardstock pixels reach alpha == 255 (solid opaque cardstock)
alpha = np.clip((raw_alpha - 0.08) / (0.74 - 0.08), 0.0, 1.0)
alpha[alpha < 0.03] = 0.0
alpha[~bg_zone] = 1.0

# Remove tiny isolated dust specks
vis_mask = alpha > 0.0
lbl, n_comp = label(vis_mask)
if n_comp > 1:
    counts = np.bincount(lbl.ravel())
    keep_min = 45 if kind == "edge" else 20
    tiny = counts < keep_min
    tiny[0] = False
    drop = tiny[lbl]
    alpha[drop] = 0.0

# Green spill suppression across visible pixels (preserving teal #00807f where G ~= B!)
r_c = r.copy()
g_c = g.copy()
b_c = b.copy()
spill_mask = (alpha > 0.0) & (g_c > np.maximum(r_c, b_c)) & ((g_c - b_c) > 10.0)
# Clamp spilled green channel down toward max(R, B)
g_c[spill_mask] = np.minimum(g_c[spill_mask], np.maximum(r_c[spill_mask], b_c[spill_mask]))

# Remove subtle green-screen bounce in pale exposed cotton deckle fibres near the tear
if kind == "edge":
    deckle_zone = binary_dilation(alpha < 0.95, iterations=28) & (alpha > 0.0)
    lum_e = 0.299 * r_c + 0.587 * g_c + 0.114 * b_c
    # Only pale exposed paper core (not colored teal/plum body), where G leans green relative to R & B
    green_bounce = deckle_zone & (lum_e > 150.0) & (g_c > r_c - 2.0) & (g_c > b_c + 6.0)
    if green_bounce.any():
        # Shift pale core gently toward warm ivory paper balance while preserving texture luminance
        iv_r = np.clip(lum_e * (242.0 / 232.8), 0.0, 255.0)
        iv_g = np.clip(lum_e * (232.0 / 232.8), 0.0, 255.0)
        iv_b = np.clip(lum_e * (213.0 / 232.8), 0.0, 255.0)
        r_c[green_bounce] = 0.35 * r_c[green_bounce] + 0.65 * iv_r[green_bounce]
        g_c[green_bounce] = 0.35 * g_c[green_bounce] + 0.65 * iv_g[green_bounce]
        b_c[green_bounce] = 0.35 * b_c[green_bounce] + 0.65 * iv_b[green_bounce]

# PR #7 boundary band treatment (0 < alpha < 0.95):
# NEVER divide RGB / alpha; instead desaturate high-chroma fringe pixels toward neutral
# warm-ivory paper chrominance at pixel luminance L plus gentle +38 * (1 - alpha) lift.
boundary = (alpha > 0.0) & (alpha < 0.95)
if boundary.any():
    lum = 0.299 * r_c + 0.587 * g_c + 0.114 * b_c
    # Warm ivory #f2e8d5 chrominance ratios normalized to luminance 232.8
    ivory_r = lum * (242.0 / 232.8)
    ivory_g = lum * (232.0 / 232.8)
    ivory_b = lum * (213.0 / 232.8)
    chroma = np.maximum(np.maximum(r_c, g_c), b_c) - np.minimum(np.minimum(r_c, g_c), b_c)
    was_green = (g - np.maximum(r, b)) > 6.0
    # Stronger desaturation for lower alpha, high chroma fringe, or green-contaminated boundary pixels
    desat = np.clip((1.0 - alpha) * 0.95 + np.where(chroma > 45.0, (chroma - 45.0) / 140.0, 0.0) * 0.45, 0.0, 0.95)
    desat = np.where(was_green | (alpha < 0.72) | (chroma > 65.0), desat, (1.0 - alpha) * 0.55)
    r_b = r_c * (1.0 - desat) + ivory_r * desat
    g_b = g_c * (1.0 - desat) + ivory_g * desat
    b_b = b_c * (1.0 - desat) + ivory_b * desat
    lift = 38.0 * (1.0 - alpha)
    r_c[boundary] = np.clip(r_b[boundary] + lift[boundary], 0.0, 255.0)
    g_c[boundary] = np.clip(g_b[boundary] + lift[boundary], 0.0, 255.0)
    b_c[boundary] = np.clip(b_b[boundary] + lift[boundary], 0.0, 255.0)

    # Also softly clean any residual 1px dark/olive halo on outermost opaque ring bordering alpha < 0.95
    solid_core = alpha >= 0.995
    interior = binary_erosion(solid_core, iterations=2, border_value=0)
    if interior.any():
        _, nidx = distance_transform_edt(~interior, return_indices=True)
        nr, ng, nb = r_c[nidx[0], nidx[1]], g_c[nidx[0], nidx[1]], b_c[nidx[0], nidx[1]]
        nlum = 0.299 * nr + 0.587 * ng + 0.114 * nb
        ring = (alpha > 0.0) & (~interior)
        olive_or_dark = ((g - b) - (ng - nb) > 10.0) | ((lum < nlum - 28.0) & (nlum > 75.0))
        fix = ring & olive_or_dark
        r_c[fix] = nr[fix]
        g_c[fix] = ng[fix]
        b_c[fix] = nb[fix]

out_rgba = np.stack([
    np.clip(np.round(r_c), 0, 255),
    np.clip(np.round(g_c), 0, 255),
    np.clip(np.round(b_c), 0, 255),
    np.clip(np.round(alpha * 255.0), 0, 255),
], axis=-1).astype(np.uint8)

if kind == "prop":
    a_u8 = out_rgba[:, :, 3]
    ys, xs = np.where(a_u8 > 0)
    if len(ys) == 0:
        raise RuntimeError("No foreground pixels extracted for prop")
    cropped_im = Image.fromarray(out_rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")
    pad = int(cfg.get("pad", 4))
    target_w = int(cfg["targetWidth"])
    inner_w = max(16, target_w - 2 * pad)
    inner_h = max(16, int(round(cropped_im.height * (inner_w / cropped_im.width))))
    scaled = cropped_im.resize((inner_w, inner_h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (inner_w + 2 * pad, inner_h + 2 * pad), (0, 0, 0, 0))
    canvas.paste(scaled, (pad, pad), scaled)
    # Snap near-solid interior pixels back to 255 after LANCZOS resampling
    c_arr = np.array(canvas)
    c_arr[c_arr[:, :, 3] >= 250, 3] = 255
    final_im = Image.fromarray(c_arr, "RGBA")
    final_im.save(dst_path, "WEBP", quality=90, method=6)
    a_f = c_arr[:, :, 3]
    vis_n = int((a_f > 0).sum())
    sol_n = int((a_f == 255).sum())
    print(json.dumps({
        "size": list(final_im.size),
        "bytes": os.path.getsize(dst_path),
        "alpha255Pct": round(100.0 * sol_n / max(vis_n, 1), 1),
    }))
    sys.exit(0)

if kind == "edge":
    side = cfg["side"]
    tw, th = int(cfg["width"]), int(cfg["height"])
    max_bytes = int(cfg.get("maxBytes") or 60 * 1024)
    a_u8 = out_rgba[:, :, 3]

    if side in ("left", "right"):
        if side == "right":
            out_rgba = out_rgba[:, ::-1, :].copy()
            a_u8 = out_rgba[:, :, 3]
        # Work in canonical LEFT-flush orientation: solid left, torn right
        # Find vertical band where cardstock body exists, trimming 3% off outer ends if rounded
        band_rows = np.where((a_u8 == 255).sum(axis=1) >= max(8, int(w * 0.05)))[0]
        if len(band_rows) == 0:
            raise RuntimeError(f"No cardstock body found for {side} edge strip")
        bh = int(band_rows[-1] - band_rows[0])
        y_trim = max(4, int(round(bh * 0.03)))
        y0, y1 = int(band_rows[0]) + y_trim, int(band_rows[-1]) - y_trim + 1
        # Find solid columns inside [y0:y1]
        col_all_solid = (a_u8[y0:y1, :] == 255).all(axis=0)
        solid_cols = np.where(col_all_solid)[0]
        if len(solid_cols) == 0:
            col_all_solid = (a_u8[y0:y1, :] == 255).mean(axis=0) >= 0.98
            solid_cols = np.where(col_all_solid)[0]
        if len(solid_cols) == 0:
            raise RuntimeError(f"Could not find solid cardstock column for {side} edge strip")
        x_start = int(solid_cols[0]) + 2
        # Refine y0, y1 to rows where x_start is solid 255
        solid_rows = np.where(a_u8[:, x_start] == 255)[0]
        y0 = max(y0, int(solid_rows[0]) + 2)
        y1 = min(y1, int(solid_rows[-1]) - 1)
        vis_cols = np.where(a_u8[y0:y1, x_start:].max(axis=0) > 0)[0]
        x_end = x_start + int(vis_cols[-1]) + 1

        strip = Image.fromarray(out_rgba[y0:y1, x_start:x_end], "RGBA")
        # Scale proportionally to height = th
        scaled_w = max(1, int(round(strip.width * (th / strip.height))))
        scaled = strip.resize((scaled_w, th), Image.Resampling.LANCZOS)
        s_arr = np.array(scaled)
        s_arr[s_arr[:, :, 3] >= 245, 3] = 255
        s_arr[:, 0, 3] = 255

        canvas = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        c_arr = np.array(canvas)
        if scaled_w >= tw - 2:
            # Crop excess from the solid left side, ensuring left column stays 100% solid
            max_solid_col = np.where((s_arr[:, :, 3] == 255).all(axis=0))[0]
            max_crop = int(max_solid_col[-1]) - 20 if len(max_solid_col) and max_solid_col[-1] > 20 else scaled_w - (tw - 3)
            crop_left = max(0, min(scaled_w - (tw - 3), max_crop))
            fit_w = min(tw - 2, scaled_w - crop_left)
            fit = s_arr[:, crop_left:crop_left + fit_w, :]
            c_arr[:, :fit.shape[1], :] = fit
        else:
            c_arr[:, :scaled_w, :] = s_arr
        # Guarantee x=0 is 100% solid 255 across full height and solid body reaches y=0 and y=th-1
        c_arr[:, 0, 3] = 255
        solid_top = np.where(c_arr[1, :, 3] == 255)[0]
        if len(solid_top):
            c_arr[0, :solid_top[-1] + 1, :3] = c_arr[1, :solid_top[-1] + 1, :3]
            c_arr[0, :solid_top[-1] + 1, 3] = 255
        solid_bot = np.where(c_arr[th - 2, :, 3] == 255)[0]
        if len(solid_bot):
            c_arr[th - 1, :solid_bot[-1] + 1, :3] = c_arr[th - 2, :solid_bot[-1] + 1, :3]
            c_arr[th - 1, :solid_bot[-1] + 1, 3] = 255
        if side == "right":
            c_arr = c_arr[:, ::-1, :].copy()
        final_im = Image.fromarray(c_arr, "RGBA")

    elif side == "bottom":
        band_cols = np.where((a_u8 == 255).sum(axis=0) >= max(8, int(h * 0.05)))[0]
        if len(band_cols) == 0:
            raise RuntimeError("No cardstock body found for bottom edge strip")
        bw = int(band_cols[-1] - band_cols[0])
        x_trim = max(8, int(round(bw * 0.03)))
        x0, x1 = int(band_cols[0]) + x_trim, int(band_cols[-1]) - x_trim + 1
        row_all_solid = (a_u8[:, x0:x1] == 255).all(axis=1)
        solid_rows = np.where(row_all_solid)[0]
        if len(solid_rows) == 0:
            row_all_solid = (a_u8[:, x0:x1] == 255).mean(axis=1) >= 0.98
            solid_rows = np.where(row_all_solid)[0]
        if len(solid_rows) == 0:
            raise RuntimeError("Could not find solid cardstock row for bottom edge strip")
        y_bot = int(solid_rows[-1]) - 2
        solid_cols = np.where(a_u8[y_bot, :] == 255)[0]
        x0 = max(x0, int(solid_cols[0]) + 2)
        x1 = min(x1, int(solid_cols[-1]) - 1)
        vis_rows = np.where(a_u8[:y_bot + 1, x0:x1].max(axis=1) > 0)[0]
        y_top = int(vis_rows[0])

        strip = Image.fromarray(out_rgba[y_top:y_bot + 1, x0:x1], "RGBA")
        scaled_h = max(1, int(round(strip.height * (tw / strip.width))))
        scaled = strip.resize((tw, scaled_h), Image.Resampling.LANCZOS)
        s_arr = np.array(scaled)
        s_arr[s_arr[:, :, 3] >= 245, 3] = 255

        canvas = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        c_arr = np.array(canvas)
        top_pad = 4
        if scaled_h + top_pad >= th:
            fit_h = th - top_pad
            c_arr[top_pad:th, :, :] = s_arr[:fit_h, :, :]
        else:
            c_arr[top_pad:top_pad + scaled_h, :, :] = s_arr
            fill_start = top_pad + scaled_h
            solid_only_rows = np.where((s_arr[:, :, 3] == 255).all(axis=1))[0]
            if len(solid_only_rows) == 0:
                raise RuntimeError("No fully solid rows available for bottom edge strip")
            src_patch = s_arr[solid_only_rows[max(0, len(solid_only_rows) // 2):], :, :]
            cur = fill_start
            flip = True
            while cur < th:
                block = src_patch[::-1, :, :] if flip else src_patch
                take = min(th - cur, block.shape[0])
                c_arr[cur:cur + take, :, :] = block[:take, :, :]
                cur += take
                flip = not flip
        c_arr[th - 1, :, 3] = 255
        solid_l = np.where(c_arr[:, 1, 3] == 255)[0]
        if len(solid_l):
            c_arr[solid_l[0]:, 0, :3] = c_arr[solid_l[0]:, 1, :3]
            c_arr[solid_l[0]:, 0, 3] = 255
        solid_r = np.where(c_arr[:, tw - 2, 3] == 255)[0]
        if len(solid_r):
            c_arr[solid_r[0]:, tw - 1, :3] = c_arr[solid_r[0]:, tw - 2, :3]
            c_arr[solid_r[0]:, tw - 1, 3] = 255
        final_im = Image.fromarray(c_arr, "RGBA")

    for q in (90, 86, 82, 78, 74):
        final_im.save(dst_path, "WEBP", quality=q, method=6)
        if os.path.getsize(dst_path) <= max_bytes:
            break
    a_f = np.array(final_im)[:, :, 3]
    vis_n = int((a_f > 0).sum())
    sol_n = int((a_f == 255).sum())
    print(json.dumps({
        "size": list(final_im.size),
        "bytes": os.path.getsize(dst_path),
        "alpha255Pct": round(100.0 * sol_n / max(vis_n, 1), 1),
    }))
`;

function decodeDataUri(url) {
  const match = typeof url === 'string' && url.match(/^data:(image\/[^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mediaType: match[1], bytes: Buffer.from(match[2], 'base64') };
}

function decodeImagePayload(image) {
  if (image?.b64_json) {
    const dataUri = decodeDataUri(image.b64_json);
    if (dataUri) return dataUri;
    const bytes = Buffer.from(image.b64_json, 'base64');
    if (!bytes.length) throw new Error('Empty b64_json media in OpenRouter response.');
    return { mediaType: image.media_type || 'image/png', bytes };
  }
  const fromUrl = decodeDataUri(image?.url) || decodeDataUri(image?.image_url?.url);
  if (fromUrl) return fromUrl;
  throw new Error('OpenRouter response missing base64 image data.');
}

function extForMediaType(mediaType) {
  if (mediaType === 'image/jpeg') return 'jpg';
  if (mediaType === 'image/webp') return 'webp';
  return 'png';
}

function findOriginal(name) {
  for (const ext of ['png', 'jpg', 'webp']) {
    const p = resolve(ORIGINALS_DIR, `${name}.${ext}`);
    if (existsSync(p)) return p;
  }
  return null;
}

async function generateOne(asset, apiKey) {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'https://www.undrr.org',
    'X-Title': 'PDF Signal Check Story Art',
  };

  let endpoint = 'images';
  let json;

  // Strictly sequential: caller awaits each fetch to completion before moving to next asset.
  const imgRes = await fetch(OPENROUTER_IMAGES_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: MODEL,
      prompt: asset.prompt,
      aspect_ratio: asset.aspectRatio,
      resolution: '1K',
    }),
  });

  if (imgRes.ok) {
    json = await imgRes.json();
  } else {
    const errText = await imgRes.text();
    // /api/v1/images reserves full max_completion_tokens (32768 -> ~$4.33) and ignores max_tokens;
    // when credits are < $4.33, OpenRouter's documented /api/v1/chat/completions endpoint honours max_tokens.
    if (imgRes.status === 402 && errText.includes('weight_exceeds_budget')) {
      endpoint = 'chat/completions';
      const chatRes = await fetch(OPENROUTER_CHAT_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: MODEL,
          modalities: ['image', 'text'],
          max_tokens: 4096,
          image_config: { aspect_ratio: asset.aspectRatio, image_size: '1K' },
          messages: [{ role: 'user', content: asset.prompt }],
        }),
      });
      if (!chatRes.ok) {
        const chatErr = (await chatRes.text()).slice(0, 500);
        throw new Error(`OpenRouter ${chatRes.status} for ${asset.name} (chat fallback): ${chatErr}`);
      }
      json = await chatRes.json();
    } else {
      throw new Error(`OpenRouter ${imgRes.status} for ${asset.name}: ${errText.slice(0, 500)}`);
    }
  }

  const image = endpoint === 'images' ? json.data?.[0] : json.choices?.[0]?.message?.images?.[0];
  const { mediaType, bytes } = decodeImagePayload(image);
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mediaType)) {
    throw new Error(`Unsupported media_type for ${asset.name}: ${mediaType}`);
  }
  const srcPath = resolve(ORIGINALS_DIR, `${asset.name}.${extForMediaType(mediaType)}`);
  const metaPath = resolve(ORIGINALS_DIR, `${asset.name}.meta.json`);
  writeFileSync(srcPath, bytes);
  const meta = {
    name: asset.name,
    model: MODEL,
    endpoint,
    aspectRatio: asset.aspectRatio,
    prompt: asset.prompt,
    promptSha256: createHash('sha256').update(asset.prompt).digest('hex'),
    mediaType,
    sourceFile: srcPath,
    sourceSha256: createHash('sha256').update(bytes).digest('hex'),
    generationId: json.id ?? null,
    usage: json.usage ?? null,
    generatedAt: new Date().toISOString(),
  };
  writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
  return { srcPath, meta };
}

function processAsset(asset, srcPath) {
  const dstPath = resolve(OUT_DIR, asset.outFile);
  const cfg = {
    kind: asset.kind,
    side: asset.side ?? null,
    width: asset.width ?? null,
    height: asset.height ?? null,
    targetWidth: asset.targetWidth ?? null,
    pad: asset.pad ?? 4,
    maxBytes: asset.maxBytes ?? null,
    srcPath,
    dstPath,
  };
  const res = spawnSync(
    'uv',
    ['run', '--with', 'pillow', '--with', 'numpy', '--with', 'scipy', 'python3', '-', JSON.stringify(cfg)],
    { input: PYTHON_PROCESSOR, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 },
  );
  if (res.status !== 0) {
    throw new Error(`Python processing failed for ${asset.name}:\n${res.stderr || res.stdout}`);
  }
  const lines = res.stdout.trim().split('\n').filter(Boolean);
  return JSON.parse(lines[lines.length - 1]);
}

async function main() {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
      reprocess: { type: 'boolean', default: false },
      only: { type: 'string' },
    },
  });

  if (values.force && values.reprocess) {
    throw new Error('Choose either --force (paid regeneration) or --reprocess (local only), not both.');
  }

  let selected = ASSETS;
  if (values.only) {
    const names = new Set(values.only.split(',').map(s => s.trim()).filter(Boolean));
    const unknown = [...names].filter(n => !ASSETS.some(a => a.name === n));
    if (unknown.length) throw new Error(`Unknown asset(s): ${unknown.join(', ')}`);
    selected = ASSETS.filter(a => names.has(a.name));
  }

  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(ORIGINALS_DIR, { recursive: true });

  const apiKey = process.env.OPENROUTER_API_KEY?.trim() || '';
  const results = [];

  for (const asset of selected) {
    const existingSrc = findOriginal(asset.name);
    const metaPath = resolve(ORIGINALS_DIR, `${asset.name}.meta.json`);
    const existingMeta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : null;
    const promptHash = createHash('sha256').update(asset.prompt).digest('hex');
    const cacheValid = Boolean(
      existingSrc &&
      existingMeta &&
      existingMeta.model === MODEL &&
      existingMeta.aspectRatio === asset.aspectRatio &&
      existingMeta.promptSha256 === promptHash,
    );

    const action = values.reprocess
      ? (existingSrc ? 'reprocess' : 'missing-original')
      : values.force || !cacheValid
        ? 'generate'
        : existsSync(resolve(OUT_DIR, asset.outFile))
          ? 'skip'
          : 'reprocess';

    if (values['dry-run']) {
      console.log(`[dry-run] ${asset.name} -> public/story/images/${asset.outFile} | action=${action} | model=${MODEL} | aspect=${asset.aspectRatio}`);
      console.log(`  prompt: ${asset.prompt}`);
      continue;
    }

    if (action === 'missing-original') {
      throw new Error(`No saved original in ${ORIGINALS_DIR} for ${asset.name} (--reprocess cannot call API).`);
    }

    let srcPath = existingSrc;
    let meta = existingMeta;
    let paidThisRun = false;

    if (action === 'generate') {
      if (!apiKey) {
        throw new Error('OPENROUTER_API_KEY is required in process.env (run with node --env-file=...).');
      }
      console.log(`Generating ${asset.name} sequentially via ${MODEL} (${asset.aspectRatio})...`);
      ({ srcPath, meta } = await generateOne(asset, apiKey));
      paidThisRun = true;
    } else if (action === 'skip') {
      console.log(`Keeping existing ${asset.outFile} (cached original matches prompt; pass --force or --reprocess to update).`);
      results.push({ name: asset.name, outFile: asset.outFile, action: 'skipped', usage: meta?.usage ?? null });
      continue;
    } else {
      console.log(`Reprocessing ${asset.name} locally from ${srcPath}...`);
    }

    const stats = processAsset(asset, srcPath);
    console.log(`  -> ${asset.outFile}: ${stats.size[0]}x${stats.size[1]}, ${stats.bytes} bytes${stats.alpha255Pct !== undefined ? `, alpha255=${stats.alpha255Pct}%` : ''}`);
    results.push({
      name: asset.name,
      outFile: asset.outFile,
      action: paidThisRun ? 'generated' : 'reprocessed',
      ...stats,
      generationId: meta?.generationId ?? null,
      usage: meta?.usage ?? null,
    });
  }

  if (!values['dry-run']) {
    const summaryPath = resolve(SCRATCH_DIR, 'last-run-summary.json');
    writeFileSync(summaryPath, JSON.stringify({ model: MODEL, ranAt: new Date().toISOString(), results }, null, 2) + '\n');
    console.log(`Saved run summary to ${summaryPath}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error?.stack || String(error));
    process.exit(1);
  });
}
