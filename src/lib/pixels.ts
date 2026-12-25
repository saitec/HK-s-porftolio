/** The device's screen: a grid of square pixels, and an alphabet five wide (seven tall, tails below) to write on it with */
const GLYPHS: Record<string, string> = {
  a: '2054545478', b: '7f48444438', c: '3844444420', d: '384444487f', e: '3854545418', f: '087e090102', g: '18a4a4a47c', h: '7f08040478', i: '00447d4000', j: '2040443d00', k: '7f10284400', l: '00417f4000', m: '7c04180478', n: '7c08040478', o: '3844444438', p: 'fc24242418', q: '18242418fc', r: '7c08040408', s: '4854545420', t: '043f444020', u: '3c4040207c', v: '1c2040201c', w: '3c4030403c', x: '4428102844', y: '1ca0a0a07c', z: '4464544c44',
  0: '3e5149453e', 1: '00427f4000', 2: '4261514946', 3: '2141454b31', 4: '1814127f10', 5: '2745454539', 6: '3c4a494930', 7: '0171090503', 8: '3649494936', 9: '064949291e',
  ' ': '0000000000', '.': '0000606000', ',': '0000503000', ':': '0000363600', '?': '0201510906', "'": '0000050300', '-': '0808080808', '/': '2010080402', '+': '08083e0808', '°': '0006090906',
};
const columns = Object.fromEntries(Object.entries(GLYPHS).map(([key, hex]) => [key, hex.match(/../g)!.map((pair) => parseInt(pair, 16))]));

/** Narrow letters give back the empty column they start with */
const trimmed = (char: string) => {
  const all = columns[char] ?? columns[' '];
  if (char === ' ') return [0, 0, 0];
  let from = 0;
  let to = all.length;
  while (from < to && !all[from]) from++;
  while (to > from && !all[to - 1]) to--;
  return all.slice(from, to);
};

export type Plot = (x: number, y: number, accent?: boolean) => void;

export const textWidth = (words: string, scale = 1) => [...words.toLowerCase()].reduce((sum, char) => sum + (trimmed(char).length + 1) * scale, -scale);

export function write(plot: Plot, words: string, x: number, y: number, scale = 1, accent = false) {
  for (const char of words.toLowerCase()) {
    const cols = trimmed(char);
    cols.forEach((bits, cx) => {
      for (let cy = 0; cy < 8; cy++) {
        if (!(bits & (1 << cy))) continue;
        for (let i = 0; i < scale * scale; i++) plot(x + cx * scale + (i % scale), y + cy * scale + Math.floor(i / scale), accent);
      }
    });
    x += (cols.length + 1) * scale;
  }
}
