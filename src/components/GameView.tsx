import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Board, playerName, posName, symbol, type Player, type Pos } from '../game/board';
import { MatchController } from '../game/match';
import {
  CATEGORY_LABEL,
  classifyUnknownOpening,
  matchOpening,
  type Opening,
} from '../game/openings';
import { analyzeBoardThreats } from '../game/patterns';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  OPENING_LABEL,
  saveSettings,
  STRENGTH_LEVELS,
  type GameSettings,
  type ThreatRadarMode,
} from '../game/settings';
import { BoardView, type Marker } from './BoardView';
import { PeriodicSummary, ReviewCard } from './Coach';
import { ReviewView } from './ReviewView';
import { IconBulb, IconFlag, IconPlus, IconTrophy, IconUndo } from './Icons';

export type GameLaunchRequest =
  | { id: number; kind: 'opening'; opening: Opening; role: 'x' | 'o' | 'swap2' }
  | { id: number; kind: 'resume'; moves: Pos[]; userColor: Player };

function fmtClock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function EvalBar({ xWinrate }: { xWinrate: number }) {
  const pctX = Math.max(4, Math.min(96, Math.round(xWinrate * 100)));
  const pctO = 100 - pctX;
  return (
    <div className="evalbar" title={`Odhad šance: křížek ${pctX} %, kolečko ${pctO} %`}>
      <div className="evalbar-x" style={{ width: `${pctX}%` }} />
      <div className="evalbar-mid" aria-hidden />
      <div className="evalbar-labels">
        <span>✕ {pctX} %</span>
        <span>○ {pctO} %</span>
      </div>
    </div>
  );
}

interface Preset {
  title: string;
  desc: string;
  badge: string;
  patch: Partial<GameSettings>;
}

const PRESETS: Preset[] = [
  {
    title: 'Rychlý trénink',
    desc: 'Spolužák · SWAP 1 · živý trenér + radar hrozeb',
    badge: 'Doporučeno',
    patch: {
      opening: 'swap1',
      opener: 'engine',
      strength: 25,
      liveCoach: true,
      reviewEvery: 5,
      clockMin: 0,
      showEvalBar: true,
      threatRadar: 'threats',
      tournamentMode: false,
    },
  },
  {
    title: 'Trénink na kraj',
    desc: 'Turnajový hráč · SWAP 2 · radar + rozbor',
    badge: 'SWAP 2',
    patch: {
      opening: 'swap2',
      opener: 'user',
      strength: 50,
      liveCoach: true,
      reviewEvery: 5,
      clockMin: 0,
      showEvalBar: true,
      threatRadar: 'threats',
      tournamentMode: false,
    },
  },
  {
    title: 'Turnajová simulace',
    desc: 'Turnajový hráč · SWAP 2 · 8 min · bez rad a radaru',
    badge: 'Naostro',
    patch: {
      opening: 'swap2',
      opener: 'engine',
      strength: 50,
      liveCoach: false,
      reviewEvery: 0,
      clockMin: 8,
      showEvalBar: false,
      threatRadar: 'off',
      tournamentMode: true,
    },
  },
];

function Setup({ initial, onStart }: { initial: GameSettings; onStart: (s: GameSettings) => void }) {
  const [s, setS] = useState(initial);
  const upd = (p: Partial<GameSettings>) => setS({ ...s, ...p });

  function startPreset(preset: Preset) {
    const merged: GameSettings = { ...DEFAULT_SETTINGS, ...s, ...preset.patch };
    saveSettings(merged);
    onStart(merged);
  }

  return (
    <div className="setup-wrap">
      <section className="presets-section">
        <h2>Rychlý start</h2>
        <div className="presets-grid">
          {PRESETS.map((pr) => (
            <button key={pr.title} type="button" className="preset-card" onClick={() => startPreset(pr)}>
              <div className="preset-top">
                <strong>{pr.title}</strong>
                <span className="preset-badge">{pr.badge}</span>
              </div>
              <span className="muted">{pr.desc}</span>
            </button>
          ))}
        </div>
      </section>

      <form
        className="setup"
        onSubmit={(e) => {
          e.preventDefault();
          saveSettings(s);
          onStart(s);
        }}
      >
        <h2>Vlastní nastavení partie</h2>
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
          <legend>Trenér a vizualizace</legend>
          <label className="check">
            <input
              type="checkbox"
              checked={s.tournamentMode}
              onChange={(e) => upd({ tournamentMode: e.target.checked })}
            />
            <span>
              <strong>Turnajový režim</strong> <span className="muted">(skryje rady, radar i eval bar; rozbor až po partii)</span>
            </span>
          </label>
          {!s.tournamentMode && (
            <>
              <label className="check">
                <input type="checkbox" checked={s.liveCoach} onChange={(e) => upd({ liveCoach: e.target.checked })} />
                Hodnotit každý můj tah hned
              </label>
              <label className="check">
                <input type="checkbox" checked={s.showEvalBar} onChange={(e) => upd({ showEvalBar: e.target.checked })} />
                Zobrazit živý ukazatel šance (eval bar)
              </label>
              <label className="inline">
                Taktický radar
                <select
                  value={s.threatRadar}
                  onChange={(e) => upd({ threatRadar: e.target.value as ThreatRadarMode })}
                >
                  <option value="off">vypnuto</option>
                  <option value="threats">aktivní hrozby (čtyřky a otevřené trojky)</option>
                  <option value="all">hrozby + křižovatky vidliček</option>
                </select>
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
            </>
          )}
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
    </div>
  );
}

/** Karta rozpoznaného zahájení a plánu má smysl jen v úvodu partie; pak už jen zabírá místo. */
const OPENING_CARD_PLIES = 12;
/** Poznámky k zahájení („Začínáš křížkem…“, hodnocení SWAPu, dohrávka) zmizí pár tahů poté, co se objevily. */
const OPENING_NOTES_PLIES = 4;

export function GameView({
  launchRequest,
  active = true,
}: {
  launchRequest?: GameLaunchRequest | null;
  active?: boolean;
}) {
  const controller = useMemo(() => new MatchController(loadSettings()), []);
  const st = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [showSetup, setShowSetup] = useState(true);
  const [reviewPly, setReviewPly] = useState<number | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [showNumbers, setShowNumbers] = useState(false);
  const lastLaunchId = useRef<number>(0);

  useEffect(() => () => controller.dispose(), [controller]);

  useEffect(() => {
    if (!launchRequest || launchRequest.id === lastLaunchId.current) return;
    lastLaunchId.current = launchRequest.id;
    const settings = loadSettings();
    setShowSetup(false);
    setShowReview(false);
    setReviewPly(null);
    if (launchRequest.kind === 'opening') {
      controller.startFromOpening(
        { ...settings, tournamentMode: false },
        launchRequest.opening.stones,
        launchRequest.role,
        launchRequest.opening.name,
      );
    } else {
      controller.resumeFromPosition(settings, launchRequest.moves, launchRequest.userColor);
    }
  }, [launchRequest, controller]);

  const board = useMemo(() => new Board(st.moves), [st.moves]);
  const toMove = board.toMove;

  const radarMode: ThreatRadarMode = st.settings.tournamentMode ? 'off' : st.settings.threatRadar;
  const threats = useMemo(() => {
    if (radarMode === 'off' || st.moves.length < 3) return null;
    return analyzeBoardThreats(board);
  }, [board, radarMode, st.moves.length]);

  const openingInfo = useMemo(() => {
    if (st.moves.length < 3) return null;
    const matched = matchOpening(st.moves);
    if (matched) return { kind: 'known' as const, ...matched };
    const unknown = classifyUnknownOpening(st.moves);
    return unknown ? { kind: 'unknown' as const, ...unknown } : null;
  }, [st.moves]);

  // Tah, ve kterém se poznámky naposledy změnily (nová partie, hodnocení SWAPu, dohrávka pozice).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const notesSincePly = useMemo(() => st.moves.length, [st.notes]);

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
        active={active}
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
  if (
    st.lastReview &&
    st.lastReview.best &&
    st.lastReview.grade !== 'best' &&
    st.lastReview.grade !== 'excellent' &&
    st.lastReview.grade !== 'forced' &&
    st.lastReview.grade !== 'good'
  ) {
    markers.push({ pos: st.lastReview.best, kind: 'best', label: '★' });
  }

  let status: string;
  if (st.result) status = st.result.reason;
  else if (st.busy) status = st.busy;
  else if (placing) {
    const next: Player = board.toMove;
    status = `Polož ${st.moves.length + 1}. kámen ze ${st.placeTarget}: ${playerName(next)} ${symbol(next)}`;
  } else if (st.phase === 'choose-side') status = 'Vyber si stranu';
  else if (st.phase === 'user-turn') status = `Jsi na tahu (${symbol(st.userColor ?? 1)})`;
  else status = 'Počítač je na tahu';

  const openReviewAt = (ply: number) => {
    setReviewPly(ply);
    setShowReview(true);
  };

  const showEval = !st.settings.tournamentMode && st.settings.showEvalBar && st.liveXWinrate !== null && st.phase !== 'choose-side';

  return (
    <div className="game">
      <div className="game-board">
        <div className="status-row">
          <span className={`status${st.result ? ' over' : ''}`} aria-live="polite">
            {status}
          </span>
          <div className="status-right">
            {st.settings.tournamentMode && <span className="tourney-pill">
                <IconTrophy /> Turnajový režim
              </span>}
            {st.clocks && (
              <span className="clocks">
                <span className={toMove === 1 && !st.result ? 'running' : ''}>✕ {fmtClock(st.clocks[1])}</span>
                <span className={toMove === 2 && !st.result ? 'running' : ''}>○ {fmtClock(st.clocks[2])}</span>
              </span>
            )}
          </div>
        </div>

        {showEval && <EvalBar xWinrate={st.liveXWinrate!} />}

        <BoardView
          moves={st.moves}
          interactive={interactive}
          confirm={st.settings.confirmMoves}
          ghost={interactive ? toMove : null}
          onCell={(p) => controller.clickCell(p)}
          markers={markers}
          winLine={st.result?.line ?? null}
          threats={threats}
          threatMode={radarMode}
          showNumbers={showNumbers}
        />

        <div className="controls">
          {st.phase === 'user-turn' && !st.settings.tournamentMode && (
            <button onClick={() => controller.requestHint()} disabled={!!st.busy}>
              <IconBulb />
              <span>Rada</span>
            </button>
          )}
          {(st.phase === 'user-turn' || st.phase === 'over') && st.moves.length > st.openingLength && (
            <button onClick={() => controller.undo()} disabled={!!st.busy && !st.error}>
              <IconUndo />
              <span>Vrátit</span>
            </button>
          )}
          {!st.result && st.userColor && (
            <button onClick={() => controller.resign()} disabled={!!st.busy}>
              <IconFlag />
              <span>Vzdát</span>
            </button>
          )}
          <button
            onClick={() => {
              controller.dispose();
              setShowSetup(true);
            }}
          >
            <IconPlus />
            <span>Nová</span>
          </button>
        </div>

        <div className="visual-strip">
          {!st.settings.tournamentMode && (
            <>
              <div className="radar-toggle" role="group" aria-label="Taktický radar">
                <span className="muted">Radar:</span>
                {(['off', 'threats', 'all'] as const).map((m) => (
                  <button
                    key={m}
                    className={st.settings.threatRadar === m ? 'active' : ''}
                    onClick={() => controller.updateVisuals({ threatRadar: m })}
                  >
                    {m === 'off' ? 'Vyp' : m === 'threats' ? 'Hrozby' : '+ Vidličky'}
                  </button>
                ))}
              </div>
              <button
                className={`mini-toggle${st.settings.showEvalBar ? ' active' : ''}`}
                onClick={() => controller.updateVisuals({ showEvalBar: !st.settings.showEvalBar })}
              >
                Eval bar
              </button>
            </>
          )}
          <button className={`mini-toggle${showNumbers ? ' active' : ''}`} onClick={() => setShowNumbers((v) => !v)}>
            Čísla tahů
          </button>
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
            <h3>{st.result.winner === st.userColor ? 'Výhra' : st.result.winner === 0 ? 'Remíza' : 'Prohra'}</h3>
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

        {/* Rozpoznané zahájení a plán hry */}
        {openingInfo && !st.settings.tournamentMode && st.phase !== 'choose-side' && st.moves.length <= OPENING_CARD_PLIES && (
          <div className="opening-card">
            {openingInfo.kind === 'known' ? (
              <>
                <div className="opening-card-head">
                  <strong>{openingInfo.opening.name}</strong>
                  <span className={`cat-badge cat-${openingInfo.opening.category}`}>
                    {CATEGORY_LABEL[openingInfo.opening.category]}
                  </span>
                </div>
                <p className="muted" style={{ margin: '4px 0 6px' }}>
                  {st.userColor === 1
                    ? `Plán za ✕: ${openingInfo.mappedPlanX}`
                    : st.userColor === 2
                      ? `Plán za ○: ${openingInfo.mappedPlanO}`
                      : openingInfo.opening.summary}
                </p>
                {st.moves.length <= 5 && openingInfo.mappedMainLine.length > 0 && (
                  <p className="opening-book-line">
                    Hlavní varianta: <span>{openingInfo.mappedMainLine.slice(0, 4).map(posName).join(' → ')}</span>
                  </p>
                )}
              </>
            ) : (
              <>
                <strong>{openingInfo.title}</strong>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {openingInfo.advice}
                </p>
              </>
            )}
          </div>
        )}

        {st.notes.length > 0 && st.moves.length <= notesSincePly + OPENING_NOTES_PLIES && (
          <div className="notes">
            <h3>Zahájení</h3>
            {st.notes.map((n, i) => (
              <p key={i}>{n}</p>
            ))}
          </div>
        )}

        {!st.result && Object.keys(st.reviews).length > 0 && !st.settings.tournamentMode && (
          <button className="link" onClick={() => setShowReview(true)}>
            Zobrazit rozbor dosavadních tahů
          </button>
        )}
      </aside>
    </div>
  );
}
