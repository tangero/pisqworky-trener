// Rozpoznávání piškvorkových vzorů (trojka, čtyřka, vidlička …) pro vysvětlování tahů.
// Pravidlo pIšQworek: vyhrává PŘESNĚ pět; řada šesti a víc se nepočítá.

import { Board, DIRS, idx, inside, other, runLength, SIZE, type Player, type Pos } from './board';

/** Síla vzoru v jednom směru. */
export const Rank = {
  NONE: 0,
  OPEN_TWO: 1, // dvojka, ze které jde udělat otevřená trojka
  THREE: 2, // uzavřená trojka: dá se z ní udělat jen obyčejná čtyřka
  OPEN_THREE: 3, // otevřená trojka: příští tah z ní udělá otevřenou čtyřku
  FOUR: 4, // čtyřka s jedním vítězným polem
  OPEN_FOUR: 5, // čtyřka se dvěma vítěznými poli – nejde ubránit
  FIVE: 6, // přesně pět – výhra
} as const;
export type Rank = (typeof Rank)[keyof typeof Rank];

function withStone<T>(b: Board, p: Pos, c: Player, fn: () => T): T {
  const i = idx(p.x, p.y);
  const prev = b.cells[i];
  b.cells[i] = c;
  try {
    return fn();
  } finally {
    b.cells[i] = prev;
  }
}

/** Počet polí ve směru d, kterými c doplní přesně pětici obsahující p (p už je obsazeno c). */
function winPointsInDir(b: Board, p: Pos, c: Player, dx: number, dy: number): number {
  let count = 0;
  for (let k = -4; k <= 4; k++) {
    if (k === 0) continue;
    const q = { x: p.x + dx * k, y: p.y + dy * k };
    if (!inside(q.x, q.y) || b.get(q.x, q.y) !== 0) continue;
    // pole mezi p a q musí být všechna c, aby pětice obsahovala p
    let between = true;
    const step = Math.sign(k);
    for (let j = step; j !== k; j += step) {
      if (b.get(p.x + dx * j, p.y + dy * j) !== c) {
        between = false;
        break;
      }
    }
    if (!between) continue;
    if (withStone(b, q, c, () => runLength(b, q, c, dx, dy) === 5)) count++;
  }
  return count;
}

function rankInDir(b: Board, p: Pos, c: Player, dx: number, dy: number, depth: number): Rank {
  if (runLength(b, p, c, dx, dy) === 5) return Rank.FIVE;
  const wp = winPointsInDir(b, p, c, dx, dy);
  if (wp >= 2) return Rank.OPEN_FOUR;
  if (wp === 1) return Rank.FOUR;
  if (depth === 0) return Rank.NONE;
  let best: Rank = Rank.NONE;
  for (let k = -4; k <= 4; k++) {
    if (k === 0) continue;
    const q = { x: p.x + dx * k, y: p.y + dy * k };
    if (!inside(q.x, q.y) || b.get(q.x, q.y) !== 0) continue;
    const r = withStone(b, q, c, () => rankInDir(b, p, c, dx, dy, depth - 1));
    // o jeden tah slabší vzor
    const down: Rank =
      r === Rank.OPEN_FOUR
        ? Rank.OPEN_THREE
        : r === Rank.FOUR
          ? Rank.THREE
          : r === Rank.OPEN_THREE
            ? Rank.OPEN_TWO
            : Rank.NONE;
    if (down > best) best = down;
    if (best === Rank.OPEN_THREE) break;
  }
  return best;
}

export interface Threat {
  ranks: Rank[]; // pro každý ze 4 směrů
  five: boolean;
  openFours: number;
  fours: number; // včetně otevřených
  openThrees: number;
  threes: number; // uzavřené
  openTwos: number;
}

/** Co by hráč c získal tahem na prázdné pole p. */
export function threatAt(b: Board, p: Pos, c: Player): Threat {
  const ranks = withStone(b, p, c, () => DIRS.map(([dx, dy]) => rankInDir(b, p, c, dx, dy, 2)));
  return {
    ranks,
    five: ranks.includes(Rank.FIVE),
    openFours: ranks.filter((r) => r === Rank.OPEN_FOUR).length,
    fours: ranks.filter((r) => r === Rank.OPEN_FOUR || r === Rank.FOUR).length,
    openThrees: ranks.filter((r) => r === Rank.OPEN_THREE).length,
    threes: ranks.filter((r) => r === Rank.THREE).length,
    openTwos: ranks.filter((r) => r === Rank.OPEN_TWO).length,
  };
}

export type ThreatKind =
  | 'five'
  | 'openFour'
  | 'doubleFour'
  | 'fourThree'
  | 'doubleThree'
  | 'four'
  | 'openThree'
  | 'three'
  | 'twoTwos'
  | 'openTwo'
  | 'none';

/** Seřazeno od nejsilnějšího. Prvních pět druhů znamená (téměř) vynucenou výhru. */
export const KIND_ORDER: ThreatKind[] = [
  'five',
  'openFour',
  'doubleFour',
  'fourThree',
  'doubleThree',
  'four',
  'openThree',
  'three',
  'twoTwos',
  'openTwo',
  'none',
];

export function kindOf(t: Threat): ThreatKind {
  if (t.five) return 'five';
  if (t.openFours > 0) return 'openFour';
  if (t.fours >= 2) return 'doubleFour';
  if (t.fours >= 1 && t.openThrees >= 1) return 'fourThree';
  if (t.openThrees >= 2) return 'doubleThree';
  if (t.fours >= 1) return 'four';
  if (t.openThrees >= 1) return 'openThree';
  if (t.threes >= 1) return 'three';
  if (t.openTwos >= 2) return 'twoTwos';
  if (t.openTwos >= 1) return 'openTwo';
  return 'none';
}

export const kindStrength = (k: ThreatKind) => KIND_ORDER.length - KIND_ORDER.indexOf(k);
export const isDecisive = (k: ThreatKind) =>
  k === 'five' || k === 'openFour' || k === 'doubleFour' || k === 'fourThree';

export const KIND_LABEL: Record<ThreatKind, string> = {
  five: 'pětka',
  openFour: 'otevřená čtyřka',
  doubleFour: 'dvojitá čtyřka (4×4)',
  fourThree: 'vidlička 4×3',
  doubleThree: 'dvojitá trojka (3×3)',
  four: 'čtyřka',
  openThree: 'otevřená trojka',
  three: 'uzavřená trojka',
  twoTwos: 'dvě dvojky najednou',
  openTwo: 'otevřená dvojka',
  none: 'žádný vzor',
};

/** Tvar ve 4. pádě („tvoří otevřenou trojku“). */
export const KIND_ACC: Record<ThreatKind, string> = {
  five: 'pětku',
  openFour: 'otevřenou čtyřku',
  doubleFour: 'dvojitou čtyřku (4×4)',
  fourThree: 'vidličku 4×3',
  doubleThree: 'dvojitou trojku (3×3)',
  four: 'čtyřku',
  openThree: 'otevřenou trojku',
  three: 'uzavřenou trojku',
  twoTwos: 'dvě dvojky najednou',
  openTwo: 'otevřenou dvojku',
  none: 'nic',
};

/** Prázdná pole do vzdálenosti 2 od nějakého kamene (jen tam má smysl hledat). */
export function nearbyEmpty(b: Board, dist = 2): Pos[] {
  if (!b.cells.some((c) => c !== 0)) return [{ x: 7, y: 7 }];
  const out: Pos[] = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      if (b.get(x, y) !== 0) continue;
      let near = false;
      for (let dy = -dist; dy <= dist && !near; dy++)
        for (let dx = -dist; dx <= dist && !near; dx++) if (b.get(x + dx, y + dy) !== 0) near = true;
      if (near) out.push({ x, y });
    }
  return out;
}

/** Pole, kde hráč c okamžitě udělá pětku. */
export function winningPoints(b: Board, c: Player): Pos[] {
  return nearbyEmpty(b, 1).filter((p) => withStone(b, p, c, () => DIRS.some(([dx, dy]) => runLength(b, p, c, dx, dy) === 5)));
}

/** Pole, kde hráč c vytvoří hrozbu daného minimálního druhu. */
export function pointsWithKind(b: Board, c: Player, atLeast: ThreatKind): { pos: Pos; kind: ThreatKind }[] {
  const min = kindStrength(atLeast);
  const out: { pos: Pos; kind: ThreatKind }[] = [];
  for (const p of nearbyEmpty(b, 2)) {
    const k = kindOf(threatAt(b, p, c));
    if (kindStrength(k) >= min) out.push({ pos: p, kind: k });
  }
  return out.sort((a, b2) => kindStrength(b2.kind) - kindStrength(a.kind));
}

export interface ThreatLine {
  player: Player;
  kind: 'four' | 'openThree';
  from: Pos;
  to: Pos;
  /** Klíčová prázdná pole: vítězná pole pro čtyřku, blokovací / prodlužovací pole pro otevřenou trojku. */
  keyPoints: Pos[];
}

export interface ForkPoint {
  player: Player;
  pos: Pos;
  kind: 'doubleFour' | 'fourThree' | 'doubleThree';
}

export interface BoardThreats {
  lines: ThreatLine[];
  forks: ForkPoint[];
}

/** Sesbírá souvislé kameny barvy `c` v okolí pole `p` ve směru `(dx, dy)` (bez `p` samotného). */
function contiguousStonesAround(b: Board, p: Pos, c: Player, dx: number, dy: number): Pos[] {
  const neg: Pos[] = [];
  for (let k = 1; b.get(p.x - dx * k, p.y - dy * k) === c; k++) neg.push({ x: p.x - dx * k, y: p.y - dy * k });
  neg.reverse();
  const pos: Pos[] = [];
  for (let k = 1; b.get(p.x + dx * k, p.y + dy * k) === c; k++) pos.push({ x: p.x + dx * k, y: p.y + dy * k });
  return [...neg, ...pos];
}

/**
 * Analyzuje aktivní hrozby na desce pro vizuální „Taktický radar“:
 * - hotové čtyřky (včetně otevřených a s mezerou) a jejich vítězná pole,
 * - hotové otevřené trojky (včetně s mezerou) a jejich kritická pole,
 * - klíčové průsečíky vidliček (4×4, 4×3, 3×3).
 * Plně respektuje pravidlo přesně pěti (šestice se nepočítá).
 */
export function analyzeBoardThreats(b: Board): BoardThreats {
  if (b.moves.length < 3 && !b.cells.some((v) => v !== 0)) return { lines: [], forks: [] };
  const lines: ThreatLine[] = [];
  const forks: ForkPoint[] = [];
  const near1 = nearbyEmpty(b, 1);
  const near2 = nearbyEmpty(b, 2);

  for (const player of [1, 2] as const) {
    for (let dirIdx = 0; dirIdx < DIRS.length; dirIdx++) {
      const [dx, dy] = DIRS[dirIdx];
      const fourMap = new Map<string, { stones: Pos[]; keyPoints: Pos[] }>();
      const fourStoneKeys = new Set<string>();

      // 1. Hotové čtyřky: prázdná pole sousedící s kameny, kde položení dá přesně 5
      for (const w of near1) {
        const isFive = withStone(b, w, player, () => runLength(b, w, player, dx, dy) === 5);
        if (!isFive) continue;
        const stones = contiguousStonesAround(b, w, player, dx, dy);
        if (stones.length < 4) continue;
        const key = stones.map((s) => `${s.x},${s.y}`).join('|');
        const entry = fourMap.get(key) ?? { stones, keyPoints: [] };
        if (!entry.keyPoints.some((q) => q.x === w.x && q.y === w.y)) entry.keyPoints.push(w);
        fourMap.set(key, entry);
        for (const s of stones) fourStoneKeys.add(`${s.x},${s.y}`);
      }

      for (const { stones, keyPoints } of fourMap.values()) {
        lines.push({
          player,
          kind: 'four',
          from: stones[0],
          to: stones[stones.length - 1],
          keyPoints,
        });
      }

      // 2. Hotové otevřené trojky: prázdné pole, kde položení vytvoří otevřenou čtyřku
      const threeMap = new Map<string, { stones: Pos[]; keyPoints: Pos[] }>();
      for (const e of near1) {
        const makesOpenFour = withStone(b, e, player, () => {
          if (runLength(b, e, player, dx, dy) === 5) return false;
          return winPointsInDir(b, e, player, dx, dy) >= 2;
        });
        if (!makesOpenFour) continue;
        const stones = contiguousStonesAround(b, e, player, dx, dy);
        if (stones.length < 3) continue;
        // Nepřekrývat kameny, které už tvoří čtyřku ve stejném směru
        if (stones.some((s) => fourStoneKeys.has(`${s.x},${s.y}`))) continue;
        const key = stones.map((s) => `${s.x},${s.y}`).join('|');
        const entry = threeMap.get(key) ?? { stones, keyPoints: [] };
        if (!entry.keyPoints.some((q) => q.x === e.x && q.y === e.y)) entry.keyPoints.push(e);
        threeMap.set(key, entry);
      }

      for (const { stones, keyPoints } of threeMap.values()) {
        lines.push({
          player,
          kind: 'openThree',
          from: stones[0],
          to: stones[stones.length - 1],
          keyPoints,
        });
      }
    }

    // 3. Průsečíky vidliček (4×4, 4×3, 3×3)
    const playerForks: ForkPoint[] = [];
    for (const p of near2) {
      const k = kindOf(threatAt(b, p, player));
      if (k === 'doubleFour' || k === 'fourThree' || k === 'doubleThree') {
        playerForks.push({ player, pos: p, kind: k });
      }
    }
    playerForks.sort((a, b2) => kindStrength(b2.kind) - kindStrength(a.kind));
    forks.push(...playerForks.slice(0, 4));
  }

  return { lines, forks };
}

export { other };
