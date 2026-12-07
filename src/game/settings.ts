import type { Player } from './board';

export type OpeningRule = 'free' | 'swap1' | 'swap2';
export type Opener = 'user' | 'engine';
export type ThreatRadarMode = 'off' | 'threats' | 'all';

export interface GameSettings {
  opening: OpeningRule;
  opener: Opener;
  /** Síla soupeře 1–100 (Rapfi STRENGTH). */
  strength: number;
  /** Hodnotit každý tah hned po zahrání. */
  liveCoach: boolean;
  /** Průběžný rozbor po tolika vlastních tazích (0 = vypnuto). */
  reviewEvery: number;
  /** Čas na rozbor jedné pozice v ms. */
  thinkMs: number;
  /** Šachové hodiny v minutách na hráče (0 = bez hodin). */
  clockMin: number;
  /** Tah potvrzovat druhým ťuknutím (proti překliknutí na mobilu). */
  confirmMoves: boolean;
  /** Zobrazovat živý ukazatel šance na výhru (eval bar) nad deskou. */
  showEvalBar: boolean;
  /** Taktický radar na desce: vypnuto / aktivní hrozby / hrozby + vidličky. */
  threatRadar: ThreatRadarMode;
  /** Turnajový režim: vypne rady, eval bar, radar i živého trenéra (rozbor zůstává po partii). */
  tournamentMode: boolean;
}

export const STRENGTH_LEVELS: { value: number; label: string; note: string }[] = [
  { value: 8, label: 'Začátečník', note: 'dělá chyby, dobré na první partie' },
  { value: 25, label: 'Spolužák', note: 'hraje rozumně, občas přehlédne hrozbu' },
  { value: 50, label: 'Turnajový hráč', note: 'krajský turnaj' },
  { value: 75, label: 'Silný hráč', note: 'grandfinále' },
  { value: 100, label: 'Plná síla', note: 'engine bez omezení' },
];

const isCoarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export const DEFAULT_SETTINGS: GameSettings = {
  opening: 'swap1',
  opener: 'user',
  strength: 25,
  liveCoach: true,
  reviewEvery: 5,
  thinkMs: 1000,
  clockMin: 0,
  confirmMoves: isCoarse,
  showEvalBar: true,
  threatRadar: 'threats',
  tournamentMode: false,
};

const KEY = 'pisqworky-trener:settings';

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    /* ignorovat */
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(s: GameSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignorovat */
  }
}

export const OPENING_LABEL: Record<OpeningRule, string> = {
  free: 'Volné (bez SWAPu)',
  swap1: 'SWAP 1 (oblastní turnaj)',
  swap2: 'SWAP 2 (krajský turnaj, grandfinále)',
};

export interface SavedGame {
  id: string;
  date: string;
  settings: GameSettings;
  moves: { x: number; y: number }[];
  userColor: Player;
  result: 'win' | 'loss' | 'draw' | 'unfinished';
  grades: Record<string, number>;
}

const GAMES_KEY = 'pisqworky-trener:games';

export function loadGames(): SavedGame[] {
  try {
    return JSON.parse(localStorage.getItem(GAMES_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function saveGame(g: SavedGame): void {
  try {
    const all = loadGames().filter((x) => x.id !== g.id);
    all.unshift(g);
    localStorage.setItem(GAMES_KEY, JSON.stringify(all.slice(0, 30)));
  } catch {
    /* ignorovat */
  }
}
