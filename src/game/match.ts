// Řízení partie proti počítači: zahájení (volné, SWAP 1, SWAP 2), tahy, hodnocení, hodiny.

import { Board, other, playerName, posName, SIZE, winningLine, type Player, type Pos } from './board';
import { hintFor, openingVerdict, reviewMove, type Grade, type MoveReview } from './coach';
import { pickTournamentOpening } from './openings';
import { saveGame, saveSettings, type GameSettings } from './settings';
import { engine, type Analysis } from '../engine/rapfi';

export type Phase =
  | 'idle'
  | 'place-opening' // hráč klade kameny zahájení
  | 'choose-side' // hráč volí stranu (případně přidává dva kameny ve SWAP 2)
  | 'user-turn'
  | 'engine-turn'
  | 'over';

export interface MatchResult {
  winner: Player | 0;
  line: Pos[] | null;
  reason: string;
}

export interface MatchState {
  settings: GameSettings;
  moves: Pos[];
  userColor: Player | null;
  phase: Phase;
  /** Kolik kamenů má po kladení zahájení ležet (3 nebo 5). */
  placeTarget: number;
  /** Ve volbě strany je povoleno „přidat dva kameny“ (SWAP 2). */
  canPutTwo: boolean;
  openingLength: number;
  busy: string | null;
  reviews: Record<number, MoveReview>;
  lastReview: MoveReview | null;
  periodic: MoveReview[] | null;
  notes: string[];
  hint: { pos: Pos | null; text: string } | null;
  hintsUsed: number;
  undos: number;
  result: MatchResult | null;
  error: string | null;
  clocks: Record<Player, number> | null;
  /** Aktuální šance křížku ✕ (0..1) pro živý eval bar. */
  liveXWinrate: number | null;
}

function emptyState(settings: GameSettings): MatchState {
  return {
    settings,
    moves: [],
    userColor: null,
    phase: 'idle',
    placeTarget: 0,
    canPutTwo: false,
    openingLength: 0,
    busy: null,
    reviews: {},
    lastReview: null,
    periodic: null,
    notes: [],
    hint: null,
    hintsUsed: 0,
    undos: 0,
    result: null,
    error: null,
    clocks: null,
    liveXWinrate: null,
  };
}

/** Náhradní zahájení, kdyby engine žádné nenabídl: tři kameny poblíž středu. */
export function fallbackOpening(rand = Math.random): Pos[] {
  const c = Math.floor(SIZE / 2);
  const pts: Pos[] = [{ x: c, y: c }];
  while (pts.length < 3) {
    const p = { x: c + Math.floor(rand() * 5) - 2, y: c + Math.floor(rand() * 5) - 2 };
    if (!pts.some((q) => q.x === p.x && q.y === p.y)) pts.push(p);
  }
  return pts;
}

const pct = (w: number) => `${Math.round(w * 100)} %`;

export class MatchController {
  state: MatchState;
  private gen = 0;
  private listeners = new Set<() => void>();
  private analyses = new Map<string, Promise<Analysis | null>>();
  private reviewedSincePeriodic = 0;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private clockLast = 0;
  private gameId = '';

  constructor(settings: GameSettings) {
    this.state = emptyState(settings);
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.state;

  private set(patch: Partial<MatchState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  private board(moves = this.state.moves) {
    return new Board(moves);
  }

  private key(moves: Pos[], multipv: number) {
    return `${multipv}|${moves.map((m) => `${m.x},${m.y}`).join(';')}`;
  }

  /** Rozbor pozice s mezipamětí (stejnou pozici nepočítáme dvakrát). */
  private analysis(moves: Pos[], multipv: number): Promise<Analysis | null> {
    const k = this.key(moves, multipv);
    let p = this.analyses.get(k);
    if (!p) {
      p = engine.analyze(moves, { timeMs: this.state.settings.thinkMs, multipv }).catch((e) => {
        console.warn('Rozbor selhal', e);
        return null;
      });
      this.analyses.set(k, p);
    }
    return p;
  }

  private fail(gen: number, e: unknown) {
    if (gen !== this.gen) return;
    this.set({ busy: null, error: String(e instanceof Error ? e.message : e) });
  }

  /** Přepnutí vizuálních pomůcek během partie (radar, eval bar). */
  updateVisuals(patch: Partial<Pick<GameSettings, 'threatRadar' | 'showEvalBar'>>) {
    const settings = { ...this.state.settings, ...patch };
    saveSettings(settings);
    this.set({ settings });
  }

  /** Uloží živou šanci křížku ✕ z rozboru pozice (pokud pozice stále odpovídá). */
  private recordEval(movesLen: number, an: Analysis | null) {
    const wr = an?.candidates[0]?.winrate;
    if (wr === undefined || this.state.moves.length !== movesLen) return;
    const toMove: Player = movesLen % 2 === 0 ? 1 : 2;
    this.set({ liveXWinrate: toMove === 1 ? wr : 1 - wr });
  }

  // ---------------------------------------------------------------- nová hra

  newGame(settings: GameSettings) {
    this.gen++;
    this.stopClock();
    this.analyses.clear();
    this.reviewedSincePeriodic = 0;
    this.gameId = `${Date.now()}`;
    const s = emptyState(settings);
    if (settings.clockMin > 0) s.clocks = { 1: settings.clockMin * 60000, 2: settings.clockMin * 60000 };
    this.state = s;

    if (settings.opening === 'free') {
      if (settings.opener === 'user') {
        this.set({ userColor: 1, openingLength: 0, notes: ['Začínáš křížkem. Dobrý první tah je uprostřed plochy (H8).'] });
        this.startUserTurn();
      } else {
        this.set({ userColor: 2, openingLength: 0 });
        this.playEngine({ x: 7, y: 7 });
        this.startUserTurn();
      }
      return;
    }

    if (settings.opener === 'user') {
      this.set({
        phase: 'place-opening',
        placeTarget: 3,
        notes: [
          'Zahajuješ ty: polož tři kameny – křížek, kolečko, křížek. Snaž se, aby pozice byla vyrovnaná (~50 %), protože soupeř si pak vybere stranu.',
        ],
      });
      return;
    }

    // Počítač staví vyvážené turnajové zahájení kolem středu H8 v náhodné D4 orientaci
    const picked = pickTournamentOpening();
    this.set({
      moves: picked.stones,
      openingLength: 3,
      busy: null,
      phase: 'choose-side',
      canPutTwo: settings.opening === 'swap2',
      liveXWinrate: picked.opening.xWinrate,
      notes: [
        settings.opening === 'swap2'
          ? `Počítač postavil zahájení „${picked.opening.name}“. Vyber si stranu, nebo přidej kolečko a křížek – pak bude vybírat počítač.`
          : `Počítač postavil zahájení „${picked.opening.name}“. Vyber si, za koho budeš hrát. Na tahu je pak kolečko.`,
      ],
    });
  }

  /** Spustí tréninkovou partii přímo z vybraného zahájení z knihovny. */
  startFromOpening(settings: GameSettings, stones: Pos[], role: 'x' | 'o' | 'swap2', openingName?: string) {
    this.gen++;
    this.stopClock();
    this.analyses.clear();
    this.reviewedSincePeriodic = 0;
    this.gameId = `${Date.now()}`;
    const s = emptyState(settings);
    if (settings.clockMin > 0) s.clocks = { 1: settings.clockMin * 60000, 2: settings.clockMin * 60000 };
    this.state = s;

    const label = openingName ? `„${openingName}“` : 'z knihovny';
    if (role === 'swap2') {
      this.set({
        moves: [...stones],
        openingLength: stones.length,
        phase: 'choose-side',
        canPutTwo: true,
        notes: [`Trénink zahájení ${label} (SWAP 2). Vyber si stranu, nebo přidej dva kameny.`],
      });
      return;
    }

    const userColor: Player = role === 'x' ? 1 : 2;
    this.set({
      moves: [...stones],
      openingLength: stones.length,
      userColor,
      notes: [`Trénuješ zahájení ${label} za ${playerName(userColor)}.`],
    });
    this.afterOpening();
  }

  /** Naváže na libovolnou rozehranou pozici (např. dohrávka z historie partií). */
  resumeFromPosition(settings: GameSettings, moves: Pos[], userColor: Player) {
    this.gen++;
    this.stopClock();
    this.analyses.clear();
    this.reviewedSincePeriodic = 0;
    this.gameId = `${Date.now()}`;
    const s = emptyState(settings);
    if (settings.clockMin > 0) s.clocks = { 1: settings.clockMin * 60000, 2: settings.clockMin * 60000 };
    this.state = s;
    this.set({
      moves: [...moves],
      openingLength: Math.min(moves.length, 3),
      userColor,
      notes: [`Dohrávka pozice od ${moves.length}. tahu za ${playerName(userColor)}.`],
    });
    if (this.checkEnd()) return;
    this.afterOpening();
  }

  // ---------------------------------------------------------------- vstup od hráče

  clickCell(p: Pos) {
    const st = this.state;
    if (st.busy) return;
    const b = this.board();
    if (!b.isEmpty(p)) return;
    if (st.phase === 'place-opening') {
      const moves = [...st.moves, p];
      this.set({ moves });
      if (moves.length >= st.placeTarget) this.finishUserOpening();
      return;
    }
    if (st.phase === 'user-turn' && b.toMove === st.userColor) this.userMove(p);
  }

  private async finishUserOpening() {
    const gen = this.gen;
    const st = this.state;
    const moves = st.moves;
    this.set({ openingLength: moves.length, busy: 'Počítač posuzuje zahájení…' });
    try {
      const notes: string[] = [];
      if (moves.length === 3) {
        const an = await this.analysis(moves, 1);
        if (gen !== this.gen) return;
        const wrO = an?.candidates[0]?.winrate ?? 0.5;
        this.set({ liveXWinrate: 1 - wrO });
        const verdict = openingVerdict(wrO);
        notes.push(verdict.text);
        if (verdict.balance < 0.84) {
          const third = await engine.balanceThird(moves.slice(0, 2), Math.min(this.state.settings.thinkMs, 1500));
          if (gen !== this.gen) return;
          if (third && this.board(moves.slice(0, 2)).isEmpty(third))
            notes.push(`Tip: se stejnými prvními dvěma kameny by byl vyrovnanější třetí křížek na ${posName(third)}.`);
        }
        if (st.settings.opening === 'swap1') {
          const engineColor: Player = wrO >= 0.5 ? 2 : 1;
          notes.push(`Počítač si vybral ${playerName(engineColor)}.`);
          this.set({ userColor: other(engineColor), notes, busy: null });
          this.afterOpening();
          return;
        }
        // SWAP 2
        const d = await engine.swap2Decision(moves, this.state.settings.thinkMs);
        if (gen !== this.gen) return;
        if (d.kind === 'swap') {
          notes.push('Počítač si vzal křížek. Hraješ za kolečko a jsi na tahu.');
          this.set({ userColor: 2, notes, busy: null });
          this.afterOpening();
        } else if (d.moves.length === 1) {
          notes.push('Počítač si vzal kolečko a zahrál.');
          this.set({ userColor: 1, notes, busy: null, phase: 'engine-turn' });
          this.playEngine(d.moves[0]);
          if (!this.state.result) this.startUserTurn();
        } else {
          notes.push('Počítač přidal kolečko a křížek. Teď si vyber stranu ty.');
          this.set({ moves: [...moves, ...d.moves], openingLength: 5, notes, busy: null, phase: 'choose-side', canPutTwo: false });
        }
        return;
      }
      // 5 kamenů: hráč přidal dva ve SWAP 2, rozhoduje počítač
      const d = await engine.swap2Decision(moves, this.state.settings.thinkMs);
      if (gen !== this.gen) return;
      if (d.kind === 'swap') {
        notes.push('Počítač si vzal křížek. Hraješ za kolečko a jsi na tahu.');
        this.set({ userColor: 2, notes, busy: null });
        this.afterOpening();
      } else {
        notes.push('Počítač si vzal kolečko a zahrál.');
        this.set({ userColor: 1, notes, busy: null, phase: 'engine-turn' });
        this.playEngine(d.moves[0]);
        if (!this.state.result) this.startUserTurn();
      }
    } catch (e) {
      this.fail(gen, e);
    }
  }

  async chooseSide(choice: Player | 'putTwo') {
    const st = this.state;
    if (st.phase !== 'choose-side' || st.busy) return;
    if (choice === 'putTwo') {
      this.set({ phase: 'place-opening', placeTarget: 5, notes: ['Přidej kolečko a potom křížek. Počítač si pak vybere stranu.'] });
      return;
    }
    const gen = this.gen;
    this.set({ busy: 'Vyhodnocuji tvou volbu…' });
    const an = await this.analysis(st.moves, 1);
    if (gen !== this.gen) return;
    const wrToMove = an?.candidates[0]?.winrate ?? 0.5;
    const toMove = this.board().toMove;
    const userWr = choice === toMove ? wrToMove : 1 - wrToMove;
    const better = userWr >= 0.5;
    const notes = [
      `Hraješ za ${playerName(choice)}. Podle enginu máš šanci ${pct(userWr)}.`,
      better
        ? 'Dobrá volba – vybral sis lepší stranu.'
        : `Lepší by bylo vzít ${playerName(other(choice))} (${pct(1 - userWr)}). Při volbě strany se ptej: kdo má víc kamenů v útočných pozicích a kdo je na tahu?`,
    ];
    this.set({ userColor: choice, notes, busy: null });
    this.afterOpening();
  }

  private afterOpening() {
    const b = this.board();
    if (b.toMove === this.state.userColor) this.startUserTurn();
    else this.engineTurn();
  }

  // ---------------------------------------------------------------- průběh hry

  private startUserTurn() {
    if (this.state.result) return;
    const gen = this.gen;
    const len = this.state.moves.length;
    this.set({ phase: 'user-turn', hint: null });
    this.startClock();
    // rozbor pozice počítáme na pozadí, zatímco hráč přemýšlí
    void this.analysis(this.state.moves, 3).then((an) => {
      if (gen === this.gen) this.recordEval(len, an);
    });
  }

  private playEngine(p: Pos) {
    this.tick(); // dosavadní čas připsat ještě straně, která táhla
    const moves = [...this.state.moves, p];
    this.set({ moves });
    this.checkEnd();
  }

  private endResult(): MatchResult | null {
    const b = this.board();
    const line = winningLine(b);
    if (line) {
      const winner = b.get(line[0].x, line[0].y) as Player;
      return { winner, line, reason: winner === this.state.userColor ? 'Vyhrál jsi pětkou!' : 'Počítač udělal pětku.' };
    }
    if (b.isFull()) return { winner: 0, line: null, reason: 'Plocha je plná – remíza.' };
    return null;
  }

  private checkEnd(): boolean {
    const r = this.endResult();
    if (r) this.finish(r);
    return !!r;
  }

  private finish(result: MatchResult) {
    this.stopClock();
    this.set({ result, phase: 'over', busy: null });
    const grades: Record<string, number> = {};
    Object.values(this.state.reviews).forEach((r) => (grades[r.grade] = (grades[r.grade] ?? 0) + 1));
    if (this.state.userColor)
      saveGame({
        id: this.gameId,
        date: new Date().toISOString(),
        settings: this.state.settings,
        moves: this.state.moves,
        userColor: this.state.userColor,
        result: result.winner === 0 ? 'draw' : result.winner === this.state.userColor ? 'win' : 'loss',
        grades,
      });
  }

  private async userMove(p: Pos) {
    this.tick(); // dosavadní čas připsat ještě hráči
    const gen = this.gen;
    const st = this.state;
    const before = this.board();
    const ply = st.moves.length;
    const movesBefore = st.moves;
    const moves = [...movesBefore, p];
    this.set({ moves, phase: 'engine-turn', busy: 'Hodnotím tah…', hint: null, lastReview: null });
    try {
      const anBefore = await this.analysis(movesBefore, 3);
      if (gen !== this.gen) return;
      const endRes = this.endResult();
      const ended = !!endRes;
      const anAfter = ended ? null : await this.analysis(moves, 1);
      if (gen !== this.gen) return;
      if (anAfter) this.recordEval(moves.length, anAfter);
      const review = reviewMove(before, p, anBefore, anAfter);
      const reviews = { ...this.state.reviews, [ply]: review };
      this.reviewedSincePeriodic++;
      let periodic = this.state.periodic;
      const every = st.settings.tournamentMode ? 0 : st.settings.reviewEvery;
      if (every > 0 && this.reviewedSincePeriodic >= every && !ended) {
        this.reviewedSincePeriodic = 0;
        periodic = Object.values(reviews)
          .sort((a, b) => a.ply - b.ply)
          .slice(-every);
      }
      const showLive = !st.settings.tournamentMode && st.settings.liveCoach;
      this.set({ reviews, lastReview: showLive || ended ? review : null, periodic });
      if (endRes) {
        this.finish(endRes);
        return;
      }
      await this.engineTurn(anAfter);
    } catch (e) {
      this.fail(gen, e);
    }
  }

  private async engineTurn(known: Analysis | null = null) {
    const gen = this.gen;
    const st = this.state;
    this.set({ phase: 'engine-turn', busy: 'Počítač přemýšlí…' });
    this.startClock();
    try {
      let mv: Pos | null = null;
      if (st.settings.strength >= 100) {
        const an = known ?? (await this.analysis(st.moves, 1));
        mv = an?.best ?? null;
      } else {
        mv = await engine.pickMove(st.moves, st.settings.strength, Math.min(st.settings.thinkMs, 800));
      }
      if (gen !== this.gen) return;
      const b = this.board();
      if (!mv || !b.isEmpty(mv)) {
        const an = known ?? (await this.analysis(st.moves, 1));
        mv = an?.best ?? null;
      }
      if (gen !== this.gen) return;
      if (!mv || !b.isEmpty(mv)) throw new Error('Počítač nenašel tah.');
      this.set({ busy: null });
      this.playEngine(mv);
      if (!this.state.result) this.startUserTurn();
    } catch (e) {
      this.fail(gen, e);
    }
  }

  async requestHint() {
    const st = this.state;
    if (st.phase !== 'user-turn' || st.settings.tournamentMode) return;
    const gen = this.gen;
    this.set({ busy: 'Hledám radu…' });
    const an = await this.analysis(st.moves, 3);
    if (gen !== this.gen) return;
    this.set({ busy: null, hint: hintFor(this.board(), an), hintsUsed: st.hintsUsed + 1 });
  }

  dismissPeriodic() {
    this.set({ periodic: null });
  }

  dismissError() {
    this.set({ error: null });
  }

  /** Vrátí poslední vlastní tah (i odpověď počítače). */
  undo() {
    const st = this.state;
    if (!(st.phase === 'user-turn' || st.phase === 'over' || (st.phase === 'engine-turn' && st.error))) return;
    if (!st.userColor) return;
    const moves = [...st.moves];
    const b = new Board(moves);
    // odebíráme, dokud neodebereme jeden tah hráče a není znovu na tahu
    let removedUser = false;
    while (moves.length > st.openingLength) {
      const last = moves.length - 1;
      const color: Player = last % 2 === 0 ? 1 : 2;
      moves.pop();
      b.undo();
      if (color === st.userColor) removedUser = true;
      if (removedUser && b.toMove === st.userColor) break;
    }
    if (!removedUser) return;
    this.gen++;
    const reviews = Object.fromEntries(Object.entries(st.reviews).filter(([k]) => Number(k) < moves.length));
    this.set({ moves, reviews, result: null, lastReview: null, periodic: null, hint: null, busy: null, error: null, undos: st.undos + 1 });
    if (b.toMove === st.userColor) this.startUserTurn();
    else this.engineTurn();
  }

  resign() {
    if (!this.state.userColor || this.state.result) return;
    this.gen++;
    this.finish({ winner: other(this.state.userColor), line: null, reason: 'Vzdal jsi partii.' });
  }

  // ---------------------------------------------------------------- hodiny

  private startClock() {
    if (!this.state.clocks || this.clockTimer) return;
    this.clockLast = Date.now();
    this.clockTimer = setInterval(() => this.tick(), 250);
  }

  private stopClock() {
    if (this.clockTimer) clearInterval(this.clockTimer);
    this.clockTimer = null;
  }

  private tick() {
    if (!this.clockTimer) return;
    const st = this.state;
    const now = Date.now();
    const dt = now - this.clockLast;
    this.clockLast = now;
    if (!st.clocks || st.result || !(st.phase === 'user-turn' || st.phase === 'engine-turn')) return;
    const side = this.board().toMove;
    const left = Math.max(0, st.clocks[side] - dt);
    this.set({ clocks: { ...st.clocks, [side]: left } });
    if (left === 0) {
      this.gen++;
      this.finish({
        winner: other(side),
        line: null,
        reason: side === st.userColor ? 'Došel ti čas.' : 'Počítači došel čas.',
      });
    }
  }

  dispose() {
    this.stopClock();
    this.gen++;
  }
}

export function gradeCounts(reviews: Record<number, MoveReview>): Partial<Record<Grade, number>> {
  const out: Partial<Record<Grade, number>> = {};
  for (const r of Object.values(reviews)) out[r.grade] = (out[r.grade] ?? 0) + 1;
  return out;
}
