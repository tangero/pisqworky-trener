import { describe, expect, it } from 'vitest';
import { Board, makesFive, winningLine, type Pos } from './board';
import { kindOf, threatAt, winningPoints } from './patterns';

/** Postaví desku z kamenů X a O (pořadí tahů se doplní pasem do prázdného rohu není potřeba – kameny klademe přímo). */
function boardWith(xs: [number, number][], os: [number, number][]): Board {
  const b = new Board();
  for (const [x, y] of xs) b.cells[y * 15 + x] = 1;
  for (const [x, y] of os) b.cells[y * 15 + x] = 2;
  return b;
}
const P = (x: number, y: number): Pos => ({ x, y });

describe('pravidlo přesně pět', () => {
  it('pět v řadě vyhrává', () => {
    const b = boardWith([[3, 7], [4, 7], [5, 7], [6, 7]], []);
    expect(makesFive(b, P(7, 7), 1)).toBe(true);
  });
  it('šest v řadě nevyhrává', () => {
    const b = boardWith([[3, 7], [4, 7], [5, 7], [6, 7], [8, 7]], []);
    expect(makesFive(b, P(7, 7), 1)).toBe(false);
  });
  it('winningLine najde pětici po posledním tahu', () => {
    const b = new Board();
    const seq = [P(3, 7), P(3, 8), P(4, 7), P(4, 8), P(5, 7), P(5, 8), P(6, 7), P(6, 8), P(7, 7)];
    seq.forEach((m) => b.play(m));
    expect(winningLine(b)?.length).toBe(5);
  });
});

describe('rozpoznání vzorů', () => {
  it('otevřená trojka', () => {
    const b = boardWith([[6, 7], [7, 7]], []);
    expect(kindOf(threatAt(b, P(8, 7), 1))).toBe('openThree');
  });
  it('trojka zablokovaná z jedné strany je uzavřená', () => {
    const b = boardWith([[6, 7], [7, 7]], [[5, 7]]);
    expect(kindOf(threatAt(b, P(8, 7), 1))).toBe('three');
  });
  it('otevřená čtyřka', () => {
    const b = boardWith([[5, 7], [6, 7], [7, 7]], []);
    expect(kindOf(threatAt(b, P(8, 7), 1))).toBe('openFour');
  });
  it('čtyřka s mezerou je obyčejná čtyřka', () => {
    const b = boardWith([[5, 7], [6, 7], [8, 7]], [[4, 7]]);
    expect(kindOf(threatAt(b, P(9, 7), 1))).toBe('four');
  });
  it('vidlička 4×3', () => {
    // vodorovně X X X _ (čtyřka po tahu na 7,7 zablokovaná vlevo), svisle dvojka → otevřená trojka
    const b = boardWith([[4, 7], [5, 7], [6, 7], [7, 5], [7, 6]], [[3, 7]]);
    expect(kindOf(threatAt(b, P(7, 7), 1))).toBe('fourThree');
  });
  it('dvojitá trojka 3×3', () => {
    const b = boardWith([[5, 7], [6, 7], [7, 5], [7, 6]], []);
    expect(kindOf(threatAt(b, P(7, 7), 1))).toBe('doubleThree');
  });
  it('najde vítězné pole soupeře', () => {
    const b = boardWith([], [[3, 3], [4, 3], [5, 3], [6, 3]]);
    const wp = winningPoints(b, 2).map((p) => `${p.x},${p.y}`).sort();
    expect(wp).toEqual(['2,3', '7,3']);
  });
  it('čtyřka, jejíž doplnění by dalo šestku, není hrozba', () => {
    // X X X X _ X → doplnění na 7,7 dá šest
    const b = boardWith([[3, 7], [4, 7], [5, 7], [6, 7], [8, 7]], [[2, 7]]);
    expect(winningPoints(b, 1).some((p) => p.x === 7 && p.y === 7)).toBe(false);
  });
});
