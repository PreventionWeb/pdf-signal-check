import { expect, it } from 'vitest';
import { excerptZoom, highlightScrollOffset, layoutPinMarkers, mostVisiblePage } from '../src/review/page-pin-layout.js';
const layout = (ys, height = 800) => layoutPinMarkers(ys.map((_, i) => ({ number: i + 1 })), ys.map(y => ({ x: .2, y })), height);
function separated(markers, height) {
  markers.forEach((marker, i) => {
    expect(marker.y).toBeGreaterThanOrEqual(22);
    expect(marker.y).toBeLessThanOrEqual(height - 22);
    if (i) expect(marker.y - markers[i - 1].y).toBeGreaterThanOrEqual(44);
  });
}
it('separates nearby pins at page edges without moving source anchors', () => {
  for (const ys of [[0, .001, .002], [.99, .999, 1], [.4, .401, .402]]) {
    const result = layout(ys);
    separated(result, 800);
    expect(result.flatMap(group => group.items.map(item => item.box.y))).toEqual(ys);
    expect(result).toHaveLength(3);
  }
});
it('groups dense runs while preserving every issue and its source box', () => {
  const result = layout([.1, .101, .102, .103, .8]);
  expect(result.map(group => group.items.length)).toEqual([4, 1]);
  expect(result.flatMap(group => group.items.map(item => item.pin.number))).toEqual([1, 2, 3, 4, 5]);
  separated(result, 800);
});
it('bounds marker capacity on short pages and recalculates spacing when resized', () => {
  const ys = [0, .2, .4, .6, .8, 1];
  const compact = layout([0, .01, .9, 1], 100);
  separated(compact, 100);
  expect(compact).toHaveLength(2);
  expect(compact.flatMap(group => group.items)).toHaveLength(4);
  expect(layout(ys, 1000)).toHaveLength(6);
});
it('ignores unavailable boxes and invalid render sizes', () => {
  expect(layoutPinMarkers([{ number: 1 }], [], 800)).toEqual([]);
  expect(layout([.5], NaN)).toEqual([]);
  expect(layoutPinMarkers([{ number: 1 }], [{ y: NaN }], 800)).toEqual([]);
});

it('tracks the visible page when the last sheet cannot scroll to the toolbar', () => {
  const pages = [[1, { top: -160, bottom: 345 }], [2, { top: 375, bottom: 860 }]];
  expect(mostVisiblePage(pages, 96, 776)).toBe(2);
  expect(mostVisiblePage(pages, 96, 505)).toBe(1);
  expect(mostVisiblePage(pages, 900, 920)).toBeNull();
});

it('brings distant evidence between the sticky toolbar and the phone issue bar', () => {
  for (const height of [130, 800]) {
    const rect = { top: 1616, height };
    const movedTop = rect.top - highlightScrollOffset(rect, 96, 776);
    expect(movedTop).toBeGreaterThan(96);
    expect(movedTop + Math.min(height, 600)).toBeLessThan(776);
  }
});

it('fits long highlights inside the viewer while enlarging narrow columns up to four times their size', () => {
  const scale = excerptZoom(.65, 400, 400);
  expect(scale).toBeGreaterThan(1.25);
  expect(scale * 260 + 42).toBeLessThanOrEqual(400);
  expect(excerptZoom(.38, 322, 370)).toBe(2.68);
  expect(excerptZoom(.16, 322, 370)).toBe(4);
  expect(excerptZoom(1, 320, 320)).toBe(1);
  expect(excerptZoom(0, 0, 0)).toBe(1);
});
