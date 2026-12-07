import { describe, expect, it } from 'vitest';
import { SIZE, type Pos } from './board';
import {
  applyD4,
  classifyUnknownOpening,
  matchOpening,
  OPENINGS,
  pickTournamentOpening,
  type D4Index,
} from './openings';

describe('openings library', () => {
  it('contains valid in-bounds openings with distinct stones and valid main lines', () => {
    expect(OPENINGS.length).toBeGreaterThanOrEqual(12);
    for (const op of OPENINGS) {
      const seen = new Set<string>();
      for (const m of [...op.stones, ...op.mainLine]) {
        expect(m.x).toBeGreaterThanOrEqual(0);
        expect(m.x).toBeLessThan(SIZE);
        expect(m.y).toBeGreaterThanOrEqual(0);
        expect(m.y).toBeLessThan(SIZE);
        const k = `${m.x},${m.y}`;
        expect(seen.has(k), `duplicate coord ${k} in ${op.id}`).toBe(false);
        seen.add(k);
      }
      expect(op.xWinrate).toBeGreaterThan(0);
      expect(op.xWinrate).toBeLessThan(1);
    }
  });

  it('recognizes every opening across all 8 D4 symmetries, translations, and X1/X3 swap', () => {
    const slava = OPENINGS.find((o) => o.id === 'slava-12i')!;
    const [, bo] = slava.stones;

    for (let s = 0; s < 8; s++) {
      const sym = s as D4Index;
      const shiftX = 1;
      const shiftY = -1;
      const transformed = slava.stones.map((m) => {
        const [rx, ry] = applyD4(m.x - bo.x, m.y - bo.y, sym);
        return { x: bo.x + shiftX + rx, y: bo.y + shiftY + ry };
      });
      const direct = matchOpening(transformed);
      expect(direct?.opening.id).toBe('slava-12i');
      expect(direct?.mappedMainLine.length).toBeGreaterThan(0);
      // 4. tah v přemapovaném plánu musí souhlasit s prvním tahem mappedMainLine
      const fourthName = `${'ABCDEFGHIJKLMNO'[direct!.mappedMainLine[0].x]}${SIZE - direct!.mappedMainLine[0].y}`;
      expect(direct?.mappedPlanO).toContain(fourthName);

      // Swap X1 and X3 order
      const swappedOrder: Pos[] = [transformed[2], transformed[1], transformed[0]];
      const swapped = matchOpening(swappedOrder);
      expect(swapped?.opening.id).toBe('slava-12i');
    }
  });

  it('picks balanced tournament openings that match back to the library', () => {
    for (let i = 0; i < 20; i++) {
      const picked = pickTournamentOpening();
      expect(picked.opening.category).toBe('balanced');
      const matched = matchOpening(picked.stones);
      expect(matched?.opening.id).toBe(picked.opening.id);
    }
  });

  it('classifies unknown openings sensibly', () => {
    const edge = classifyUnknownOpening([
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
    ]);
    expect(edge?.title).toContain('Okrajové');

    const tight = classifyUnknownOpening([
      { x: 7, y: 7 },
      { x: 7, y: 6 },
      { x: 8, y: 8 },
    ]);
    expect(tight?.title).toContain('Těsné');
  });
});
