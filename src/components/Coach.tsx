import { posName } from '../game/board';
import { GRADE_ICON, GRADE_LABEL, type Grade, type MoveReview } from '../game/coach';

export function GradeBadge({ grade }: { grade: Grade }) {
  return (
    <span className={`grade grade-${grade}`}>
      <span className="grade-icon" aria-hidden>
        {GRADE_ICON[grade]}
      </span>
      {GRADE_LABEL[grade]}
    </span>
  );
}

export function WinBar({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="winbar" title={label}>
      <div className="winbar-fill" style={{ width: `${v * 100}%` }} />
      <span className="winbar-text">{label ?? `${Math.round(v * 100)} %`}</span>
    </div>
  );
}

export function ReviewCard({ review, onShow }: { review: MoveReview; onShow?: () => void }) {
  return (
    <div className={`review-card grade-border-${review.grade}`}>
      <div className="review-head">
        <span className="review-move">
          {review.ply + 1}. tah {posName(review.move)}
        </span>
        <GradeBadge grade={review.grade} />
      </div>
      <p className="review-headline">{review.headline}</p>
      {review.details.length > 0 && (
        <ul className="review-details">
          {review.details.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
      {review.winAfter !== null && (
        <WinBar value={review.winAfter} label={`Tvoje šance po tahu: ${Math.round(review.winAfter * 100)} %`} />
      )}
      {onShow && (
        <button className="link" onClick={onShow}>
          Ukázat na desce
        </button>
      )}
    </div>
  );
}

/** Souhrn několika posledních tahů. */
export function PeriodicSummary({
  reviews,
  onClose,
  onShow,
}: {
  reviews: MoveReview[];
  onClose: () => void;
  onShow: (r: MoveReview) => void;
}) {
  const bad = reviews.filter((r) => r.grade === 'mistake' || r.grade === 'blunder' || r.grade === 'inaccuracy');
  const good = reviews.filter((r) => r.grade === 'best' || r.grade === 'excellent' || r.grade === 'good' || r.grade === 'forced');
  const worst = [...reviews]
    .filter((r) => r.winAfter !== null)
    .sort((a, b) => b.winBefore - (b.winAfter ?? 0) - (a.winBefore - (a.winAfter ?? 0)))[0];
  return (
    <div className="periodic" role="dialog" aria-label="Průběžný rozbor">
      <h3>Průběžný rozbor posledních {reviews.length} tahů</h3>
      <p>
        Dobré tahy: <strong>{good.length}</strong> · Nepřesnosti a chyby: <strong>{bad.length}</strong>
      </p>
      <div className="periodic-strip">
        {reviews.map((r) => (
          <button key={r.ply} className={`chip grade-${r.grade}`} onClick={() => onShow(r)} title={GRADE_LABEL[r.grade]}>
            {posName(r.move)} {GRADE_ICON[r.grade]}
          </button>
        ))}
      </div>
      {worst && worst.grade !== 'best' && worst.grade !== 'excellent' && worst.grade !== 'good' ? (
        <>
          <p className="periodic-focus">Nejvíc ti uteklo tady:</p>
          <ReviewCard review={worst} onShow={() => onShow(worst)} />
        </>
      ) : (
        <p className="periodic-focus">Výborně, v těchto tazích jsi neudělal žádnou vážnou chybu.</p>
      )}
      <button className="primary" onClick={onClose}>
        Hrát dál
      </button>
    </div>
  );
}
