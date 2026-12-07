// Základní model hrací plochy pIšQworek: 15×15, vyhrává PŘESNĚ pět v řadě.

export const SIZE = 15;

/** 0 = prázdné, 1 = křížek (X, hraje první), 2 = kolečko (O). */
export type Stone = 0 | 1 | 2;
export type Player = 1 | 2;

export interface Pos {
  x: number; // sloupec 0..14 (A..O)
  y: number; // řádek 0..14 shora
}

export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

export const other = (p: Player): Player => (p === 1 ? 2 : 1);
export const idx = (x: number, y: number) => y * SIZE + x;
export const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
export const samePos = (a: Pos | null | undefined, b: Pos | null | undefined) =>
  !!a && !!b && a.x === b.x && a.y === b.y;

const COLS_PLAIN = 'ABCDEFGHIJKLMNO'.split('');

/** Lidsky čitelná souřadnice, např. „H8“ (sloupec písmenem, řádek číslem zdola). */
export function posName(p: Pos): string {
  return `${COLS_PLAIN[p.x]}${SIZE - p.y}`;
}

export const symbol = (p: Player) => (p === 1 ? '✕' : '○');
export const playerName = (p: Player) => (p === 1 ? 'křížek' : 'kolečko');

export class Board {
  readonly cells: Uint8Array;
  readonly moves: Pos[];

  constructor(moves: Pos[] = []) {
    this.cells = new Uint8Array(SIZE * SIZE);
    this.moves = [];
    for (const m of moves) this.play(m);
  }

  clone(): Board {
    return new Board(this.moves);
  }

  get(x: number, y: number): Stone {
    return inside(x, y) ? (this.cells[idx(x, y)] as Stone) : 0;
  }

  isEmpty(p: Pos): boolean {
    return inside(p.x, p.y) && this.cells[idx(p.x, p.y)] === 0;
  }

  /** Kdo je na tahu. Tahy se vždy střídají X, O, X, … (i při zahájení SWAP). */
  get toMove(): Player {
    return this.moves.length % 2 === 0 ? 1 : 2;
  }

  get lastMove(): Pos | null {
    return this.moves[this.moves.length - 1] ?? null;
  }

  play(p: Pos): void {
    if (!this.isEmpty(p)) throw new Error(`Pole ${posName(p)} není volné`);
    this.cells[idx(p.x, p.y)] = this.toMove;
    this.moves.push({ x: p.x, y: p.y });
  }

  undo(): Pos | undefined {
    const m = this.moves.pop();
    if (m) this.cells[idx(m.x, m.y)] = 0;
    return m;
  }

  isFull(): boolean {
    return this.moves.length >= SIZE * SIZE;
  }
}

/** Délka souvislé řady kamenů `c` přes pole p ve směru d (p samo se počítá jako c). */
export function runLength(b: Board, p: Pos, c: Player, dx: number, dy: number): number {
  let n = 1;
  for (let k = 1; b.get(p.x + dx * k, p.y + dy * k) === c; k++) n++;
  for (let k = 1; b.get(p.x - dx * k, p.y - dy * k) === c; k++) n++;
  return n;
}

/** Vznikne tahem c na p přesně pětice? (šestice a víc podle pravidel pIšQworek nevyhrává) */
export function makesFive(b: Board, p: Pos, c: Player): boolean {
  return DIRS.some(([dx, dy]) => runLength(b, p, c, dx, dy) === 5);
}

/** Vítězná pětice končící posledním tahem, nebo null. */
export function winningLine(b: Board): Pos[] | null {
  const last = b.lastMove;
  if (!last) return null;
  const c = b.get(last.x, last.y) as Player;
  for (const [dx, dy] of DIRS) {
    if (runLength(b, last, c, dx, dy) !== 5) continue;
    let sx = last.x;
    let sy = last.y;
    while (b.get(sx - dx, sy - dy) === c) {
      sx -= dx;
      sy -= dy;
    }
    return Array.from({ length: 5 }, (_, k) => ({ x: sx + dx * k, y: sy + dy * k }));
  }
  return null;
}
