import { useState } from 'react';
import { posName, samePos, type Player, type Pos } from '../game/board';
import { BoardView, type BoardCrop, type Marker } from './BoardView';

interface Puzzle {
  id: string;
  title: string;
  tag: string;
  prompt: string;
  player: Player;
  xs: [number, number][];
  os: [number, number][];
  solutions: Pos[];
  crop: BoardCrop;
  hint: string;
  success: string;
  trapPos?: Pos;
  wrongNote?: string;
}

const PUZZLES: Puzzle[] = [
  {
    id: 'win-five',
    title: '1. Nejdřív hledej pětku',
    tag: 'Základ',
    prompt: 'Jsi na tahu za ✕. Soupeř má otevřenou trojku, ale ty můžeš okamžitě vyhrát. Kam zahraješ?',
    player: 1,
    xs: [
      [5, 6],
      [6, 7],
      [8, 9],
      [9, 10],
    ],
    os: [
      [6, 5],
      [7, 5],
      [8, 5],
      [5, 8],
    ],
    solutions: [{ x: 7, y: 8 }],
    crop: { minX: 3, maxX: 11, minY: 3, maxY: 11 },
    hint: 'Podívej se na diagonálu z F9 do J5 — chybí tam jeden křížek uprostřed.',
    success: 'Správně! H7 doplní pětku s mezerou. Vždy nejdřív kontroluj vlastní pětku, až pak se braň.',
  },
  {
    id: 'block-gapped-four',
    title: '2. Skrytá čtyřka s mezerou',
    tag: 'Obrana',
    prompt: 'Jsi na tahu za ✕. Soupeř hrozí okamžitou pětkou — najdi jediné pole, které zachrání partii.',
    player: 1,
    xs: [
      [6, 6],
      [7, 6],
      [6, 8],
      [8, 8],
    ],
    os: [
      [5, 7],
      [6, 7],
      [8, 7],
      [9, 7],
    ],
    solutions: [{ x: 7, y: 7 }],
    crop: { minX: 3, maxX: 11, minY: 4, maxY: 10 },
    hint: 'Sleduj řadu 8: ○ ○ _ ○ ○. Mezera uprostřed je stejně nebezpečná jako souvislá čtyřka!',
    success: 'Přesně! H8 blokuje čtyřku s mezerou. Na takové „děravé“ čtyřky si dávej na turnaji velký pozor.',
  },
  {
    id: 'fork-4x3',
    title: '3. Vítězná vidlička 4×3',
    tag: 'Útok',
    prompt: 'Jsi na tahu za ✕. Najdi jeden tah, který vytvoří současně čtyřku i otevřenou trojku.',
    player: 1,
    xs: [
      [4, 7],
      [5, 7],
      [6, 7],
      [7, 5],
      [7, 6],
    ],
    os: [
      [3, 7],
      [5, 6],
      [6, 5],
      [8, 6],
      [5, 8],
    ],
    solutions: [{ x: 7, y: 7 }],
    crop: { minX: 2, maxX: 10, minY: 3, maxY: 10 },
    hint: 'Hledej průsečík vodorovné trojky a svislé dvojky.',
    success: 'Skvěle! Tah na H8 dělá vodorovnou čtyřku (hrozí I8) a zároveň svislou otevřenou trojku. Soupeř obojí neubrání.',
  },
  {
    id: 'fork-3x3',
    title: '4. Dvojitá trojka 3×3',
    tag: 'Útok',
    prompt: 'Jsi na tahu za ✕. V pIšQworkách jsou vidličky 3×3 povolené! Vytvoř jedním tahem dvě otevřené trojky.',
    player: 1,
    xs: [
      [5, 7],
      [6, 7],
      [7, 5],
      [7, 6],
    ],
    os: [
      [4, 5],
      [9, 5],
      [5, 9],
      [9, 9],
    ],
    solutions: [{ x: 7, y: 7 }],
    crop: { minX: 3, maxX: 11, minY: 3, maxY: 11 },
    hint: 'Které pole prodlouží obě tvoje otevřené dvojky najednou?',
    success: 'Výborně! H8 tvoří dvě otevřené trojky (3×3) — protože kolečko nemá vlastní čtyřku, nemůže zablokovat obě.',
  },
  {
    id: 'exact-five-trap',
    title: '5. Past „přesně pět“ (šestka nevyhrává!)',
    tag: 'Pravidlo 5',
    prompt: 'Jsi na tahu za ✕. Pozor: šestka v řadě NEVYHRÁVÁ! Najdi tah, kterým vyhraješ přesnou pětkou.',
    player: 1,
    xs: [
      [4, 7],
      [5, 7],
      [6, 7],
      [7, 7],
      [9, 7],
      [7, 4],
      [7, 5],
      [7, 6],
    ],
    os: [
      [3, 7],
      [7, 3],
      [6, 5],
      [8, 5],
      [6, 6],
      [8, 6],
      [5, 8],
      [6, 8],
    ],
    solutions: [{ x: 7, y: 8 }],
    crop: { minX: 2, maxX: 11, minY: 3, maxY: 10 },
    hint: 'I8 by udělalo šestku (E8–J8 = 6 kamenů, nevyhrává!). Podívej se na sloupec H.',
    success: 'Skvělý postřeh! I8 by byla neplatná šestka, zatímco H7 dokončí čistou svislou pětku H11–H7.',
    trapPos: { x: 8, y: 7 },
    wrongNote: 'Pozor! Na I8 vznikne šestka v řadě (E8–J8), která v pIšQworkách NEVYHRÁVÁ. Hledej jinou pětku!',
  },
  {
    id: 'active-block',
    title: '6. Aktivní obrana (blok + protiútok)',
    tag: 'Tempo',
    prompt: 'Jsi na tahu za ✕. Soupeř má vodorovnou otevřenou trojku ○ ○ ○. Oba konce ji blokují, ale jeden ti současně udělá vlastní čtyřku!',
    player: 1,
    xs: [
      [9, 4],
      [9, 5],
      [9, 6],
      [4, 6],
    ],
    os: [
      [6, 7],
      [7, 7],
      [8, 7],
      [9, 3],
    ],
    solutions: [{ x: 9, y: 7 }],
    crop: { minX: 3, maxX: 11, minY: 2, maxY: 10 },
    hint: 'Porovnej levý konec F8 a pravý konec J8 — který navazuje na tvoje kameny ve sloupci J?',
    success: 'Paráda! J8 zablokuje soupeřovu otevřenou trojku a současně udělá svislou čtyřku (hrozíš J7) — přebíráš tempo!',
  },
];

function PuzzleTrainer() {
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const [attempt, setAttempt] = useState<{ pos: Pos; ok: boolean } | null>(null);
  const [showHint, setShowHint] = useState(false);

  const puz = PUZZLES[idx];
  const stones = [
    ...puz.xs.map(([x, y]) => ({ pos: { x, y }, c: 1 as const })),
    ...puz.os.map(([x, y]) => ({ pos: { x, y }, c: 2 as const })),
  ];

  const markers: Marker[] = [];
  if (attempt) {
    markers.push({
      pos: attempt.pos,
      kind: attempt.ok ? 'best' : 'mistake',
      label: attempt.ok ? '✓' : '✕',
    });
  }

  function handleCell(pos: Pos) {
    const ok = puz.solutions.some((s) => samePos(s, pos));
    setAttempt({ pos, ok });
    if (ok) setSolved((prev) => ({ ...prev, [puz.id]: true }));
  }

  function pick(nextIdx: number) {
    setIdx(nextIdx);
    setAttempt(null);
    setShowHint(false);
  }

  const solvedCount = Object.keys(solved).length;

  return (
    <section className="puzzle-box">
      <div className="puzzle-head">
        <div>
          <h3>Taktický trenažér: 6 klíčových vzorů</h3>
          <p className="muted" style={{ margin: 0 }}>
            Klikni přímo na políčko, které řeší situaci. Vyřešeno: <strong>{solvedCount} / {PUZZLES.length}</strong>
          </p>
        </div>
        <div className="puzzle-dots">
          {PUZZLES.map((p, i) => (
            <button
              key={p.id}
              className={`puzzle-dot${i === idx ? ' active' : ''}${solved[p.id] ? ' done' : ''}`}
              onClick={() => pick(i)}
              title={p.title}
            >
              {solved[p.id] ? '✓' : i + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="puzzle-body">
        <div className="puzzle-board">
          <BoardView
            moves={[]}
            stones={stones}
            crop={puz.crop}
            interactive={!attempt?.ok}
            ghost={puz.player}
            markers={markers}
            onCell={handleCell}
          />
        </div>
        <div className="puzzle-info">
          <div className="puzzle-title-row">
            <strong>{puz.title}</strong>
            <span className="preset-badge">{puz.tag}</span>
          </div>
          <p>{puz.prompt}</p>

          {attempt?.ok && (
            <div className="puzzle-feedback ok" aria-live="polite">
              {puz.success}
            </div>
          )}
          {attempt && !attempt.ok && (
            <div className="puzzle-feedback bad" aria-live="polite">
              {puz.wrongNote && puz.trapPos && samePos(attempt.pos, puz.trapPos)
                ? puz.wrongNote
                : `Tah ${posName(attempt.pos)} není řešení. Zkus to znovu nebo si zobraz nápovědu.`}
            </div>
          )}
          {showHint && !attempt?.ok && <div className="hint">{puz.hint}</div>}

          <div className="puzzle-actions">
            {!attempt?.ok && (
              <button onClick={() => setShowHint(true)} disabled={showHint}>
                💡 Nápověda
              </button>
            )}
            <button disabled={idx <= 0} onClick={() => pick(idx - 1)}>
              ◀ Předchozí
            </button>
            <button className={attempt?.ok ? 'primary' : ''} disabled={idx >= PUZZLES.length - 1} onClick={() => pick(idx + 1)}>
              Další úloha ▶
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Oříznutý diagram s volně rozestavenými kameny a volitelnými značkami. */
function Diagram({
  xs,
  os,
  crop,
  markers,
  caption,
}: {
  xs: [number, number][];
  os: [number, number][];
  crop: BoardCrop;
  markers?: Marker[];
  caption: string;
}) {
  const stones = [
    ...xs.map(([x, y]) => ({ pos: { x, y }, c: 1 as const })),
    ...os.map(([x, y]) => ({ pos: { x, y }, c: 2 as const })),
  ];
  return (
    <figure className="diagram">
      <BoardView moves={[]} stones={stones} crop={crop} markers={markers} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function Guide({ onOpenOpenings }: { onOpenOpenings?: () => void }) {
  return (
    <article className="guide">
      <h2>Jak zahajovat a hrát pIšQworky lépe</h2>
      <p className="muted">
        Praktický průvodce pro středoškolské turnaje (15×15, přesně 5, SWAP 1 &amp; SWAP 2). Začni 6 krátkými úlohami,
        ať si vzory osaháš přímo na desce.
      </p>

      <PuzzleTrainer />

      <section className="phase-grid">
        <div className="phase-card">
          <span className="phase-num">Fáze 1 · Tahy 1–5</span>
          <h3>Zahájení a SWAP</h3>
          <ul>
            <li>
              <strong>Když zahajuješ (kladeš 3 kameny):</strong> nestav těsný shluk kolem H8 — křížek pak má 75–90 % a
              soupeř ti ho vezme. Cílem je <strong>rovnováha ~50 %</strong>.
            </li>
            <li>
              <strong>Když volíš stranu:</strong> ptej se: <em>jsou křížky blízko u sebe a mají prostor?</em> Pak ber ✕.
              Jsou křížky rozhozené a kolečko na tahu ovládne střed? Ber ○!
            </li>
            <li>
              <strong>SWAP 2:</strong> když si nejsi jistý, přidej ○ a ✕ tak, aby pozice byla vyrovnaná — a nech rozhodnutí
              na soupeři.
            </li>
          </ul>
          {onOpenOpenings && (
            <button className="primary" onClick={onOpenOpenings}>
              Otevřít Knihovnu zahájení →
            </button>
          )}
        </div>

        <div className="phase-card">
          <span className="phase-num">Fáze 2 · Tahy 6–20</span>
          <h3>Střední hra a tempo</h3>
          <ul>
            <li>
              <strong>Kříž svoje řady:</strong> nejlepší tahy staví dvě otevřené dvojky naráz nebo prodlužují řadu a
              zároveň kazí plány soupeři.
            </li>
            <li>
              <strong>Aktivní obrana:</strong> otevřenou trojku blokuj vždy na tom konci, který pomáhá tvým kamenům.
            </li>
            <li>
              <strong>Nehraj pasivně u okraje:</strong> střed plochy dává 4 směry na vidličky, kraj ti půlku směrů sebere.
            </li>
          </ul>
        </div>

        <div className="phase-card">
          <span className="phase-num">Fáze 3 · Závěr</span>
          <h3>VCF, vidličky a přesně 5</h3>
          <ul>
            <li>
              <strong>Útok s tempem (VCF):</strong> série vynucených čtyřek, na které soupeř musí odpovídat, až do vidličky
              4×3 nebo otevřené čtyřky.
            </li>
            <li>
              <strong>Vidličky 4×3, 4×4, 3×3:</strong> v pIšQworkách jsou všechny povolené (na rozdíl od Renju).
            </li>
            <li>
              <strong>Pravidlo přesně pěti:</strong> řada <code>✕ ✕ ✕ ✕ _ ✕</code> NENÍ hrozba (dalo by šestku). Využij to
              v obraně i útoku!
            </li>
          </ul>
        </div>
      </section>

      <section>
        <h3>Slovníček vzorů (na přiblížené desce)</h3>
        <div className="diagrams">
          <Diagram
            xs={[
              [6, 7],
              [7, 7],
              [8, 7],
            ]}
            os={[[7, 8]]}
            crop={{ minX: 4, maxX: 10, minY: 5, maxY: 10 }}
            markers={[
              { pos: { x: 5, y: 7 }, kind: 'hint', label: '!' },
              { pos: { x: 9, y: 7 }, kind: 'hint', label: '!' },
            ]}
            caption="Otevřená trojka ✕ (_ ✕ ✕ ✕ _) — soupeř musí blokovat na jednom z označených konců."
          />
          <Diagram
            xs={[
              [4, 7],
              [5, 7],
              [6, 7],
              [7, 7],
              [7, 5],
              [7, 6],
            ]}
            os={[[3, 7]]}
            crop={{ minX: 2, maxX: 9, minY: 3, maxY: 9 }}
            markers={[{ pos: { x: 7, y: 7 }, kind: 'best', label: '★' }]}
            caption="Vidlička 4×3: tah ✕ na H8 udělal vodorovnou čtyřku (hrozí I8) a svislou otevřenou trojku."
          />
          <Diagram
            xs={[
              [4, 7],
              [5, 7],
              [6, 7],
              [7, 7],
              [9, 7],
            ]}
            os={[[3, 7]]}
            crop={{ minX: 3, maxX: 10, minY: 5, maxY: 9 }}
            markers={[{ pos: { x: 8, y: 7 }, kind: 'mistake', label: '6' }]}
            caption="Šestka nevyhrává! Pole I8 doplní řadu 6 kamenů — to v pIšQworkách NENÍ výhra."
          />
        </div>
      </section>

      <section>
        <h3>Kontrolní seznam před každým tahem (5 sekund)</h3>
        <ol className="checklist">
          <li>
            <strong>Můžu vyhrát?</strong> Mám někde čtyřku (i s mezerou), kterou doplním na přesně pět?
          </li>
          <li>
            <strong>Hrozí soupeř pětkou?</strong> Má čtyřku? Blokuj okamžitě — nic jiného nepomůže.
          </li>
          <li>
            <strong>Můžu udělat otevřenou čtyřku, 4×4 nebo 4×3?</strong> Pak vyhrávám.
          </li>
          <li>
            <strong>Má soupeř otevřenou trojku?</strong> Blokuj aktivně, nebo útoč vlastní sérií čtyřek (VCF).
          </li>
          <li>
            <strong>Jinak stav:</strong> hraj na průsečíky svých řad (dvě dvojky) a současně ruš soupeřovy dvojky.
          </li>
        </ol>
      </section>

      <section>
        <h3>Pravidla turnaje pIšQworky (ročník 2026/27)</h3>
        <ul>
          <li>
            Plocha <strong>15 × 15</strong>, vyhrává <strong>přesně pět</strong> v řadě (šest a víc se nepočítá). Pětku
            přeškrtni.
          </li>
          <li>
            Zahájení: <strong>SWAP 1</strong> na oblastních turnajích, <strong>SWAP 2</strong> na krajských a v grandfinále.
          </li>
          <li>
            Čas: 10 min / duel (oblastní), 15 min (krajský), 8 + 8 min na šachových hodinách (grandfinále). Na tah zhruba 25 s.
          </li>
          <li>Kresli symboly čitelně do celého políčka. Po partii si nejtěžší pozice rozeber v této aplikaci.</li>
        </ul>
        <p className="muted">
          Zdroj: <a href="https://pisqworky.cz/pravidla">oficiální pravidla pIšQworek</a>. Pravidla se mohou mezi ročníky
          měnit.
        </p>
      </section>
    </article>
  );
}
