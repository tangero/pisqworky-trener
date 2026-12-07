import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Board, playerName, symbol, type Player } from '../game/board';
import { MatchController } from '../game/match';
import { loadSettings, OPENING_LABEL, saveSettings, STRENGTH_LEVELS, type GameSettings } from '../game/settings';
import { BoardView, type Marker } from './BoardView';
import { PeriodicSummary, ReviewCard } from './Coach';
import { ReviewView } from './ReviewView';

function fmtClock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function Setup({ initial, onStart }: { initial: GameSettings; onStart: (s: GameSettings) => void }) {
  const [s, setS] = useState(initial);
  const upd = (p: Partial<GameSettings>) => setS({ ...s, ...p });
  return (
    <form
      className="setup"
      onSubmit={(e) => {
        e.preventDefault();
        saveSettings(s);
        onStart(s);
      }}
    >
      <h2>Nová partie</h2>
      <fieldset>
        <legend>Zahájení</legend>
        {(['swap1', 'swap2', 'free'] as const).map((o) => (
          <label key={o} className="radio">
            <input type="radio" name="opening" checked={s.opening === o} onChange={() => upd({ opening: o })} />
            {OPENING_LABEL[o]}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Kdo zahajuje</legend>
        <label className="radio">
          <input type="radio" name="opener" checked={s.opener === 'user'} onChange={() => upd({ opener: 'user' })} />
          {s.opening === 'free' ? 'Já (hraji křížkem)' : 'Já (kladu 3 kameny)'}
        </label>
        <label className="radio">
          <input type="radio" name="opener" checked={s.opener === 'engine'} onChange={() => upd({ opener: 'engine' })} />
          {s.opening === 'free' ? 'Počítač' : 'Počítač (já volím stranu)'}
        </label>
      </fieldset>
      <fieldset>
        <legend>Soupeř</legend>
        <select value={s.strength} onChange={(e) => upd({ strength: Number(e.target.value) })}>
          {STRENGTH_LEVELS.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label} – {l.note}
            </option>
          ))}
        </select>
      </fieldset>
      <fieldset>
        <legend>Trenér</legend>
        <label className="check">
          <input type="checkbox" checked={s.liveCoach} onChange={(e) => upd({ liveCoach: e.target.checked })} />
          Hodnotit každý můj tah hned
        </label>
        <label className="inline">
          Průběžný rozbor po
          <select value={s.reviewEvery} onChange={(e) => upd({ reviewEvery: Number(e.target.value) })}>
            <option value={0}>vypnuto</option>
            <option value={3}>3 tazích</option>
            <option value={5}>5 tazích</option>
            <option value={10}>10 tazích</option>
          </select>
        </label>
        <label className="inline">
          Hloubka rozboru
          <select value={s.thinkMs} onChange={(e) => upd({ thinkMs: Number(e.target.value) })}>
            <option value={500}>rychlá (0,5 s)</option>
            <option value={1000}>běžná (1 s)</option>
            <option value={2000}>důkladná (2 s)</option>
          </select>
        </label>
      </fieldset>
      <fieldset>
        <legend>Hodiny a ovládání</legend>
        <label className="inline">
          Čas na hráče
          <select value={s.clockMin} onChange={(e) => upd({ clockMin: Number(e.target.value) })}>
            <option value={0}>bez hodin</option>
            <option value={5}>5 minut (oblastní turnaj 10 min/duel)</option>
            <option value={8}>8 minut (grandfinále 8+8)</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={s.confirmMoves} onChange={(e) => upd({ confirmMoves: e.target.checked })} />
          Potvrzovat tah druhým ťuknutím (doporučeno na mobilu)
        </label>
      </fieldset>
      <button type="submit" className="primary big">
        Začít hrát
      </button>
    </form>
  );
}

export function GameView() {
  const controller = useMemo(() => new MatchController(loadSettings()), []);
  const st = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [showSetup, setShowSetup] = useState(true);
  const [reviewPly, setReviewPly] = useState<number | null>(null);
  const [showReview, setShowReview] = useState(false);

  useEffect(() => () => controller.dispose(), [controller]);

  const board = new Board(st.moves);
  const toMove = board.toMove;

  if (showSetup) {
    return (
      <Setup
        initial={st.settings}
        onStart={(s) => {
          setShowSetup(false);
          setShowReview(false);
          controller.newGame(s);
        }}
      />
    );
  }

  if (showReview && st.userColor) {
    return (
      <ReviewView
        moves={st.moves}
        reviews={st.reviews}
        userColor={st.userColor}
        initialPly={reviewPly ?? undefined}
        onClose={() => {
          setShowReview(false);
          setReviewPly(null);
        }}
      />
    );
  }

  const placing = st.phase === 'place-opening';
  const interactive = !st.busy && (placing || (st.phase === 'user-turn' && toMove === st.userColor));
  const markers: Marker[] = [];
  if (st.hint?.pos) markers.push({ pos: st.hint.pos, kind: 'hint', label: '?' });
  if (st.lastReview && st.lastReview.best && st.lastReview.grade !== 'best' && st.lastReview.grade !== 'excellent' && st.lastReview.grade !== 'forced' && st.lastReview.grade !== 'good')
    markers.push({ pos: st.lastReview.best, kind: 'best', label: '★' });

  let status: string;
  if (st.result) status = st.result.reason;
  else if (st.busy) status = st.busy;
  else if (placing) {
    const next: Player = board.toMove;
    status = `Polož ${st.placeTarget - st.moves.length}. kámen zahájení: ${playerName(next)} ${symbol(next)}`;
  } else if (st.phase === 'choose-side') status = 'Vyber si stranu';
  else if (st.phase === 'user-turn') status = `Jsi na tahu (${symbol(st.userColor ?? 1)})`;
  else status = 'Počítač je na tahu';

  const openReviewAt = (ply: number) => {
    setReviewPly(ply);
    setShowReview(true);
  };

  return (
    <div className="game">
      <div className="game-board">
        <div className="status-row">
          <span className={`status${st.result ? ' over' : ''}`} aria-live="polite">
            {status}
          </span>
          {st.clocks && (
            <span className="clocks">
              <span className={toMove === 1 && !st.result ? 'running' : ''}>✕ {fmtClock(st.clocks[1])}</span>
              <span className={toMove === 2 && !st.result ? 'running' : ''}>○ {fmtClock(st.clocks[2])}</span>
            </span>
          )}
        </div>
        <BoardView
          moves={st.moves}
          interactive={interactive}
          confirm={st.settings.confirmMoves}
          ghost={interactive ? toMove : null}
          onCell={(p) => controller.clickCell(p)}
          markers={markers}
          winLine={st.result?.line ?? null}
        />
        <div className="controls">
          {st.phase === 'user-turn' && (
            <button onClick={() => controller.requestHint()} disabled={!!st.busy}>
              💡 Rada
            </button>
          )}
          {(st.phase === 'user-turn' || st.phase === 'over') && st.moves.length > st.openingLength && (
            <button onClick={() => controller.undo()} disabled={!!st.busy && !st.error}>
              ↶ Vrátit tah
            </button>
          )}
          {!st.result && st.userColor && (
            <button onClick={() => controller.resign()} disabled={!!st.busy}>
              🏳 Vzdát
            </button>
          )}
          <button onClick={() => setShowSetup(true)}>Nová partie</button>
        </div>
      </div>

      <aside className="coach">
        {st.error && (
          <div className="error">
            <p>Něco se pokazilo: {st.error}</p>
            <button onClick={() => controller.dismissError()}>Zavřít</button>
          </div>
        )}

        {st.phase === 'choose-side' && !st.busy && (
          <div className="choose">
            <h3>Za koho budeš hrát?</h3>
            <p className="muted">Na tahu bude kolečko ○.</p>
            <div className="choose-buttons">
              <button className="primary" onClick={() => controller.chooseSide(1)}>
                ✕ Křížek
              </button>
              <button className="primary" onClick={() => controller.chooseSide(2)}>
                ○ Kolečko
              </button>
              {st.canPutTwo && <button onClick={() => controller.chooseSide('putTwo')}>Přidat 2 kameny</button>}
            </div>
          </div>
        )}

        {st.periodic && (
          <PeriodicSummary reviews={st.periodic} onClose={() => controller.dismissPeriodic()} onShow={(r) => openReviewAt(r.ply)} />
        )}

        {st.result && (
          <div className={`result ${st.result.winner === st.userColor ? 'won' : st.result.winner === 0 ? 'draw' : 'lost'}`}>
            <h3>{st.result.winner === st.userColor ? 'Výhra! 🎉' : st.result.winner === 0 ? 'Remíza' : 'Prohra'}</h3>
            <p>{st.result.reason}</p>
            {Object.keys(st.reviews).length > 0 && (
              <button className="primary" onClick={() => setShowReview(true)}>
                Rozebrat partii
              </button>
            )}
          </div>
        )}

        {st.hint && (
          <div className="hint">
            <strong>Rada:</strong> {st.hint.text}
          </div>
        )}

        {st.lastReview && !st.periodic && <ReviewCard review={st.lastReview} onShow={() => openReviewAt(st.lastReview!.ply)} />}

        {st.notes.length > 0 && (
          <div className="notes">
            <h3>Zahájení</h3>
            {st.notes.map((n, i) => (
              <p key={i}>{n}</p>
            ))}
          </div>
        )}

        {!st.result && Object.keys(st.reviews).length > 0 && (
          <button className="link" onClick={() => setShowReview(true)}>
            Zobrazit rozbor dosavadních tahů
          </button>
        )}
      </aside>
    </div>
  );
}
