# Školička: plán lekcí a úloh

Stav k 7. 12. 2026. Školička je nová záložka s krokovanými lekcemi a úlohami „najdi tah“ pro začátečníka, který se chystá na turnaj pIšQworky (15×15, přesně pět, SWAP 1 a SWAP 2).

## Licence externích materiálů

Licence (svolení) k převzatým materiálům vyřizuje autor projektu sám. Plán proto počítá s tím, že převezmeme obsah z níže uvedených zdrojů. Dokud svolení pro konkrétní zdroj nepřijde, data z něj neslučujeme do `main`.

U každého převzatého souboru:
- uvedeme zdroj a podmínky svolení v `docs/zdroje.md`;
- v aplikaci ho podepíšeme (odkaz na zdroj pod lekcí nebo úlohou).

## Zdroje a jak je použijeme

| Zdroj | Co převezmeme | Úprava pro nás | Stav svolení |
|---|---|---|---|
| **VCPR** (vcpr.cz, Výukové centrum ČFPR) | Úlohy pro začátečníky a gomoku (přes 850, formát řešení `f8` / `d4,e7`), „Surewiny“, lekce útočení, rozbory zahájení | Převod do našeho JSON. Ke každé úloze kontrola v Rapfi s pravidlem přesně pět. Vyřadíme úlohy postavené na renju faulech (lekce 13 a 14). | čeká (kontakt info@vcpr.cz) |
| **pisqworky.cz** (Students Can Grow) | Pravidla 2026 (PDF), výklad SWAP a SWAP 2, materiály pro školy | Citace a výňatky v lekcích o pravidlech a SWAPu | čeká |
| **ČFPR** (piskvorky.cz) | Oficiální pravidla gomoku, úloha dne, terminologie | Slovníček a úlohy dne jako bonusová sada | čeká |
| **Gomocup** (gomocup.org, výsledky 2025, složky Standard) | Asi 2 900 partií AI proti AI v `.psq` na 15×15 s přesně pěti | Surovina pro automatický generátor úloh (viz níže). Do repa ukládáme jen vybrané pozice. | čeká |
| **Shiina18/renju-puzzles** (GPL-3.0, partie z RenjuNet) | Asi 2 800 pozic z turnajových partií | Každou pozici znovu vyřešit Rapfi s pravidlem přesně pět a nechat jen ty, které platí i bez renju faulů | GPL je kompatibilní, svolení RenjuNet čeká |
| **„Renju for beginners“** (Nosovsky, Sokolsky) a **rarepike.com/five** | Osnova taktiky: VCF, VCT, obrana, „umění pauzy“, typické chyby | Volný překlad pasáží do lekcí 5–8, upravený na pravidlo přesně pět | čeká |
| **yjx-gomoku-tutorial** | Vzor ovládání krokovaných lekcí a cvičení | Inspirace pro UX, obsah nepřebíráme (je pro freestyle) | není potřeba |
| **YouTube** (Piskoklub, GomokuTV) | Výuková videa | Odkaz „Chceš víc?“ na konci lekce, případně vložené video | není potřeba (jen odkaz) |

## Osnova (10 lekcí)

1. Dvojka a stavba řady (proč hrát ke středu a ke svým kamenům).
2. Otevřená a uzavřená trojka, kdy a kde blokovat.
3. Čtyřka a útok s tempem.
4. Vidlička 4×3.
5. Vidlička 4×4 a 3×3 (v pIšQworkách jsou povolené).
6. VCF: výhra samými čtyřkami. Motivace z pravidel 2026, bod 3.3.6: po vypršení času je remíza, pokud hráč neprokáže vynucenou výhru.
7. VCT: výhra hrozbami (trojky a čtyřky).
8. Obrana: kdy neblokovat a protiútokem vzít tempo.
9. Přesně pět: šestka nevyhrává, falešná čtyřka.
10. SWAP 1 a SWAP 2 (vazba na knihovnu zahájení a trenažér) a hra s hodinami.
    - Podle pravidel 2026 smí zahajující ve SWAP 1 položit 2 křížky a 1 kolečko, nebo 2 kolečka a 1 křížek.
    - Aplikace teď umí jen variantu křížek–kolečko–křížek. Doplnit jako samostatný úkol.

Každá lekce: 3–6 krokovaných ukázek a 5–10 úloh. Úlohy bereme nejdřív z VCPR, chybějící doplní generátor.

## Formát dat

Statické JSON soubory v `src/school/lessons/*.json`:

```json
{
  "id": "vcf-1",
  "title": "VCF: výhra samými čtyřkami",
  "source": { "name": "VCPR", "url": "https://www.vcpr.cz/...", "license": "se svolením" },
  "steps": [
    { "moves": "h8i9h9i8h10", "text": "…", "highlight": ["h11", "h7"], "arrows": [["h8", "h11"]] }
  ],
  "puzzles": [
    { "moves": "h8i9…", "toMove": "x", "solution": ["h11", "h7"], "hint": "Hledej čtyřku…", "explanation": "…" }
  ]
}
```

- Pozice se zapisují řetězcem tahů (sloupec a–o, řádek 1–15). Je to formát VCPR, Shiina18 i Gomocalc, takže import je jednoduchý.
- Odpověď se ověřuje proti `solution`.
- Když hráč najde jiný tah, zeptáme se enginu v prohlížeči, jestli jde také o vynucenou výhru. Engine v hodnocení hlásí `+M<n>`.

## Generátor úloh (offline skript)

1. Nativní build Rapfi s `RULE 1` (přesně pět).
2. Projde pozice z partií Gomocupu (Standard), z renju-puzzles a z partií proti enginu.
3. Vybere pozice, kde Rapfi hlásí vynucenou výhru `+M` v malé hloubce a vítězný první tah je jediný.
4. Řešení (PV) uloží jako `solution`. Typ (VCF, VCT, vidlička) určí náš detektor vzorů `src/game/patterns.ts`.
5. Kvůli spolehlivosti přidáme vlastní malý řešič VCF v TypeScriptu (jen čtyřky, pravidlo přesně pět). Úloha projde, jen když ji potvrdí oba.

## Pořadí prací

1. Komponenta lekce: krokování, šipky, úloha s ověřením. Použije stávající `BoardView`.
2. Lekce 1–4 s ručně připravenými úlohami, aby si to syn vyzkoušel.
3. Import úloh z VCPR po získání svolení.
4. Lekce 5–10 a generátor úloh.
5. Varianta SWAP 1 se 2 kolečky a 1 křížkem.
