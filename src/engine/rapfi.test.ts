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
    // na prvním místě je finální tah enginu
    expect(a.candidates[0].move).toEqual(a.best);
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

describe('parseAnalysis: finální tah enginu', () => {
  it('má přednost před dílčím výsledkem s vyšším hodnocením', () => {
    const lines = [
      'INFO PV 0', 'INFO NUMPV 2', 'INFO DEPTH 8', 'INFO EVAL -300', 'INFO WINRATE 0.16', 'INFO BESTLINE 8,6', 'INFO PV DONE',
      'INFO PV 1', 'INFO NUMPV 2', 'INFO DEPTH 6', 'INFO EVAL -100', 'INFO WINRATE 0.24', 'INFO BESTLINE 5,4', 'INFO PV DONE',
      '8,6',
    ];
    const a = parseAnalysis(lines);
    expect(a.best).toEqual({ x: 8, y: 6 });
    expect(a.candidates[0].move).toEqual({ x: 8, y: 6 });
  });
});
