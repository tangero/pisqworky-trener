import { useState } from 'react';
import { posName, type Player, type Pos } from '../game/board';
import { GRADE_ICON, GRADE_LABEL, type Grade } from '../game/coach';
import { matchOpening } from '../game/openings';
import { loadGames, OPENING_LABEL, STRENGTH_LEVELS, type SavedGame } from '../game/settings';
import { BoardView } from './BoardView';

const RESULT_LABEL = { win: 'Výhra', loss: 'Prohra', draw: 'Remíza', unfinished: 'Nedohráno' } as const;

function SavedGameReplay({
  game,
  onResume,
}: {
  game: SavedGame;
  onResume?: (moves: Pos[], userColor: Player) => void;
}) {
  const [step, setStep] = useState(game.moves.length);
  const total = game.moves.length;

  return (
    <div className="history-replay">
      <div className="history-board">
        <BoardView moves={game.moves} upTo={step} showNumbers />
      </div>
      <div className="history-controls">
        <div className="stepper">
          <button disabled={step <= 0} onClick={() => setStep(0)} aria-label="Přejít na začátek partie">
            |◀
          </button>
          <button disabled={step <= 0} onClick={() => setStep(step - 1)} aria-label="Předchozí tah">
            ◀
          </button>
          <span>
            Tah {step} / {total}
            {step > 0 && ` (${posName(game.moves[step - 1])})`}
          </span>
          <button disabled={step >= total} onClick={() => setStep(step + 1)} aria-label="Další tah">
            ▶
          </button>
          <button disabled={step >= total} onClick={() => setStep(total)} aria-label="Přejít na konec partie">
            ▶|
          </button>
        </div>
        {total > 1 && (
          <input
            type="range"
            className="replay-slider"
            min={0}
            max={total}
            value={step}
            onChange={(e) => setStep(Number(e.target.value))}
            aria-label="Pozice v partii"
          />
        )}
        {onResume && step >= 3 && step < total && (
          <button className="primary" onClick={() => onResume(game.moves.slice(0, step), game.userColor)}>
            Dohrát od {step}. tahu proti počítači
          </button>
        )}
      </div>
    </div>
  );
}

export function HistoryView({ onResume }: { onResume?: (moves: Pos[], userColor: Player) => void }) {
  const [games] = useState(loadGames);
  const [open, setOpen] = useState<string | null>(null);
  if (!games.length)
    return (
      <article className="guide">
        <h2>Moje partie</h2>
        <p>Zatím tu nic není. Odehrané partie se ukládají přímo do tohoto zařízení.</p>
      </article>
    );

  const wins = games.filter((g) => g.result === 'win').length;
  const bad = (g: SavedGame) => (g.grades.mistake ?? 0) + (g.grades.blunder ?? 0);
  const avgBad = games.reduce((s, g) => s + bad(g), 0) / games.length;
  const recent = games.slice(0, 5);
  const recentBad = recent.reduce((s, g) => s + bad(g), 0) / recent.length;

  return (
    <article className="guide">
      <h2>Moje partie</h2>
      <div className="stats-row">
        <div className="stat-box">
          <strong>{games.length}</strong>
          <span className="muted">Odehráno</span>
        </div>
        <div className="stat-box">
          <strong>
            {wins} ({Math.round((wins / games.length) * 100)} %)
          </strong>
          <span className="muted">Výher</span>
        </div>
        <div className="stat-box">
          <strong>{avgBad.toFixed(1)}</strong>
          <span className="muted">Chyb / partii</span>
        </div>
        {games.length >= 4 && (
          <div className="stat-box">
            <strong>{recentBad.toFixed(1)}</strong>
            <span className="muted">Posledních {recent.length} partií</span>
          </div>
        )}
      </div>

      <ul className="history" role="list">
        {games.map((g) => {
          const opName = g.moves.length >= 3 ? matchOpening(g.moves)?.opening.name : null;
          return (
            <li key={g.id}>
              <button className="history-row" onClick={() => setOpen(open === g.id ? null : g.id)}>
                <span className={`res res-${g.result}`}>{RESULT_LABEL[g.result]}</span>
                <span>{new Date(g.date).toLocaleString('cs-CZ', { dateStyle: 'short', timeStyle: 'short' })}</span>
                <span className="muted">
                  {OPENING_LABEL[g.settings.opening].split(' (')[0]}
                  {opName ? ` (${opName})` : ''} ·{' '}
                  {STRENGTH_LEVELS.find((l) => l.value === g.settings.strength)?.label ?? `síla ${g.settings.strength}`} ·{' '}
                  {g.moves.length} tahů
                </span>
                <span className="grades">
                  {Object.entries(g.grades).map(([k, n]) => (
                    <span key={k} className={`chip grade-${k}`} title={GRADE_LABEL[k as Grade]}>
                      {GRADE_ICON[k as Grade]} {n}
                    </span>
                  ))}
                </span>
              </button>
              {open === g.id && <SavedGameReplay game={g} onResume={onResume} />}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
