import { BoardView } from './BoardView';

/** Malý diagram s volně rozestavenými kameny. */
function Diagram({ xs, os, caption }: { xs: [number, number][]; os: [number, number][]; caption: string }) {
  const stones = [
    ...xs.map(([x, y]) => ({ pos: { x, y }, c: 1 as const })),
    ...os.map(([x, y]) => ({ pos: { x, y }, c: 2 as const })),
  ];
  return (
    <figure className="diagram">
      <div className="diagram-crop">
        <BoardView moves={[]} stones={stones} />
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function Guide() {
  return (
    <article className="guide">
      <h2>Jak hrát pIšQworky lépe</h2>

      <section>
        <h3>1. Pravidla turnaje (ročník 2026/27)</h3>
        <ul>
          <li>
            Hraje se na čtverečkovaném papíře na ploše <strong>15 × 15</strong> křížky a kolečky.
          </li>
          <li>
            Vyhrává <strong>přesně pět</strong> v řadě (vodorovně, svisle nebo šikmo). <strong>Šest a víc se nepočítá!</strong>{' '}
            Pětku přeškrtni.
          </li>
          <li>
            Zahájení: <strong>SWAP 1</strong> na oblastních turnajích, <strong>SWAP 2</strong> na krajských a v grandfinále.
          </li>
          <li>Čas: 10 min na duel (oblastní), 15 min (krajský), 8 + 8 min na šachových hodinách (grandfinále). Na tah máš zhruba 25 sekund.</li>
          <li>Partie = dva duely, v týmu ZŠ hrají 3 hráči, SŠ 5 hráčů. Výhra 2 body, remíza 1.</li>
        </ul>
        <p className="muted">
          Zdroj: <a href="https://pisqworky.cz/pravidla">oficiální pravidla pIšQworek</a>. Pravidla se mohou mezi ročníky měnit.
        </p>
      </section>

      <section>
        <h3>2. Slovníček vzorů</h3>
        <dl>
          <dt>Otevřená trojka</dt>
          <dd>Tři kameny v řadě s volnými konci (např. _ ✕ ✕ ✕ _). Příštím tahem z ní uděláš otevřenou čtyřku. Soupeř ji musí hned blokovat.</dd>
          <dt>Uzavřená trojka</dt>
          <dd>Trojka zablokovaná z jedné strany. Dá se z ní udělat jen obyčejná čtyřka – sama o sobě nehrozí.</dd>
          <dt>Čtyřka</dt>
          <dd>Čtyři kameny, kterým chybí jedno pole do pětky. Soupeř musí blokovat okamžitě.</dd>
          <dt>Otevřená čtyřka</dt>
          <dd>Čtyřka se dvěma vítěznými poli (_ ✕ ✕ ✕ ✕ _). Nedá se ubránit – je to výhra.</dd>
          <dt>Vidlička 4×3</dt>
          <dd>Jedním tahem vytvoříš čtyřku a zároveň otevřenou trojku. Soupeř blokuje čtyřku a z trojky pak uděláš otevřenou čtyřku.</dd>
          <dt>4×4 a 3×3</dt>
          <dd>Dvě čtyřky (nebo dvě otevřené trojky) naráz. V pIšQworkách jsou povolené a jsou to vítězné kombinace.</dd>
        </dl>
        <div className="diagrams">
          <Diagram xs={[[6, 7], [7, 7], [8, 7]]} os={[[7, 8]]} caption="Otevřená trojka ✕ – kolečko musí blokovat na jednom z konců." />
          <Diagram
            xs={[[4, 7], [5, 7], [6, 7], [7, 7], [7, 5], [7, 6]]}
            os={[[3, 7]]}
            caption="Vidlička 4×3: tah ✕ na H8 udělal čtyřku (vodorovně, hrozí I8) a otevřenou trojku (svisle)."
          />
        </div>
      </section>

      <section>
        <h3>3. Kontrolní seznam před každým tahem</h3>
        <ol className="checklist">
          <li>
            <strong>Můžu vyhrát?</strong> Mám někde čtyřku, kterou doplním na pětku?
          </li>
          <li>
            <strong>Hrozí soupeř pětkou?</strong> Má čtyřku? Pak ji blokuj – nic jiného nepomůže.
          </li>
          <li>
            <strong>Můžu udělat otevřenou čtyřku, 4×4 nebo 4×3?</strong> Pak vyhrávám.
          </li>
          <li>
            <strong>Má soupeř otevřenou trojku?</strong> Blokuj ji, nebo útoč čtyřkami, na které musí odpovídat (útok s tempem).
          </li>
          <li>
            <strong>Jinak stav:</strong> hraj tam, kde se ti protínají řady (dvě dvojky, dvojka a trojka) a zároveň
            kazíš soupeřovy řady.
          </li>
        </ol>
      </section>

      <section>
        <h3>4. Útok s tempem</h3>
        <p>
          Čtyřka je <em>vynucená</em> hrozba: soupeř musí blokovat a nemá čas na vlastní útok. Zkušení hráči proto
          vyhrávají sérií čtyřek (anglicky „VCF“ – victory by continuous fours), na jejímž konci vznikne vidlička. Hledej
          pozice, kde máš několik trojek a dvojek blízko sebe – tam se taková série často skrývá.
        </p>
        <p>
          Otevřená trojka je také hrozba, ale slabší: soupeř se může bránit i tak, že sám zahraje čtyřku. Když máš
          vlastní čtyřky, můžeš soupeřovu trojku chvíli ignorovat – jen si spočítej, že tvůj útok opravdu skončí výhrou.
        </p>
      </section>

      <section>
        <h3>5. Obrana</h3>
        <ul>
          <li>Otevřenou trojku blokuj na konci, který zároveň pomáhá tvým kamenům.</li>
          <li>Nečekej, až soupeř postaví trojku – rozbíjej jeho dvojky tam, kde se kříží.</li>
          <li>
            Pozor na pravidlo přesně pěti: řada ✕ ✕ ✕ ✕ _ ✕ není hrozba, doplnění by dalo šestku. Využij to v obraně i v
            útoku.
          </li>
        </ul>
      </section>

      <section>
        <h3>6. Zahájení SWAP</h3>
        <p>
          <strong>SWAP 1:</strong> zahajující položí tři kameny (dva křížky a kolečko), soupeř si vybere stranu, na tahu je
          pak kolečko. Když zahajuješ, stav <strong>vyrovnanou</strong> pozici – výhodnou pozici si soupeř vezme sám.
          Když volíš, vezmi stranu, která je lepší (vyzkoušej si to v Trenažéru SWAP).
        </p>
        <p>
          <strong>SWAP 2:</strong> soupeř má po třech kamenech ještě třetí možnost: přidat jedno kolečko a jeden křížek. Pak
          vybírá stranu zahajující. Přidání dvou kamenů se hodí, když si nejsi jistý, která strana je lepší – rozhodnutí
          tím přeneseš na soupeře.
        </p>
        <p>
          Dobrá rada pro začátek: <strong>vyber si 2–3 zahájení, která znáš</strong>, a natrénuj je. Ve hře proti počítači
          je pak opakovaně zkoušej za obě strany a v rozboru sleduj, kde ztrácíš procenta.
        </p>
      </section>

      <section>
        <h3>7. Na turnaji</h3>
        <ul>
          <li>Kresli symboly čitelně a do celého políčka – rozhodčí musí poznat, co je kde.</li>
          <li>Hlídej čas: když přemýšlíš déle než 25 s, rozhodčí tě může napomenout.</li>
          <li>Pětku přeškrtni a zkontroluj, že je to opravdu přesně pět.</li>
          <li>Po partii si zapamatuj nebo zapiš, kde jsi prohrál – a doma si pozici rozeber tady.</li>
        </ul>
      </section>
    </article>
  );
}
