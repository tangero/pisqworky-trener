# Piškvorkový trenér

Webová aplikace, která učí hrát piškvorky podle pravidel školního turnaje [pIšQworky](https://pisqworky.cz)
(spolek Student Cyber Games): plocha 15 × 15, vyhrává **přesně pět**, zahájení **SWAP 1** a **SWAP 2**.
Je určená začátečníkům, kteří se chtějí připravit na turnaj.

## Co umí

- **Hra proti počítači** s pěti úrovněmi síly a s turnajovým zahájením SWAP 1, SWAP 2 nebo volným.
- **Trenér během hry:** každý tah dostane známku (★ nejlepší, !! výborný, ✓ dobrý, ?! nepřesnost, ? chyba, ?? hrubá chyba)
  a vysvětlení: co tah vytvořil (trojka, čtyřka, vidlička 4×3 …), co soupeři vzal, který tah byl lepší a proč.
- **Průběžný rozbor** po 3, 5 nebo 10 tazích: přehled známek a nejhorší tah s vysvětlením.
- **Rozbor partie** po skončení: graf šance na výhru, krokování tahů, doporučený tah a očekávané pokračování.
- **Rada** na požádání (nejdřív kontroluje pětky a čtyřky, pak doporučení enginu).
- **Hodnocení zahájení:** při SWAPu řekne, jak vyrovnané zahájení hráč postavil, jaký třetí kámen by byl
  vyrovnanější, a jestli si vybral lepší stranu.
- **Trenažér SWAP:** „Postav zahájení“ a „Vyber stranu“ s počítáním úspěšnosti.
- **Příručka „Jak na to“:** pravidla turnaje, slovníček vzorů, kontrolní seznam před tahem, obrana, SWAP.
- Šachové hodiny (5 nebo 8 minut), potvrzování tahu druhým ťuknutím na mobilu, historie partií v zařízení.

Vše běží v prohlížeči, žádný server ani účet. Engine se při první návštěvě stáhne (asi 11 MB) a pak je v cache.

## Jak to funguje

- Pozice počítá engine [Rapfi](https://github.com/dhbloo/rapfi) (GPL-3.0) přeložený do WebAssembly, s neuronovou sítí
  `mix9svqstandard_bs15` z [rapfi-networks](https://github.com/dhbloo/rapfi-networks) (CC0) pro pravidlo „přesně pět“.
  Běží v jednom vlákně ve Web Workeru, takže nepotřebuje speciální hlavičky (COOP/COEP).
- Známka tahu = ztráta šance na výhru proti nejlepšímu tahu (`src/game/coach.ts`).
- Vysvětlení skládá vlastní detektor vzorů (`src/game/patterns.ts`), který respektuje pravidlo přesně pěti
  (šestka nevyhrává, „čtyřka“ vedoucí na šestku není hrozba).

## Vývoj

```bash
npm install
npm run dev        # vývojový server
npm test           # jednotkové testy (Vitest)
npm run build      # produkční build do dist/
```

Sestavený engine je v `public/engine/` a je součástí repozitáře. Znovu ho sestavíš takto
(potřebuješ Emscripten a CMake, na macOS `brew install cmake emscripten`):

```bash
npm run build:engine
```

Skript `engine/build.sh` stáhne přesně určený commit Rapfi a sítí, použije konfiguraci `engine/config.toml`
a přeloží jednovláknovou verzi se SIMD.

## Nasazení na Cloudflare

Aplikace je statický web pro Cloudflare Workers (static assets), konfigurace je ve `wrangler.jsonc`:

```bash
npm run build
npx wrangler deploy
```

## Licence

GNU GPL 3.0 (viz `LICENSE`), stejně jako engine Rapfi. Aplikace není oficiální součástí soutěže pIšQworky.
