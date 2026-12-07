// Klient pro engine Rapfi běžící ve Web Workeru (public/engine/worker.js).
// Komunikace protokolem Piskvork; souřadnice „x,y“ s počátkem vlevo nahoře.

import type { Pos } from '../game/board';

export interface Candidate {
  move: Pos;
  /** Hodnocení z pohledu hráče na tahu (Rapfi „eval“, ±20000 ≈ vynucená výhra/prohra). */
  eval: number;
  /** Pravděpodobnost výhry hráče na tahu 0..1. */
  winrate: number;
  /** Očekávané pokračování (první tah = move). */
  pv: Pos[];
  depth: number;
}

export interface Analysis {
  candidates: Candidate[]; // seřazeno od nejlepšího
  best: Pos | null;
}

export type EngineStatus =
  | { state: 'idle' }
  | { state: 'loading'; progress: number | null; text: string }
  | { state: 'ready' }
  | { state: 'error'; error: string };

type Listener = (s: EngineStatus) => void;

/** Hodnoty eval nad touto hranicí znamenají nalezenou vynucenou výhru/prohru. */
export const MATE_THRESHOLD = 15000;

function parseCoord(s: string): Pos | null {
  const m = /^(-?\d+),(-?\d+)$/.exec(s.trim());
  if (!m) return null;
  return { x: Number(m[1]), y: Number(m[2]) };
}

export class RapfiEngine {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, { lines: string[]; resolve: (l: string[]) => void; reject: (e: Error) => void }>();
  private current: number | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private listeners = new Set<Listener>();
  status: EngineStatus = { state: 'idle' };
  private readyPromise: Promise<void> | null = null;
  debug = false;

  onStatus(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  private setStatus(s: EngineStatus) {
    this.status = s;
    this.listeners.forEach((fn) => fn(s));
  }

  start(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      const base = new URL('engine/', new URL(import.meta.env.BASE_URL, location.href)).href;
      const w = new Worker(base + 'worker.js');
      this.worker = w;
      this.setStatus({ state: 'loading', progress: null, text: 'Načítám engine…' });
      w.onmessage = (e: MessageEvent) => {
        const msg = e.data;
        switch (msg.type) {
          case 'status': {
            // Emscripten: „Downloading data... (123/456)“
            const m = /\((\d+)\/(\d+)\)/.exec(msg.status ?? '');
            if (m) this.setStatus({ state: 'loading', progress: Number(m[1]) / Number(m[2]), text: 'Stahuji neuronovou síť…' });
            break;
          }
          case 'ready':
            this.runJob(['START 15'])
              .then((lines) => {
                if (!lines.some((l) => l.trim() === 'OK')) throw new Error('Engine neodpověděl na START');
                return this.runJob([
                  'INFO rule 1', // přesně pět (standard gomoku)
                  'INFO show_detail 2',
                  'INFO timeout_match 0',
                  'INFO time_left 2147483647',
                  'INFO max_memory 67108864',
                  'INFO caution_factor 2',
                ]);
              })
              .then(() => {
                this.setStatus({ state: 'ready' });
                resolve();
              })
              .catch((err) => {
                this.setStatus({ state: 'error', error: String(err) });
                reject(err);
              });
            break;
          case 'fatal':
            this.setStatus({ state: 'error', error: msg.error });
            reject(new Error(msg.error));
            break;
          case 'out':
          case 'err':
            if (this.debug) console.debug('[rapfi]', msg.line);
            if (this.current !== null) this.pending.get(this.current)?.lines.push(msg.line);
            break;
          case 'done': {
            const job = this.pending.get(msg.id);
            if (!job) break;
            this.pending.delete(msg.id);
            this.current = null;
            if (msg.error) job.reject(new Error(msg.error));
            else job.resolve(job.lines);
            break;
          }
        }
      };
      w.onerror = (e) => {
        this.setStatus({ state: 'error', error: e.message || 'Chyba workeru' });
        reject(new Error(e.message));
      };
      w.postMessage({ type: 'init', base });
    });
    return this.readyPromise;
  }

  /** Úlohy běží jedna po druhé; engine je jednovláknový. */
  private runJob(commands: string[]): Promise<string[]> {
    const run = () =>
      new Promise<string[]>((resolve, reject) => {
        const id = this.nextId++;
        this.pending.set(id, { lines: [], resolve, reject });
        this.current = id;
        this.worker!.postMessage({ type: 'job', id, commands });
      });
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => undefined);
    return p;
  }

  private boardBlock(moves: Pos[]): string {
    const toMove = moves.length % 2; // 0 = X na tahu
    const rows = moves.map((m, i) => `${m.x},${m.y},${i % 2 === toMove ? 1 : 2}`);
    return ['YXBOARD', ...rows, 'DONE'].join('\n');
  }

  /**
   * Rozbor pozice: až `multipv` nejlepších tahů pro hráče na tahu.
   * `timeMs` je časový limit výpočtu.
   */
  async analyze(moves: Pos[], opts: { timeMs: number; multipv?: number }): Promise<Analysis> {
    await this.start();
    const multipv = Math.max(1, opts.multipv ?? 1);
    const lines = await this.runJob([
      `INFO timeout_turn ${Math.round(opts.timeMs)}`,
      this.boardBlock(moves),
      `YXNBEST ${multipv}`,
    ]);
    return parseAnalysis(lines);
  }

  /**
   * Tah soupeře v dané síle (1–100). Síla < 100 používá vestavěné oslabení Rapfi
   * (mělčí výpočet a náhodný výběr z několika dobrých tahů).
   */
  async pickMove(moves: Pos[], strength: number, timeMs: number): Promise<Pos | null> {
    await this.start();
    const s = Math.max(1, Math.min(100, Math.round(strength)));
    const lines = await this.runJob([
      `INFO strength ${s}`,
      `INFO timeout_turn ${Math.round(timeMs)}`,
      this.boardBlock(moves),
      'YXNBEST 1',
      'INFO strength 100',
    ]);
    return parseAnalysis(lines).best;
  }

  /** Rapfi navrhne tři kameny vyváženého zahájení (X, O, X), nebo null. */
  async openingThree(): Promise<Pos[] | null> {
    await this.start();
    const lines = await this.runJob(['INFO timeout_turn 1000', 'SWAP2BOARD\nDONE', 'INFO rule 1']);
    if (lines.some((l) => l.includes('No available opening'))) return null;
    for (const l of lines) {
      const parts = l.trim().split(/\s+/);
      if (parts.length === 3) {
        const ps = parts.map(parseCoord);
        if (ps.every(Boolean)) return ps as Pos[];
      }
    }
    return null;
  }

  /** K prvním dvěma kamenům (X, O) najde třetí křížek tak, aby zahájení bylo co nejvyrovnanější. */
  async balanceThird(two: Pos[], timeMs: number): Promise<Pos | null> {
    await this.start();
    const lines = await this.runJob([`INFO timeout_turn ${Math.round(timeMs)}`, this.boardBlock(two), 'YXBALANCEONE 0']);
    for (let i = lines.length - 1; i >= 0; i--) {
      const c = parseCoord(lines[i]);
      if (c) return c;
    }
    return null;
  }

  /**
   * SWAP 2 – rozhodnutí enginu po 3 (nebo 5) kamenech.
   * Vrací: 'swap' (bere stranu, která naposledy táhla), jeden tah (bere stranu na tahu
   * a hraje), nebo dva tahy (přidává kolečko a křížek).
   */
  async swap2Decision(moves: Pos[], timeMs: number): Promise<{ kind: 'swap' } | { kind: 'move'; moves: Pos[] }> {
    await this.start();
    const toMove = moves.length % 2;
    const rows = moves.map((m, i) => `${m.x},${m.y},${i % 2 === toMove ? 1 : 2}`);
    const lines = await this.runJob([
      `INFO timeout_turn ${Math.round(timeMs)}`,
      ['SWAP2BOARD', ...rows, 'DONE'].join('\n'),
      'INFO rule 1', // SWAP2BOARD přepne engine do režimu SWAP2 – vrátit
    ]);
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i].trim();
      if (l === 'SWAP') return { kind: 'swap' };
      const parts = l.split(/\s+/).map(parseCoord);
      if (parts.length >= 1 && parts.length <= 2 && parts.every(Boolean)) return { kind: 'move', moves: parts as Pos[] };
    }
    throw new Error('Engine nevrátil rozhodnutí pro SWAP 2');
  }
}

/** Rapfi vypisuje vynucenou výhru jako „M12“ / „-M12“ (mat za 12 půltahů). */
export function parseEval(val: string): number {
  const m = /^([+-]?)M(\d+)$/.exec(val.trim());
  if (m) {
    const v = 20000 - Number(m[2]);
    return m[1] === '-' ? -v : v;
  }
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

/** Zpracuje výstup „INFO PV …“ bloků. Bere poslední (nejhlubší) údaj pro každé PV. */
export function parseAnalysis(lines: string[]): Analysis {
  const byPv = new Map<number, Candidate>();
  let cur: Partial<Candidate> & { idx?: number } = {};
  let best: Pos | null = null;
  const errors: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('INFO ')) {
      const rest = line.slice(5);
      const sp = rest.indexOf(' ');
      const key = sp < 0 ? rest : rest.slice(0, sp);
      const val = sp < 0 ? '' : rest.slice(sp + 1).trim();
      switch (key) {
        case 'PV':
          if (val === 'DONE') {
            if (cur.idx !== undefined && cur.pv && cur.pv.length > 0) {
              byPv.set(cur.idx, {
                move: cur.pv[0],
                eval: cur.eval ?? 0,
                winrate: cur.winrate ?? 0.5,
                pv: cur.pv,
                depth: cur.depth ?? 0,
              });
            }
            cur = {};
          } else cur = { idx: Number(val) };
          break;
        case 'DEPTH':
          cur.depth = Number(val);
          break;
        case 'EVAL':
          cur.eval = parseEval(val);
          break;
        case 'WINRATE':
          cur.winrate = Number(val);
          break;
        case 'BESTLINE':
          cur.pv = val
            .split(/\s+/)
            .map(parseCoord)
            .filter((p): p is Pos => !!p);
          break;
      }
      continue;
    }
    if (line.startsWith('ERROR')) errors.push(line);
    const c = parseCoord(line);
    if (c) best = c;
  }
  if (errors.length && !byPv.size) throw new Error(`Engine: ${errors.join('; ')}`);
  const candidates = [...byPv.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  // Finální odpověď enginu má přednost před dílčími výsledky: jeho tah dej na první místo.
  if (best) {
    const i = candidates.findIndex((c) => c.move.x === best!.x && c.move.y === best!.y);
    if (i > 0) candidates.unshift(...candidates.splice(i, 1));
  }
  if (!best && candidates[0]) best = candidates[0].move;
  return { candidates, best };
}

export const engine = new RapfiEngine();
