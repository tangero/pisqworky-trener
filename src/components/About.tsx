export function About() {
  return (
    <article className="guide">
      <h2>O aplikaci</h2>
      <p>
        Piškvorkový trenér pomáhá připravit se na turnaj <a href="https://pisqworky.cz">pIšQworky</a>: hraje se podle jeho
        pravidel (15 × 15, přesně pět, SWAP 1 a SWAP 2). Aplikace běží celá v prohlížeči, nic se neposílá na server a
        partie se ukládají jen do tohoto zařízení.
      </p>
      <h3>Jak hodnotí tahy</h3>
      <p>
        Pozice počítá engine <a href="https://github.com/dhbloo/rapfi">Rapfi</a>, jeden z nejsilnějších programů na
        piškvorky, přeložený do WebAssembly. U každého tahu porovná šanci na výhru s nejlepším tahem a podle ztráty dá
        známku. Vysvětlení (trojky, čtyřky, vidličky, zapomenuté blokování) skládá vlastní detektor vzorů. Engine se může
        mýlit, zvlášť při krátkém čase na rozbor; procenta ber jako orientační.
      </p>
      <h3>Zdrojový kód a licence</h3>
      <p>
        Zdrojový kód je veřejný na{' '}
        <a href="https://github.com/tangero/pisqworky-trener">github.com/tangero/pisqworky-trener</a> pod licencí GNU GPL
        3.0. Engine Rapfi (© Rapfi developers, GPL-3.0) je použit z commitu{' '}
        <a href="https://github.com/dhbloo/rapfi/tree/1387d11312190ec66665d361ff07a7c70221b78a">1387d11</a>, neuronová síť z{' '}
        <a href="https://github.com/dhbloo/rapfi-networks">rapfi-networks</a> (CC0). Postup sestavení je v souboru{' '}
        <code>engine/build.sh</code>.
      </p>
      <p className="muted">
        Aplikace není oficiální součástí soutěže pIšQworky ani spolku Student Cyber Games. Pravidla ověřuj v aktuálním
        řádu soutěže.
      </p>
    </article>
  );
}
