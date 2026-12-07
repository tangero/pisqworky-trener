import { describe, expect, it } from 'vitest';
import { Board, type Pos } from './board';
import { hintFor, reviewMove } from './coach';
import type { Analysis } from '../engine/rapfi';

const P = (x: number, y: number): Pos => ({ x, y });
const an = (cands: [Pos, number][]): Analysis => ({
  best: cands[0]?.[0] ?? null,
  candidates: cands.map(([move, winrate]) => ({ move, winrate, eval: Math.round((winrate - 0.5) * 2000), pv: [move], depth: 10 })),
});

/** Partie z posloupnosti tahů X, O, X, … */
const game = (...moves: [number, number][]) => new Board(moves.map(([x, y]) => P(x, y)));

describe('reviewMove', () => {
  it('první tah uprostřed je nejlepší', () => {
    const r = reviewMove(new Board(), P(7, 7), null, null);
    expect(r.grade).toBe('best');
  });

  it('propásnutá pětka je hrubá chyba', () => {
    // X: 3..6 v řádku 7, O hraje jinde; X na tahu
    const b = game([3, 7], [3, 9], [4, 7], [4, 9], [5, 7], [5, 9], [6, 7], [10, 10]);
    const r = reviewMove(b, P(12, 12), an([[P(7, 7), 1]]), an([[P(7, 7), 0.9]]));
    expect(r.grade).toBe('blunder');
    expect(r.headline).toMatch(/pětku/);
  });

  it('nezablokovaná čtyřka soupeře je hrubá chyba', () => {
    // O má čtyřku v řádku 9 (3..6), 2,9 blokuje X → vítězné pole 7,9
    const b = game([7, 7], [3, 9], [2, 9], [4, 9], [8, 7], [5, 9], [10, 3], [6, 9]);
    const r = reviewMove(b, P(9, 7), an([[P(7, 9), 0.5]]), an([[P(7, 9), 1]]));
    expect(r.grade).toBe('blunder');
    expect(r.headline).toMatch(/zablokovat H6/);
  });

  it('dvě vítězná pole soupeře: tah se nehodnotí jako „výborný“', () => {
    // O má otevřenou čtyřku 4..7 v řádku 9
    const b = game([1, 1], [4, 9], [1, 3], [5, 9], [1, 5], [6, 9], [12, 1], [7, 9]);
    const r = reviewMove(b, P(3, 9), an([[P(3, 9), 0], [P(8, 9), 0]]), an([[P(8, 9), 1]]));
    expect(r.grade).toBe('unknown');
    expect(r.headline).toMatch(/ztracená/);
  });

  it('vysvětlení používá 4. pád', () => {
    const b = game([7, 7], [0, 0], [8, 7], [0, 14]);
    const r = reviewMove(b, P(9, 7), an([[P(9, 7), 0.8]]), an([[P(5, 5), 0.2]]));
    expect(r.grade).toBe('best');
    expect(r.headline).toMatch(/otevřenou trojku/);
  });

  it('hodnota tahu se bere ze stejného výpočtu, je-li tah mezi kandidáty', () => {
    const b = game([7, 7], [8, 8]);
    const r = reviewMove(b, P(6, 8), an([[P(8, 6), 0.6], [P(6, 8), 0.58]]), an([[P(1, 1), 0.9]]));
    expect(r.winAfter).toBeCloseTo(0.58);
    expect(r.grade).toBe('excellent');
  });

  it('rada se drží tahu enginu, když vzor ukazuje jinam', () => {
    // X má na 9,7 vidličku podle vzoru; engine ale doporučuje jiný tah
    const b = game([7, 7], [0, 0], [8, 7], [0, 14], [7, 8], [14, 0], [7, 9], [14, 14], [9, 9], [1, 13]);
    const h = hintFor(b, an([[P(4, 4), 0.95]]));
    expect(h.pos).toEqual(P(4, 4));
  });
});
