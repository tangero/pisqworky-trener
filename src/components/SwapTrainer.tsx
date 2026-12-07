import { useRef, useState } from 'react';
import { Board, playerName, posName, symbol, type Player, type Pos } from '../game/board';
import { openingVerdict } from '../game/coach';
import { matchOpening, pickTournamentOpening } from '../game/openings';
import { engine } from '../engine/rapfi';
import { BoardView, type Marker } from './BoardView';
import { WinBar } from './Coach';

type Drill = 'build' | 'choose';
type SwapChoice = Player | 'putTwo';

const SCORE_KEY = 'pisqworky-trener:swap-score';
function loadScore(): { ok: number; total: number } {
  try {
    return JSON.parse(localStorage.getItem(SCORE_KEY) ?? '') ?? { ok: 0, total: 0 };
  } catch {
    return { ok: 0, total: 0 };
  }
}

export function SwapTrainer() {
  const [drill, setDrill] = useState<Drill>('build');
  const [moves, setMoves] = useState<Pos[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{
    wrO: number;
    text: string;
    extra?: string;
    openingNote?: string;
    third?: Pos | null;
  } | null>(null);
  const [choice, setChoice] = useState<SwapChoice | null>(null);
  const [score, setScore] = useState(loadScore);
  const [error, setError] = useState<string | null>(null);
  const gen = useRef(0);

  function reset(d: Drill = drill) {
    gen.current++;
    setDrill(d);
    setMoves([]);
    setResult(null);
    setChoice(null);
    setBusy(null);
    setError(null);
    if (d === 'choose') newChooseTask();
  }

  function newChooseTask() {
    gen.current++;
    setBusy(null);
    setResult(null);
    setChoice(null);
    setError(null);
    const picked = pickTournamentOpening({ includeTraps: true });
    setMoves(picked.stones);
  }

  async function evaluateBuilt(ms: Pos[]) {
    const g = ++gen.current;
    setBusy('Engine posuzuje zahájení…');
    try {
      const an = await engine.analyze(ms, { timeMs: 1500, multipv: 1 });
      if (g !== gen.current) return;
      const wrO = an.candidates[0]?.winrate ?? 0.5;
      const v = openingVerdict(wrO);
      let third: Pos | null = null;
      if (v.balance < 0.9) {
        third = await engine.balanceThird(ms.slice(0, 2), 1500);
        if (g !== gen.current) return;
      }
      const matched = matchOpening(ms);
      setResult({
        wrO,
        text: v.text,
        third,
        openingNote: matched ? `Rozpoznané zahájení: ${matched.opening.name} — ${matched.opening.swapTip}` : undefined,
        extra:
          third && !(third.x === ms[2].x && third.y === ms[2].y)
            ? `Se stejnými prvními dvěma kameny by byl nejvyrovnanější třetí křížek na ${posName(third)} (zelený rámeček).`
            : undefined,
      });
      setBusy(null);
    } catch (e) {
      if (g !== gen.current) return;
      setError(String(e));
      setBusy(null);
    }
  }

  async function choose(c: SwapChoice) {
    const g = ++gen.current;
    setChoice(c);
    setBusy('Engine počítá…');
    try {
      const an = await engine.analyze(moves, { timeMs: 1500, multipv: 1 });
      if (g !== gen.current) return;
      const wrO = an.candidates[0]?.winrate ?? 0.5;
      const wrX = 1 - wrO;
      const diff = Math.abs(wrO - 0.5);
      const matched = matchOpening(moves);

      let ok = false;
      let text = '';
      if (c === 'putTwo') {
        ok = diff < 0.09;
        const fav = wrX > wrO ? 'křížek ✕' : 'kolečko ○';
        text = ok
          ? `Chytrá volba pro SWAP 2! Pozice je vyrovnaná (✕ ${Math.round(wrX * 100)} %, ○ ${Math.round(wrO * 100)} %) — přidáním 2 kamenů přeneseš těžké rozhodnutí na soupeře.`
          : `Tady se nevyplatí přidávat 2 kameny — jasně lepší je ${fav} (${Math.round(Math.max(wrX, wrO) * 100)} %). Ve SWAP 2 takovou výhodu rovnou ukradni!`;
      } else {
        const userWr = c === 2 ? wrO : wrX;
        const close = diff < 0.05;
        ok = userWr >= 0.5 || close;
        text = close
          ? `Pozice je skoro vyrovnaná (✕ ${Math.round(wrX * 100)} %, ○ ${Math.round(wrO * 100)} %) — obě volby (nebo přidat 2 kameny ve SWAP 2) jsou v pořádku.`
          : ok
            ? `Správně! ${playerName(c)} má ${Math.round(userWr * 100)} %.`
            : `Tentokrát ne — lepší je ${playerName(c === 1 ? 2 : 1)} (${Math.round((1 - userWr) * 100)} %).`;
      }

      const s = { ok: score.ok + (ok ? 1 : 0), total: score.total + 1 };
      setScore(s);
      try {
        localStorage.setItem(SCORE_KEY, JSON.stringify(s));
      } catch {
        /* ignorovat */
      }
      setResult({
        wrO,
        text,
        openingNote: matched ? `Zahájení: ${matched.opening.name} (${matched.opening.subtitle}) — ${matched.opening.swapTip}` : undefined,
        extra: an.candidates[0]
          ? `Engine by za kolečko pokračoval tahem ${posName(an.candidates[0].move)}${
              an.candidates[0].pv.length > 1 ? ` (${an.candidates[0].pv.slice(0, 4).map(posName).join(' → ')})` : ''
            }.`
          : undefined,
      });
      setBusy(null);
    } catch (e) {
      if (g !== gen.current) return;
      setError(String(e));
      setBusy(null);
    }
  }

  const b = new Board(moves);
  const building = drill === 'build' && moves.length < 3 && !busy;
  const markers: Marker[] = [];
  if (drill === 'build' && result?.third) markers.push({ pos: result.third, kind: 'best', label: '★' });

  return (
    <div className="game">
      <div className="game-board">
        <div className="tabs small">
          <button className={drill === 'build' ? 'active' : ''} onClick={() => reset('build')}>
            Postav zahájení
          </button>
          <button className={drill === 'choose' ? 'active' : ''} onClick={() => reset('choose')}>
            Vyber stranu (SWAP 1 &amp; 2)
          </button>
        </div>
        <div className="status-row">
          <span className="status" aria-live="polite">
            {busy ??
              (drill === 'build'
                ? moves.length < 3
                  ? `Polož ${moves.length + 1}. kámen: ${playerName(b.toMove)} ${symbol(b.toMove)}`
                  : 'Hotovo'
                : choice
                  ? 'Vyhodnoceno'
                  : 'Za koho bys hrál?')}
          </span>
        </div>
        <BoardView
          moves={moves}
          interactive={building}
          ghost={building ? b.toMove : null}
          markers={markers}
          showNumbers
          onCell={(p) => {
            const ms = [...moves, p];
            setMoves(ms);
            if (ms.length === 3) evaluateBuilt(ms);
          }}
        />
        <div className="controls">
          <button className={result ? 'primary' : ''} onClick={() => (drill === 'build' ? reset('build') : newChooseTask())}>
            Další úloha
          </button>
        </div>
      </div>
      <aside className="coach">
        {error && <div className="error">{error}</div>}
        {drill === 'build' ? (
          <div className="notes">
            <h3>Postav vyvážené zahájení (SWAP)</h3>
            <p>
              Při SWAPu klade zahajující hráč tři kameny a soupeř si vybere stranu. Cílem proto <strong>není</strong> dát
              výhodu jedné straně, ale postavit pozici, kde mají obě strany zhruba 50 %. Pak soupeř nemá jasnou volbu a
              ty hraješ za stranu, kterou dobře znáš.
            </p>
            <p className="muted">
              Zkušenost: tři kameny nahuštěné u sebe obvykle dávají ✕ přes 75 %; když dáš 3. křížek dál od sebe nebo
              přeskočíš pole, výhoda klesá k 50 %.
            </p>
          </div>
        ) : (
          <div className="notes">
            <h3>Vyber nejlepší reakci ve SWAPu</h3>
            <p>
              Soupeř položil tři kameny (mix turnajových pozic i typických pastí). Na tahu je kolečko ○. Kdo je na tom
              lépe — nebo bys ve SWAP 2 přidal 2 kameny?
            </p>
            {!choice && moves.length === 3 && !busy && (
              <div className="choose-buttons">
                <button className="primary" onClick={() => choose(1)}>
                  ✕ Křížek
                </button>
                <button className="primary" onClick={() => choose(2)}>
                  ○ Kolečko
                </button>
                <button onClick={() => choose('putTwo')}>Přidat 2 kameny (SWAP 2)</button>
              </div>
            )}
            <p className="muted">
              Úspěšnost: <strong>{score.ok} / {score.total}</strong>
              {score.total > 0 && ` (${Math.round((score.ok / score.total) * 100)} %)`}
            </p>
          </div>
        )}
        {result && (
          <div className="review-card">
            <p className="review-headline">{result.text}</p>
            <WinBar
              value={1 - result.wrO}
              label={`Křížek ${Math.round((1 - result.wrO) * 100)} % · Kolečko ${Math.round(result.wrO * 100)} %`}
            />
            {result.openingNote && <p className="muted">{result.openingNote}</p>}
            {result.extra && <p>{result.extra}</p>}
          </div>
        )}
      </aside>
    </div>
  );
}
