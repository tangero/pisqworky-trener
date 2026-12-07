import { useState } from 'react';
import { GRADE_ICON, GRADE_LABEL, type Grade } from '../game/coach';
import { loadGames, OPENING_LABEL, STRENGTH_LEVELS } from '../game/settings';
import { BoardView } from './BoardView';

const RESULT_LABEL = { win: 'Výhra', loss: 'Prohra', draw: 'Remíza', unfinished: 'Nedohráno' } as const;

export function HistoryView() {
  const [games] = useState(loadGames);
  const [open, setOpen] = useState<string | null>(null);
  if (!games.length)
    return (
      <article className="guide">
        <h2>Moje partie</h2>
        <p>Zatím tu nic není. Odehrané partie se ukládají do tohoto zařízení.</p>
      </article>
    );
  const wins = games.filter((g) => g.result === 'win').length;
  const bad = (g: (typeof games)[number]) => (g.grades.mistake ?? 0) + (g.grades.blunder ?? 0);
  return (
    <article className="guide">
      <h2>Moje partie</h2>
      <p>
        Odehráno {games.length}, vyhráno {wins}. Průměrně chyb na partii:{' '}
        {(games.reduce((s, g) => s + bad(g), 0) / games.length).toFixed(1)}.
      </p>
      <ul className="history">
        {games.map((g) => (
          <li key={g.id}>
            <button className="history-row" onClick={() => setOpen(open === g.id ? null : g.id)}>
              <span className={`res res-${g.result}`}>{RESULT_LABEL[g.result]}</span>
              <span>{new Date(g.date).toLocaleString('cs-CZ', { dateStyle: 'short', timeStyle: 'short' })}</span>
              <span className="muted">
                {OPENING_LABEL[g.settings.opening].split(' (')[0]} ·{' '}
                {STRENGTH_LEVELS.find((l) => l.value === g.settings.strength)?.label ?? `síla ${g.settings.strength}`} · {g.moves.length} tahů
              </span>
              <span className="grades">
                {Object.entries(g.grades).map(([k, n]) => (
                  <span key={k} className={`chip grade-${k}`} title={GRADE_LABEL[k as Grade]}>
                    {GRADE_ICON[k as Grade]} {n}
                  </span>
                ))}
              </span>
            </button>
            {open === g.id && (
              <div className="history-board">
                <BoardView moves={g.moves} showNumbers />
              </div>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
