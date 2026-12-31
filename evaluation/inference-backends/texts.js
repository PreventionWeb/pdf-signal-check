// Deterministic synthetic mix of short titles, sentences and long passages in the size range the app sends to its encoder.
const WORDS = 'coastal water quality report station rainfall sample uncertainty annual regional flood risk survey harbour temperature households exposure warning recovery budget district measured estimate between percent population resilience infrastructure monitoring seasonal evidence'.split(' ');
export function mixedTexts(count = 40, seed = 7) {
  let state = seed; const next = max => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 2147483648 * max); };
  return Array.from({ length: count }, (_, i) => {
    const length = i % 10 === 9 ? 150 + next(150) : i % 3 === 0 ? 3 + next(8) : 12 + next(35);
    return Array.from({ length }, () => WORDS[next(WORDS.length)]).join(' ') + '.';
  });
}
