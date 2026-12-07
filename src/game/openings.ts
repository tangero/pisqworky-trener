// Knihovna turnajových zahájení pro pIšQworky (15×15, přesně 5, SWAP 1 a SWAP 2).
// Všechny pozice a hlavní varianty jsou ověřeny enginem Rapfi (mix9svqstandard_bs15, rule 1).

import { posName, SIZE, type Pos } from './board';

export type OpeningCategory = 'balanced' | 'sharp-x' | 'positional-o' | 'trap';
export type OpeningDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type SwapRecommendation = 'swap1' | 'swap2' | 'both' | 'avoid';

export interface Opening {
  id: string;
  name: string;
  subtitle: string;
  category: OpeningCategory;
  difficulty: OpeningDifficulty;
  swapUse: SwapRecommendation;
  /** První 3 kameny: [X1, O2, X3] kolem středu H8 = [7,7]. */
  stones: [Pos, Pos, Pos];
  /** Ověřená šance křížku ✕ (0..1) po 3 kamenech (na tahu je ○). */
  xWinrate: number;
  /** Ověřená hlavní varianta od 4. tahu (O, X, O, X, O, X). */
  mainLine: Pos[];
  /** Stručná charakteristika pozice. */
  summary: string;
  /** Jak hrát za křížek ✕. */
  planX: string;
  /** Jak hrát za kolečko ○. */
  planO: string;
  /** Typická chyba nebo past v zahájení. */
  pitfall: string;
  /** Doporučení pro volbu ve SWAPu. */
  swapTip: string;
}

export const CATEGORY_LABEL: Record<OpeningCategory, string> = {
  balanced: 'Vyvážené pro SWAP',
  'sharp-x': 'Ostré pro ✕',
  'positional-o': 'Výhoda pro ○',
  trap: 'Výuková past',
};

export const DIFFICULTY_LABEL: Record<OpeningDifficulty, string> = {
  beginner: 'Začátečník',
  intermediate: 'Střední',
  advanced: 'Pokročilý',
};

export const SWAP_USE_LABEL: Record<SwapRecommendation, string> = {
  swap1: 'SWAP 1',
  swap2: 'SWAP 2',
  both: 'SWAP 1 & 2',
  avoid: 'Nestavět při SWAPu',
};

const p = (x: number, y: number): Pos => ({ x, y });

export const OPENINGS: Opening[] = [
  {
    id: 'slava-12i',
    name: 'Sláva (12I)',
    subtitle: 'Klasické vyvážené šikmé',
    category: 'balanced',
    difficulty: 'intermediate',
    swapUse: 'both',
    stones: [p(7, 7), p(8, 6), p(5, 9)],
    xWinrate: 0.466,
    mainLine: [p(8, 5), p(8, 7), p(9, 7), p(7, 5), p(9, 6), p(7, 6)],
    summary: 'Jedno z nejhranějších šikmých SWAP zahájení. Oba hráči mají přirozené plány a partie se rozhoduje v ostrém středu.',
    planX: 'Po 4. I10 bojuj ihned o střed (I8), aby nezůstal kámen F6 izolovaný.',
    planO: '4. I10 (nebo H10) — útokem nad I9 odřízneš křížek od horní poloviny desky.',
    pitfall: 'Pasivní tah 4. G7 mezi oba křížky dává křížku přes 66 % šanci na výhru.',
    swapTip: 'Skvěle vyvážené — soupeř nemá jasnou volbu, ideální do tvého repertoáru.',
  },
  {
    id: 'primy-skok-konem',
    name: 'Přímý skok koněm',
    subtitle: 'Turnajová přímá klasika',
    category: 'balanced',
    difficulty: 'beginner',
    swapUse: 'both',
    stones: [p(7, 7), p(7, 6), p(5, 10)],
    xWinrate: 0.527,
    mainLine: [p(8, 6), p(6, 6), p(8, 8), p(8, 7), p(9, 7), p(10, 6)],
    summary: 'Ideální první vyvážené přímé zahájení pro začátečníky. Třetí křížek je dost daleko, aby ✕ neměl drtivý náskok.',
    planX: 'Blokuj prodloužení H9 na opačné straně (G9) a veď šikmou protihru směrem k F5.',
    planO: 'Okamžitě rozšiř H9 do strany (4. I9 nebo G9), jinak ✕ snadno ovládne střed.',
    pitfall: 'Položit 3. kámen blíž (G5/G6) — pak má ✕ přes 72 % a soupeř si ho ve SWAPu vezme.',
    swapTip: 'Mírně aktivní pro ✕, ale velmi vyrovnané — skvělé na oblastní i krajský turnaj.',
  },
  {
    id: 'dlouha-osa',
    name: 'Dlouhá osa',
    subtitle: 'Čistě osové vyvážení',
    category: 'balanced',
    difficulty: 'beginner',
    swapUse: 'swap1',
    stones: [p(7, 7), p(7, 6), p(7, 11)],
    xWinrate: 0.461,
    mainLine: [p(5, 6), p(8, 6), p(6, 7), p(6, 8), p(5, 9), p(5, 8)],
    summary: 'Snadno zapamatovatelná symetrická osa. Kolečko může hrát aktivně do boků a křížek staví protihru dolů.',
    planX: 'Nebojuj na horní hraně nad H9, tlač hru křížem kolem H8 směrem dolů k H4.',
    planO: 'Buduj aktivní dvojici vedle H9 (4. F9 nebo I9), neuzavírej se mezi H8 a H4.',
    pitfall: 'Kolečko zahraje 4. H6 jen proto, aby přerušilo sloupec — ztrácí tím tempo na křídlech.',
    swapTip: 'Jednoduché na zapamatování pro SWAP 1; obě strany jsou dobře hratelné.',
  },
  {
    id: 'prime-kridlo',
    name: 'Přímé křídlo',
    subtitle: 'Pružná přímá hra do šířky',
    category: 'balanced',
    difficulty: 'intermediate',
    swapUse: 'both',
    stones: [p(7, 7), p(7, 6), p(10, 9)],
    xWinrate: 0.455,
    mainLine: [p(6, 6), p(5, 6), p(5, 7), p(7, 5), p(6, 8), p(6, 7)],
    summary: 'Křížek otevírá pravé spodní křídlo a nutí kolečko volit mezi levým tlakem a blokádou středu.',
    planX: 'Postupně přenášej tlak doprava (I7–J7), aby kámen K6 křížil soupeřovy obranné řady.',
    planO: '4. G9 vytváří silný tlak vlevo nahoře dřív, než se oba křížky propojí.',
    pitfall: 'Za ○ skočit daleko dolů ke K6 (4. J7) a odevzdat střed desky.',
    swapTip: 'Mírně příjemnější pro ○, ale s dobrou přípravou za ✕ překvapíš mnoho soupeřů.',
  },
  {
    id: 'sikma-protistrana',
    name: 'Šikmá protistrana',
    subtitle: 'Dvě centra v opačných kvadrantech',
    category: 'balanced',
    difficulty: 'intermediate',
    swapUse: 'both',
    stones: [p(7, 7), p(8, 6), p(4, 5)],
    xWinrate: 0.47,
    mainLine: [p(8, 8), p(8, 7), p(9, 7), p(10, 6), p(7, 5), p(10, 8)],
    summary: 'Asymetrické šikmé zahájení, kde se boj rychle přesune do živé střední hry na pravé i levé straně.',
    planX: 'Drž aktivně střed (I8 / G9) a využij toho, že E10 míří do horní levé zóny.',
    planO: '4. I7 podbíhá H8 a brání křížku v plynulém šíření dolů.',
    pitfall: 'Nechat kolečko bez odporu ovládnout pravý sektor kolem I9.',
    swapTip: 'Výborná volba pro SWAP 1 i SWAP 2 — málokterý soupeř ho má nastudované.',
  },
  {
    id: 'sikme-kridlo',
    name: 'Šikmé křídlo',
    subtitle: 'Aktivní SWAP pro útočné hráče',
    category: 'balanced',
    difficulty: 'intermediate',
    swapUse: 'both',
    stones: [p(7, 7), p(8, 6), p(10, 9)],
    xWinrate: 0.544,
    mainLine: [p(6, 6), p(7, 6), p(7, 5), p(6, 4), p(8, 4), p(9, 3)],
    summary: 'Vyvážené, ale ostré zahájení s mírnou iniciativou křížku. Vyžaduje přesnou první odpověď kolečka.',
    planX: 'Po 4. G9 hraj svižně do středu (H9 / I8); kámen K6 slouží jako zadní opěrný bod pro vidličky.',
    planO: '4. G9 je nutná blokáda diagonály a současně stavba vlastní útočné báze.',
    pitfall: 'Zahraje-li ○ místo G9 jen o pole níž na G8, křížek má okamžitě přes 75 %!',
    swapTip: 'Na hraně rovnováhy (54 % pro ✕) — skvělá zbraň, pokud umíš přesný 4. tah G9 za ○.',
  },
  {
    id: 'konska-rovnovaha',
    name: 'Koňská rovnováha',
    subtitle: 'Bezdotykové SWAP 2 zahájení',
    category: 'balanced',
    difficulty: 'advanced',
    swapUse: 'swap2',
    stones: [p(7, 7), p(8, 5), p(5, 9)],
    xWinrate: 0.469,
    mainLine: [p(8, 6), p(8, 7), p(9, 7), p(7, 5), p(9, 6), p(7, 6)],
    summary: 'Kameny se nedotýkají, takže pozice skrývá spoustu nenápadných průsečíků a snadno přejde do Slávy.',
    planX: 'Hledej průsečíky uprostřed (I8, G8), které přirozeně napojí oba tvoje křížky.',
    planO: '4. I9 propojuje I10 ke středu a okamžitě přebírá iniciativu.',
    pitfall: 'Pasivní hra na okraji formace mimo středové linie.',
    swapTip: 'Výborné pro krajský turnaj se SWAP 2 — soupeř často váhá, jestli nepřidat 2 kameny.',
  },
  {
    id: 'preskocena-osa',
    name: 'Přeskočená osa',
    subtitle: 'Asymetrické prostorové SWAP 2',
    category: 'balanced',
    difficulty: 'intermediate',
    swapUse: 'swap2',
    stones: [p(7, 7), p(7, 5), p(9, 9)],
    xWinrate: 0.545,
    mainLine: [p(6, 6), p(5, 7), p(8, 6), p(7, 6), p(8, 7), p(8, 5)],
    summary: 'Prostorové zahájení s mezerou na svislé ose. Vznikají otevřené pozice s dlouhými diagonálami.',
    planX: 'Tlač hru doleva a přes střed (F8), kde máš volné linie směrem k J6.',
    planO: '4. G9 šikmo spojuje H10 do boje o střed a brání propojení křížků.',
    pitfall: 'Kolečko jde na H9 přímo do mezery — křížek ho obehraje po obou stranách.',
    swapTip: 'Dobré pro SWAP 2: pokud soupeř váhá a přidá 2 kameny, dostaneš právo finální volby.',
  },
  {
    id: 'vzdaleny-ostrov',
    name: 'Vzdálený ostrov',
    subtitle: 'Turnajový SWAP 2 trik',
    category: 'balanced',
    difficulty: 'advanced',
    swapUse: 'swap2',
    stones: [p(7, 7), p(10, 3), p(11, 3)],
    xWinrate: 0.455,
    mainLine: [p(9, 4), p(10, 5), p(8, 5), p(7, 6), p(9, 2), p(7, 4)],
    summary: 'Dva kameny bokem od středu vytvářejí netypickou dvoufrontovou hru, která vyvádí soupeře z naučených šablon.',
    planX: 'Drž středovou komunikaci přes řady 9–11 (K10, I10) a nenech L12 odříznout.',
    planO: '4. J11 okamžitě rozehrává ostrov směrem ke středu a štěpí křížky.',
    pitfall: 'Začít útočit s L12 nahoru k hornímu okraji — tam je málo místa na vidličky.',
    swapTip: 'Psychologická zbraň pro SWAP 2. Kdo nezná 4. J11, snadno ztratí kontrolu.',
  },
  {
    id: 'dlouha-diagonala',
    name: 'Dlouhá diagonála',
    subtitle: 'Ostré šikmé s výhodou ✕',
    category: 'sharp-x',
    difficulty: 'intermediate',
    swapUse: 'avoid',
    stones: [p(7, 7), p(9, 5), p(4, 10)],
    xWinrate: 0.587,
    mainLine: [p(8, 6), p(6, 7), p(8, 4), p(7, 6), p(5, 7), p(6, 5)],
    summary: 'Vypadá roztaženě, ale křížek na H8 má volné pole kolem středu a oba křížky spolupracují po diagonále.',
    planX: 'Ve SWAPu si ✕ vezmi; křížek na H8 ovládá střed a brzy staví dvojky na oba boky.',
    planO: 'Nutný přesný tah 4. I9 přímo mezi H8 a J10; jinak pozice rychle kolabuje.',
    pitfall: 'Kolečko zahraje mimo I9 a nechá křížku ovládnout hlavní diagonálu.',
    swapTip: 'Pokud tohle postaví soupeř, vezmi si křížek ✕ (má téměř 59 %).',
  },
  {
    id: 'hora-12d',
    name: 'Hora (12D)',
    subtitle: 'Klasické útočné přímé',
    category: 'sharp-x',
    difficulty: 'beginner',
    swapUse: 'avoid',
    stones: [p(7, 7), p(7, 6), p(9, 9)],
    xWinrate: 0.679,
    mainLine: [p(6, 6), p(8, 6), p(6, 8), p(6, 9), p(6, 7), p(8, 5)],
    summary: 'Známý tvar z klasických piškvorek. Bez zákazů 3×3 a 4×4 má křížek už citelnou útočnou výhodu.',
    planX: 'Okamžitě rozehraj střed (I9 / G8) — v pIšQworkách jsou vidličky 3×3 povolené a ✕ útočí první.',
    planO: '4. G9 je jediná rozumná obrana, která brzdí pravou i levou stranu křížku.',
    pitfall: 'Postavit Horu při SWAP 1 v domnění, že je vyrovnaná — zkušený soupeř si hned vezme ✕.',
    swapTip: 'V SWAPu jasná volba pro ✕ (68 %). Nestav ji jako zahajující hráč.',
  },
  {
    id: 'veleni-13i',
    name: 'Velení (13I)',
    subtitle: 'Klasická chyba stavitele — výhoda ○',
    category: 'positional-o',
    difficulty: 'intermediate',
    swapUse: 'avoid',
    stones: [p(7, 7), p(8, 6), p(5, 10)],
    xWinrate: 0.394,
    mainLine: [p(7, 5), p(9, 7), p(6, 6), p(8, 4), p(7, 6), p(9, 6)],
    summary: 'Třetí křížek F5 je příliš pasivní a daleko od I9. Kolečko je na tahu a přebírá kontrolu nad středem.',
    planX: 'Musíš hrát ostře uprostřed (J8), protože F5 je daleko od hlavního dění.',
    planO: 'Ve SWAPu se nenech zmást počtem kamenů a ber kolečko ○! Rozehraj 4. H10 nahoře.',
    pitfall: 'Automaticky ve SWAPu brát křížek, ačkoli F5 jen ztratil důležité tempo.',
    swapTip: 'Skvělý příklad, kdy je lepší vzít kolečko ○ (61 %)!',
  },
  {
    id: 'kvetina-4d',
    name: 'Květina (4D)',
    subtitle: 'Školní past — 89 % pro ✕',
    category: 'trap',
    difficulty: 'beginner',
    swapUse: 'avoid',
    stones: [p(7, 7), p(7, 6), p(8, 7)],
    xWinrate: 0.891,
    mainLine: [p(9, 7), p(8, 8), p(8, 6), p(6, 6), p(9, 9), p(7, 5)],
    summary: 'Nejčastější chyba začátečníků ve SWAPu: dva křížky těsně vedle sebe dávají bez renju zákazů drtivý útok.',
    planX: 'Ve SWAPu okamžitě ukradni ✕ (ve SWAP 2 nepřidávej 2 kameny!). Tlač vidličky 3×3 a 4×3 kolem I7 a G9.',
    planO: 'Proti silnému hráči prakticky neubránitelné — lekce, proč tohle jako zahajující nikdy nestavět.',
    pitfall: 'Postavit těsnou dvojici křížků vedle sebe při zahajování SWAP 1 nebo SWAP 2.',
    swapTip: 'Vždy ber ✕! Jako zahajující hráč se těsným tvarům kolem H8 vyhýbej.',
  },
];

// ---------------------------------------------------------------- D4 symetrie a rozpoznání

export type D4Index = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** 8 symetrií čtverce kolem počátku (0, 0). */
function applyD4(dx: number, dy: number, sym: D4Index): [number, number] {
  switch (sym) {
    case 0:
      return [dx, dy];
    case 1:
      return [-dy, dx];
    case 2:
      return [-dx, -dy];
    case 3:
      return [dy, -dx];
    case 4:
      return [-dx, dy];
    case 5:
      return [dx, -dy];
    case 6:
      return [dy, dx];
    case 7:
      return [-dy, -dx];
  }
}

/** Inverzní transformace k `applyD4`. */
function inverseD4(dx: number, dy: number, sym: D4Index): [number, number] {
  // Rotace o 90° (1) má inverzi 270° (3) a naopak; ostatní jsou samoinverzní.
  const inv: D4Index = sym === 1 ? 3 : sym === 3 ? 1 : sym;
  return applyD4(dx, dy, inv);
}

export interface OpeningMatch {
  opening: Opening;
  /** Přemapovaná hlavní varianta (tahy 4–9) do orientace a posunu aktuální desky. */
  mappedMainLine: Pos[];
  /** Plán za ✕ přemapovaný do souřadnic aktuální desky. */
  mappedPlanX: string;
  /** Plán za ○ přemapovaný do souřadnic aktuální desky. */
  mappedPlanO: string;
}

const COLS_STR = 'ABCDEFGHIJKLMNO';

/** Přemapuje souřadnice typu H8, I10 v textu do orientace aktuální desky. */
function remapCoordsInText(text: string, bo: Pos, ao: Pos, sym: D4Index): string {
  return text.replace(/\b([A-O])(1[0-5]|[1-9])\b/g, (orig, col: string, rowStr: string) => {
    const x = COLS_STR.indexOf(col);
    const y = SIZE - Number(rowStr);
    if (x < 0 || y < 0 || y >= SIZE) return orig;
    const [rx, ry] = applyD4(x - bo.x, y - bo.y, sym);
    const nx = ao.x + rx;
    const ny = ao.y + ry;
    if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) return orig;
    return posName({ x: nx, y: ny });
  });
}

/**
 * Rozpozná zahájení z prvních 3 tahů (X1, O2, X3) nezávisle na:
 * - pořadí prvních dvou křížků (X1 a X3 jsou zaměnitelné),
 * - rotaci a zrcadlení (D4 symetrie),
 * - posunu po ploše.
 */
export function matchOpening(moves: Pos[]): OpeningMatch | null {
  if (moves.length < 3) return null;
  const [ax1, ao, ax2] = moves;

  for (const op of OPENINGS) {
    const [bx1, bo, bx2] = op.stones;
    // Relativní vektory křížků od kolečka v knihovním zahájení
    const bdx1 = bx1.x - bo.x;
    const bdy1 = bx1.y - bo.y;
    const bdx2 = bx2.x - bo.x;
    const bdy2 = bx2.y - bo.y;

    // Relativní vektory křížků od kolečka na aktuální desce
    const adx1 = ax1.x - ao.x;
    const ady1 = ax1.y - ao.y;
    const adx2 = ax2.x - ao.x;
    const ady2 = ax2.y - ao.y;

    for (let s = 0; s < 8; s++) {
      const sym = s as D4Index;
      const [t1x, t1y] = applyD4(bdx1, bdy1, sym);
      const [t2x, t2y] = applyD4(bdx2, bdy2, sym);
      const direct = t1x === adx1 && t1y === ady1 && t2x === adx2 && t2y === ady2;
      const swapped = t1x === adx2 && t1y === ady2 && t2x === adx1 && t2y === ady1;
      if (direct || swapped) {
        const mappedMainLine: Pos[] = [];
        for (const m of op.mainLine) {
          const [rx, ry] = applyD4(m.x - bo.x, m.y - bo.y, sym);
          const nx = ao.x + rx;
          const ny = ao.y + ry;
          if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) break;
          mappedMainLine.push({ x: nx, y: ny });
        }
        return {
          opening: op,
          mappedMainLine,
          mappedPlanX: remapCoordsInText(op.planX, bo, ao, sym),
          mappedPlanO: remapCoordsInText(op.planO, bo, ao, sym),
        };
      }
    }
  }
  return null;
}

export interface UnknownOpeningHint {
  title: string;
  advice: string;
}

/**
 * Klasifikace geometrie pro libovolné 3 kameny, které nejsou v kurátorované knihovně.
 * Pomáhá hráči rychle zhodnotit strukturu neznámého zahájení.
 */
export function classifyUnknownOpening(moves: Pos[]): UnknownOpeningHint | null {
  if (moves.length < 3) return null;
  const [x1, o, x2] = moves;
  const distXX = Math.max(Math.abs(x1.x - x2.x), Math.abs(x1.y - x2.y));
  const distO = Math.min(
    Math.max(Math.abs(x1.x - o.x), Math.abs(x1.y - o.y)),
    Math.max(Math.abs(x2.x - o.x), Math.abs(x2.y - o.y)),
  );
  const direct = x1.x === o.x || x1.y === o.y;
  const edge = [x1, o, x2].some((m) => m.x <= 2 || m.x >= SIZE - 3 || m.y <= 2 || m.y >= SIZE - 3);

  if (edge) {
    return {
      title: 'Okrajové zahájení',
      advice: 'Kameny u okraje omezují vlastní útok. Ve střední hře tlač souboj směrem ke středu plochy.',
    };
  }
  if (distXX <= 2 && distO <= 1) {
    return {
      title: direct ? 'Těsné přímé zahájení' : 'Těsné šikmé zahájení',
      advice: 'Křížky jsou blízko u sebe — pozice bývá ostrá a v pravidlech přesně 5 často výrazně zvýhodňuje ✕.',
    };
  }
  if (distXX >= 5) {
    return {
      title: 'Velmi roztažené zahájení',
      advice: 'Křížky jsou daleko od sebe a hůř spolupracují. Kolečko na tahu má dobrý prostor převzít střed.',
    };
  }
  return {
    title: direct ? 'Přímé prostorové zahájení' : 'Šikmé prostorové zahájení',
    advice: 'Rozumná vzdálenost kamenů. Hledej 4. tah, který propojuje tvoje kameny přes střed a brání soupeřovým liniím.',
  };
}

/**
 * Vybere vyvážené turnajové zahájení (pásmo ~45–55 %) a náhodně ho otočí/zrcadlí
 * kolem středu H8, aby se hráč naučil poznávat vzory v různých orientacích.
 */
export function pickTournamentOpening(
  opts: { includeTraps?: boolean; rand?: () => number } = {},
): { opening: Opening; stones: [Pos, Pos, Pos] } {
  const rand = opts.rand ?? Math.random;
  const pool = opts.includeTraps ? OPENINGS : OPENINGS.filter((o) => o.category === 'balanced');
  const op = pool[Math.floor(rand() * pool.length)];
  const sym = Math.floor(rand() * 8) as D4Index;
  const c = 7;
  const transformed = op.stones.map((m) => {
    const [rx, ry] = applyD4(m.x - c, m.y - c, sym);
    return { x: c + rx, y: c + ry };
  }) as [Pos, Pos, Pos];
  // Ověříme, že žádný kámen nevypadl mimo desku (pro všechny naše pozice kolem H8 platí vždy)
  if (transformed.every((m) => m.x >= 0 && m.y >= 0 && m.x < SIZE && m.y < SIZE)) {
    return { opening: op, stones: transformed };
  }
  return { opening: op, stones: op.stones };
}

export { applyD4, inverseD4 };
