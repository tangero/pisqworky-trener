import { useRef, useState } from 'react';
import { Board, playerName, posName, symbol, type Player, type Pos } from '../game/board';
import { openingVerdict } from '../game/coach';
import { fallbackOpening } from '../game/match';
import { engine } from '../engine/rapfi';
import { BoardView, type Marker } from './BoardView';
import { WinBar } from './Coach';

type Drill = 'build' | 'choose';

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
  const [result, setResult] = useState<{ wrO: number; text: string; extra?: string; third?: Pos | null } | null>(null);
  const [choice, setChoice] = useState<Player | null>(null);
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

  async function newChooseTask() {
    const g = ++gen.current;
    setBusy('Připravuji zahájení…');
    setMoves([]);
    setResult(null);
    setChoice(null);
    try {
      let three: Pos[] | null = null;
      if (Math.random() < 0.5) three = await engine.openingThree();
      if (g !== gen.current) return;
      setMoves(three ?? fallbackOpening());
      setBusy(null);
    } catch (e) {
      setError(String(e));
      setBusy(null);
    }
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
      setResult({
        wrO,
        text: v.text,
        third,
        extra:
          third && !(third.x === ms[2].x && third.y === ms[2].y)
            ? `Se stejnými prvními dvěma kameny by byl nejvyrovnanější třetí křížek na ${posName(third)} (zelený rámeček).`
            : undefined,
      });
      setBusy(null);
    } catch (e) {
      setError(String(e));
      setBusy(null);
    }
  }

  async function choose(c: Player) {
    const g = ++gen.current;
    setChoice(c);
    setBusy('Engine počítá…');
    try {
      const an = await engine.analyze(moves, { timeMs: 1500, multipv: 1 });
      if (g !== gen.current) return;
      const wrO = an.candidates[0]?.winrate ?? 0.5;
      const userWr = c === 2 ? wrO : 1 - wrO;
      const close = Math.abs(wrO - 0.5) < 0.05;
      const ok = userWr >= 0.5 || close;
      const s = { ok: score.ok + (ok ? 1 : 0), total: score.total + 1 };
      setScore(s);
      localStorage.setItem(SCORE_KEY, JSON.stringify(s));
      setResult({
        wrO,
        text: close
          ? `Pozice je skoro vyrovnaná (křížek ${Math.round((1 - wrO) * 100)} %, kolečko ${Math.round(wrO * 100)} %) – obě volby jsou v pořádku.`
          : ok
            ? `Správně! ${playerName(c)} má ${Math.round(userWr * 100)} %.`
            : `Tentokrát ne – lepší je ${playerName(c === 1 ? 2 : 1)} (${Math.round((1 - userWr) * 100)} %).`,
        extra: an.candidates[0]
          ? `Engine by za kolečko pokračoval tahem ${posName(an.candidates[0].move)}${
              an.candidates[0].pv.length > 1 ? ` (${an.candidates[0].pv.slice(0, 4).map(posName).join(' → ')})` : ''
            }.`
          : undefined,
      });
      setBusy(null);
    } catch (e) {
      setError(String(e));
      setBusy(null);
    }
  }

  const b = new Board(moves);
  const building = drill === 'build' && moves.length < 3 && !busy;
  const markers: Marker[] = [];
  if (drill === 'build' && result?.third) markers.push({ pos: result.third, kind: 'best', label: '' });

  return (
    <div className="game">
      <div className="game-board">
        <div className="tabs small">
          <button className={drill === 'build' ? 'active' : ''} onClick={() => reset('build')}>
            Postav vyvážené zahájení
          </button>
          <button className={drill === 'choose' ? 'active' : ''} onClick={() => reset('choose')}>
            Vyber lepší stranu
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
          onCell={(p) => {
            const ms = [...moves, p];
            setMoves(ms);
            if (ms.length === 3) evaluateBuilt(ms);
          }}
        />
        <div className="controls">
          <button onClick={() => (drill === 'build' ? reset('build') : newChooseTask())}>Další úloha</button>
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
            <p className="muted">Zkušenost: tři kameny nahuštěné u sebe obvykle zvýhodňují křížek; když dáš křížky dál od sebe nebo kolečko mezi ně, výhoda klesá. Zkoušej a sleduj, jak se procenta mění.</p>
          </div>
        ) : (
          <div className="notes">
            <h3>Vyber lepší stranu</h3>
            <p>Soupeř položil tři kameny. Po zahájení je na tahu kolečko. Kdo je na tom lépe?</p>
            {!choice && moves.length === 3 && !busy && (
              <div className="choose-buttons">
                <button className="primary" onClick={() => choose(1)}>
                  ✕ Křížek
                </button>
                <button className="primary" onClick={() => choose(2)}>
                  ○ Kolečko
                </button>
              </div>
            )}
            <p className="muted">
              Úspěšnost: {score.ok} / {score.total}
            </p>
          </div>
        )}
        {result && (
          <div className="review-card">
            <p className="review-headline">{result.text}</p>
            <WinBar value={1 - result.wrO} label={`Křížek ${Math.round((1 - result.wrO) * 100)} % · Kolečko ${Math.round(result.wrO * 100)} %`} />
            {result.extra && <p>{result.extra}</p>}
          </div>
        )}
      </aside>
    </div>
  );
}
