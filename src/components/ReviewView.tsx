import { useState } from 'react';
import { posName, type Player, type Pos } from '../game/board';
import { GRADE_ICON, GRADE_LABEL, type MoveReview } from '../game/coach';
import { BoardView, type Marker } from './BoardView';
import { ReviewCard } from './Coach';

interface Props {
  moves: Pos[];
  reviews: Record<number, MoveReview>;
  userColor: Player;
  initialPly?: number;
  onClose: () => void;
}

/** Graf šance na výhru po každém vlastním tahu. */
function WinGraph({ list, current, onPick }: { list: MoveReview[]; current: number | null; onPick: (r: MoveReview) => void }) {
  const pts = list.filter((r) => r.winAfter !== null);
  if (pts.length < 2) return null;
  const W = 300;
  const H = 80;
  const x = (i: number) => 6 + (i * (W - 12)) / Math.max(1, pts.length - 1);
  const y = (v: number) => 6 + (1 - v) * (H - 12);
  const d = pts.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.winAfter as number).toFixed(1)}`).join(' ');
  return (
    <svg className="wingraph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Vývoj šance na výhru">
      <line x1={0} x2={W} y1={y(0.5)} y2={y(0.5)} className="mid" />
      <path d={d} className="line" />
      {pts.map((r, i) => (
        <circle
          key={r.ply}
          cx={x(i)}
          cy={y(r.winAfter as number)}
          r={r.ply === current ? 5 : 3.2}
          className={`pt grade-${r.grade}`}
          onClick={() => onPick(r)}
        />
      ))}
    </svg>
  );
}

export function ReviewView({ moves, reviews, userColor, initialPly, onClose }: Props) {
  const list = Object.values(reviews).sort((a, b) => a.ply - b.ply);
  const firstBad = list.find((r) => r.grade === 'blunder' || r.grade === 'mistake');
  const [ply, setPly] = useState<number>(initialPly ?? firstBad?.ply ?? list[0]?.ply ?? moves.length);
  const review = reviews[ply] ?? null;

  const markers: Marker[] = [];
  if (review) {
    const good = review.grade === 'best' || review.grade === 'excellent' || review.grade === 'forced';
    markers.push({ pos: review.move, kind: good ? 'best' : 'mistake', label: '' });
    if (review.best && !good) markers.push({ pos: review.best, kind: 'best', label: '★' });
    review.bestPv.slice(1, 5).forEach((p, i) => markers.push({ pos: p, kind: 'alt', label: String(i + 1) }));
  }

  const counts: Record<string, number> = {};
  list.forEach((r) => (counts[r.grade] = (counts[r.grade] ?? 0) + 1));
  const userMoves = list.map((r) => r.ply);
  const idx = userMoves.indexOf(ply);

  return (
    <div className="review-view">
      <div className="review-board">
        {/* ukazujeme pozici PŘED rozebíraným tahem + zahraný tah jako zvýrazněný kámen */}
        <BoardView moves={moves} upTo={review ? ply + 1 : ply} markers={markers} showNumbers />
        <div className="stepper">
          <button disabled={idx <= 0} onClick={() => setPly(userMoves[idx - 1])}>
            ◀ Předchozí
          </button>
          <span>
            Tah {idx + 1} / {userMoves.length}
          </span>
          <button disabled={idx < 0 || idx >= userMoves.length - 1} onClick={() => setPly(userMoves[idx + 1])}>
            Další ▶
          </button>
        </div>
      </div>
      <div className="review-side">
        <div className="review-title">
          <h2>Rozbor partie</h2>
          <button className="link" onClick={onClose}>
            Zavřít
          </button>
        </div>
        <p className="muted">
          Hrál jsi za {userColor === 1 ? 'křížek ✕' : 'kolečko ○'}. Zelený rámeček ★ = tah, který doporučuje engine, čísla
          = jeho očekávané pokračování.
        </p>
        <div className="grade-summary">
          {Object.entries(counts).map(([g, n]) => (
            <span key={g} className={`chip grade-${g}`}>
              {GRADE_ICON[g as keyof typeof GRADE_ICON]} {GRADE_LABEL[g as keyof typeof GRADE_LABEL]}: {n}
            </span>
          ))}
        </div>
        <WinGraph list={list} current={ply} onPick={(r) => setPly(r.ply)} />
        {review ? <ReviewCard review={review} /> : <p>Vyber tah ze seznamu.</p>}
        <div className="move-list">
          {list.map((r) => (
            <button key={r.ply} className={`chip grade-${r.grade}${r.ply === ply ? ' active' : ''}`} onClick={() => setPly(r.ply)}>
              {r.ply + 1}. {posName(r.move)} {GRADE_ICON[r.grade]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
