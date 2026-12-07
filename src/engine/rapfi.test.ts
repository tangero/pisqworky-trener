import { describe, expect, it } from 'vitest';
import { parseAnalysis, parseEval } from './rapfi';
import opening from './__fixtures__/nbest3-opening.json';
import mate from './__fixtures__/nbest-mate.json';

describe('parseEval', () => {
  it('čísla i maty', () => {
    expect(parseEval('-364')).toBe(-364);
    expect(parseEval('-M12')).toBe(-19988);
    expect(parseEval('M7')).toBe(19993);
    expect(parseEval('+M7')).toBe(19993);
  });
});

describe('parseAnalysis na skutečném výstupu Rapfi', () => {
  it('3 kandidáti v zahájení', () => {
    const a = parseAnalysis(opening as string[]);
    expect(a.candidates.length).toBe(3);
    expect(a.best).not.toBeNull();
    for (const c of a.candidates) {
      expect(c.winrate).toBeGreaterThan(0);
      expect(c.winrate).toBeLessThan(1);
      expect(c.pv[0]).toEqual(c.move);
    }
    // seřazeno od nejlepšího
    expect(a.candidates[0].eval).toBeGreaterThanOrEqual(a.candidates[2].eval);
  });
  it('prohraná pozice: kolečko musí blokovat otevřenou trojku (G8 nebo K8) a stejně prohrává', () => {
    const a = parseAnalysis(mate as string[]);
    const moves = a.candidates.map((c) => `${c.move.x},${c.move.y}`).sort();
    expect(moves).toEqual(['10,7', '6,7']);
    expect(a.candidates[0].eval).toBeLessThan(-15000);
    expect(a.candidates[0].winrate).toBe(0);
  });
  it('chyba enginu bez výsledku vyhodí výjimku', () => {
    expect(() => parseAnalysis(['ERROR Board is not empty.'])).toThrow();
  });
});
