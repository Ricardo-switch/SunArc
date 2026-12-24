/*
 * SunArc op je telefoon, als losse app (schets, 24 december 2026).
 *
 * De plek: op de wand een eigen vak bij Instellingen, App en bewoners; op de telefoon bij Profiel, Op je startscherm.
 * Niet bij Extra's: dat gaat over wat het huis doet, dit over jouw telefoon.
 *
 * SunArc staat dan op het adres van Home Assistant zelf, met /sunarc erachter. Zo werkt het met elk veilig adres dat
 * het huis al heeft: Nabu Casa, Tailscale met https of een eigen adres. De weg is altijd dezelfde drie stukken: in Home
 * Assistant, een veilig adres, op je telefoon. Wat al klaar is, slaat SunArc over.
 *
 * Iemand toevoegen (Bewoners) krijgt dezelfde opzet, met de drie kaarten van Inrichten (bewoner, scherm of gast) en als
 * laatste stap dezelfde code. Zo is er één weg voor een telefoon, van wie hij ook is.
 *
 * Standen (#): erbij, erbij-wat, erbij-thuis, erbij-tel, waar, begin, geen, nabu, delen (Tailscale zonder https), klaar-nabu, klaar-tailscale.
 */
'use strict';

const losseApp = (() => {
  const tel = document.body.classList.contains('is-tel');
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const vink = I('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
  const min = I('<path d="M6 12h12"/>');
  const slot = I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
  const deel = I('<path d="M12 15V4M8 7.5 12 3.5l4 4"/><path d="M7 11H5.5v9h13v-9H17"/>');
  const plus = I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>');
  const ICOON = '../../frontend/kit/icoon.svg';
  const ADRES = { nabu: 'https://jouwhuis.ui.nabu.casa/sunarc', tailscale: 'https://homeassistant.jouwnet.ts.net/sunarc' };
  const KEUZES = [['waar', 'Waar het staat'], ['begin', 'Eerste keer'], ['geen', 'Geen veilig adres'], ['delen', 'Tailscale zonder https'], ['klaar-nabu', 'Nabu Casa'], ['klaar-tailscale', 'Tailscale'], ['erbij', 'Iemand toevoegen']];
  const ERBIJ = ['erbij', 'erbij-wat', 'erbij-thuis', 'erbij-tel'];
  /** De stappen van wie erbij komt: een scherm gaat nooit weg, en zonder account valt er niets te kiezen of in te loggen. */
  const wegVan = () => (mens === 'oppas' ? ['erbij', 'erbij-thuis'] : soort === 'scherm' && stand !== 'erbij-wat' && stand !== 'erbij' ? ['erbij', 'erbij-wat', 'erbij-tel'] : ERBIJ);
  const STAPNAAM = { erbij: 'Wie het is', 'erbij-wat': 'Wat het wordt', 'erbij-thuis': 'Thuis of weg', 'erbij-tel': 'Op de telefoon' };
  /** Wie erbij komt: de accounts uit Home Assistant die SunArc nog niet kent, met wat het waarschijnlijk is. */
  const MENS = {
    els: { naam: 'Els', waarom: 'Els heeft een persoon in Home Assistant, en woont hier dus waarschijnlijk.', voorstel: 'bewoner', kleur: '#aab6c6' },
    tablet: { naam: 'Tablet hal', waarom: 'Dit account mag alleen thuis inloggen, zoals de meeste tablets.', voorstel: 'scherm', kleur: '#ffd08a' },
    oppas: { naam: 'Oppas', kleur: '#c9b6ff', zonder: true },
  };
  /** Wat Home Assistant al volgt, per soort: via de app op de telefoon, of via de router. */
  const VOLGT = { telefoon: [['Telefoon van Els', 'nu thuis']], wifi: [['iPhone-Els', 'nu op de wifi'], ['Galaxy-S23', 'niet op de wifi']] };
  const SOORT = {
    bewoner: ['Bewoner', 'Woont hier', 'beelden/tw-tel-els.jpg'],
    scherm: ['Scherm', 'Een tablet aan de wand', 'beelden/tw-wand-beide.jpg'],
    gast: ['Gast', 'Komt langs', 'beelden/tw-tel-els.jpg'],
  };
  const HEEFT = [['Eigen temperatuur', 'Geen eigen temperatuur', ['bewoner']], ['Eigen kaarten en meldingen', 'Geen eigen kaarten', ['bewoner']], ['Telt als iemand thuis', 'Telt niet als iemand thuis', ['bewoner', 'gast']]];
  let mens = 'els';
  let soort = 'bewoner';
  let uitleg = null;
  /** Waaraan het huis ziet dat diegene thuis is: telefoon, wifi of niets. */
  let volgt = 'telefoon';

  let stand = 'waar';
  /** De stap die openstaat bij een lijst met stappen, en of je op een iPhone kijkt. */
  let open = 0;
  let iphone = false;
  let vol = null;
  let code = false;

  const qr = (adres) => {
    const q = window.qrcode(0, 'M');
    q.addData(adres);
    q.make();
    return `<div class="la-qr" role="img" aria-label="Code met het adres van SunArc">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>`;
  };
  const pad = (...delen) => `<div class="la-pad">${delen.map((d) => `<span>${d}</span>`).join('›')}</div>`;
  const vul = (paren) => `<dl class="la-vul">${paren.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;

  /** De weg in drieën; `nu` is het stuk waar je bent. Op de wand staat hij links, als de lijst van een groep. */
  const weg = (nu, namen = ['In Home Assistant', 'Een veilig adres', 'Op je telefoon']) => !tel ? '' : `<ol class="la-weg">${namen.map((w, i) => `<li class="${i < nu ? 'af' : i === nu ? 'nu' : ''}"><span class="la-nr">${i < nu ? vink : i + 1}</span>${w}</li>`).join('')}</ol>`;

  const STAPPEN = {
    begin: [
      ['SunArc klaarzetten', '<p>SunArc zet een klein onderdeel in Home Assistant. Dat hoeft één keer, en alleen een beheerder kan het.</p>', 'Klaarzetten'],
      ['Home Assistant opnieuw starten', '<p>Home Assistant is dan een paar minuten weg. Kies een moment waarop dat uitkomt.</p>', 'Opnieuw starten'],
      ['SunArc toevoegen', `<p>Home Assistant heeft SunArc nu gevonden. Tik daar op <b>Toevoegen</b>.</p>${pad('Instellingen', 'Apparaten en diensten', 'SunArc')}`, 'Open Home Assistant'],
    ],
    nabu: [
      ['Home Assistant Cloud nemen', `<p>Dit is het abonnement van Nabu Casa. Je maakt een account in Home Assistant.</p>${pad('Instellingen', 'Home Assistant Cloud')}`, 'Open Home Assistant'],
      ['Toegang op afstand aanzetten', '<p>Op dezelfde pagina zet je <b>Toegang op afstand</b> aan. Het adres neemt SunArc vanzelf over.</p>', 'Open Home Assistant'],
    ],
    delen: [
      ['Https aanzetten in Tailscale', `<p>Open de website van Tailscale en log in. Onderaan de bladzijde DNS tik je op <b>Enable HTTPS</b>.</p>${pad('login.tailscale.com', 'DNS', 'HTTPS Certificates')}`, 'Open Tailscale'],
      ['Home Assistant laat Tailscale door', `<p>Vul dit in, sla op en start Home Assistant opnieuw.</p>${pad('Instellingen', 'Systeem', 'Netwerk', 'HTTP-server', 'Reverse proxy')}${vul([['Trust X-Forwarded-For', 'aan'], ['Trusted proxies', '127.0.0.1']])}`, 'Open Home Assistant'],
      ['Tailscale geeft Home Assistant een adres', `<p>Kies <b>serve</b>, nooit funnel: dan blijft je huis alleen voor je eigen telefoons.</p>${pad('Instellingen', 'Apps', 'Tailscale', 'Configuratie')}${vul([['share_homeassistant', 'serve']])}`, 'Open Home Assistant'],
    ],
  };
  /** Op de wand: deze stappen vragen inloggen en typen. */
  const computer = () => (tel ? '' : ' Dit gaat het makkelijkst op je computer of telefoon.');
  const VERDER = { begin: 'geen', nabu: 'klaar-nabu', delen: 'klaar-tailscale' };

  function stappen(wat) {
    const lijst = STAPPEN[wat];
    return `<ol class="la-stappen">${lijst.map(([naam, uitleg, knop], i) => {
      const af = i < open;
      const nu = i === open;
      const wacht = wat !== 'begin' || i === 2;
      return `<li class="la-stap ${af ? 'af' : nu ? 'open nu' : ''}"><button type="button" data-stap="${i}" aria-expanded="${nu}"><span class="la-nr">${af ? vink : i + 1}</span>${naam}<span class="hoe">${af ? 'Klaar' : ''}</span></button>
        ${nu ? `<div class="in">${uitleg}<div class="la-knoppen"><button type="button" class="knop ${wacht ? '' : 'knop-licht'}" data-volgende>${knop}</button>${wacht ? '<span class="la-kijkt"><i></i>SunArc kijkt of het gelukt is</span>' : ''}</div></div>` : ''}</li>`;
    }).join('')}</ol>`;
  }

  const startscherm = (groot) => `<div class="la-scherm"><div class="uur">09:41</div><div class="la-apps">${groot
    ? `${'<i></i>'.repeat(5)}<button type="button" class="wij" data-app><img src="${ICOON}" alt="">SunArc</button>${'<i></i>'.repeat(6)}`
    : `<i></i><i></i><span class="wij"><img src="${ICOON}" alt="">SunArc</span>${'<i></i>'.repeat(6)}`}</div></div>`;

  /** De losse app ziet niet waar je bent: de locatie en de meldingen blijven van de app van Home Assistant. */
  const houdHA = '<p class="la-let"><span class="stip"></span><span><b>Laat de app van Home Assistant staan.</b> Daarmee ziet het huis of je thuis bent, en komen je meldingen. Openen hoeft niet meer.</span></p>';

  function klaar(via) {
    const adres = ADRES[via];
    const kaal = adres.replace('https://', '');
    const nabu = via === 'nabu';
    const adresRij = `<div class="la-adres"><span class="stip"></span><div><b>${kaal}</b><span>${nabu ? 'Via Nabu Casa. Werkt thuis en onderweg.' : 'Via Tailscale. Werkt thuis en onderweg.'}</span></div><button type="button" class="knop" data-kopieer="${adres}">Kopieer</button></div>`;
    const let_ = `${houdHA}${nabu ? '' : '<p class="la-let"><span class="stip"></span>Zet Tailscale op elke telefoon die SunArc gebruikt, en laat het aanstaan. Het is een gratis app.</p>'}`;
    if (tel) {
      return `<p class="la-lead">Een eigen icoon, zonder Home Assistant eromheen. Je logt in met je gewone account.</p>
        ${weg(2)}
        <button type="button" class="knop knop-licht la-knop" data-browser>${iphone ? 'Open in Safari' : 'Open in Chrome'}</button>
        <p class="mini geen-marge">Vanuit de app van Home Assistant kan het niet, daarom opent SunArc je browser. Daar is het nog één tik.</p>
        ${let_}
        <div class="la-huisgenoot"><b>Voor iemand die er al bij is</b>${code ? qr(adres) : ''}
          <div class="la-knoppen"><button type="button" class="knop" data-code>${code ? 'Verberg de code' : 'Laat de code zien'}</button><button type="button" class="knop" data-kopieer="${adres}">Kopieer de link</button><button type="button" class="knop" data-kies="erbij">Iemand toevoegen</button></div>
          <p class="mini geen-marge">Iedereen logt in met zijn eigen account van Home Assistant.</p></div>`;
    }
    return `<p class="la-lead">Een eigen icoon op je telefoon, zonder Home Assistant eromheen.</p>
      ${weg(2)}
      <div class="la-klaar"><div class="la-code">${qr(adres)}</div>
        <ol class="la-doe">
          <li><span class="la-nr">1</span><b>Richt de camera op de code</b><span>De bladzijde van SunArc opent op je telefoon.</span></li>
          <li><span class="la-nr">2</span><b>Zet op je startscherm</b><span>SunArc laat zien waar je tikt, op Android en iPhone.</span></li>
          <li><span class="la-nr">3</span><b>Open SunArc en log in</b><span>Eén keer, met je gewone account van Home Assistant.</span></li>
        </ol>
        <div class="la-foon">${startscherm(false)}</div></div>
      ${let_}${adresRij}`;
  }

  /* ------------------------------------------------------ iemand toevoegen */

  const gezicht = (id) => `<i class="tw-g" style="--k: ${MENS[id].kleur}">${id === 'tablet' ? I('<rect x="3" y="5" width="18" height="13" rx="2.5"/>') : MENS[id].naam[0]}</i>`;
  function erbij() {
    const m = MENS[mens];
    if (stand === 'erbij') {
      const extra = (k, teken, naam, zin, meer) => `<button type="button" class="tw-rijtje" data-uitleg="${k}" aria-expanded="${uitleg === k}"><i class="tw-g la-kaal">${teken}</i><span><b>${naam}</b><em>${zin}</em></span></button>${uitleg === k ? `<div class="la-meer">${meer}</div>` : ''}`;
      return `<p class="la-lead">Deze accounts staan in Home Assistant en zijn nog niet gekozen.</p>${wegErbij()}
        <div class="la-rijen">${Object.keys(MENS).filter((id) => !MENS[id].zonder).map((id) => `<button type="button" class="tw-rijtje la-mens" data-mens="${id}">${gezicht(id)}<span><b>${MENS[id].naam}</b><em class="mist">Nog kiezen</em></span><i class="la-pijl">›</i></button>`).join('')}</div>
        <h3 class="la-tussen">Staat diegene er niet bij?</h3>
        <div class="la-rijen">${extra('nieuw', '+', 'Een account maken', 'In Home Assistant, daarna staat de naam hier', `${pad('Instellingen', 'Personen', 'Persoon toevoegen')}<p>Zet <b>Mag inloggen</b> aan. SunArc ziet het nieuwe account vanzelf.</p>`)}<button type="button" class="tw-rijtje la-mens" data-mens="oppas"><i class="tw-g la-kaal">${I('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>')}</i><span><b>Zonder account</b><em>Bijvoorbeeld de oppas, en dan altijd gast</em></span><i class="la-pijl">›</i></button></div>`;
    }
    if (stand === 'erbij-wat') {
      const kaart = (s) => `<button type="button" class="la-wat ${m.voorstel === s ? 'voorstel' : ''}" data-wordt="${s}"><span class="beeld ${s}"><img src="${SOORT[s][2]}" alt=""></span><span class="tekst"><b>${SOORT[s][0]}${m.voorstel === s ? ' <em>Voorstel</em>' : ''}</b><strong>${SOORT[s][1]}</strong><span class="heeft">${HEEFT.map(([wel, niet, wie]) => `<span class="${wie.includes(s) ? 'wel' : 'niet'}">${wie.includes(s) ? vink : min}${wie.includes(s) ? wel : niet}</span>`).join('')}</span></span></button>`;
      return `<div class="la-wie">${gezicht(mens)}<p>${m.waarom}</p></div>${wegErbij()}<div class="la-watten">${['bewoner', 'scherm', 'gast'].map(kaart).join('')}</div>`;
    }
    if (stand === 'erbij-thuis') {
      const bron = (k) => VOLGT[k].map(([naam, nu]) => `<button type="button" class="la-bron" data-volgt="${k}"><span><b>${naam}</b><small>${nu}</small></span><i class="la-pijl">›</i></button>`).join('');
      const kaart = (k, naam, voor, punten) => `<section class="la-kaart la-vast"><h3>${naam}</h3><span class="voor">${voor}</span><ul>${punten.map(([goed, z]) => `<li class="${goed ? '' : 'min'}">${goed ? vink : min}<span>${z}</span></li>`).join('')}</ul><div class="la-bronnen"><small>Kies de telefoon van ${m.naam}</small>${bron(k)}</div></section>`;
      return `<div class="la-wie">${gezicht(mens)}<p>${mens === 'oppas' ? '<b>Oppas</b> krijgt geen eigen account, en is dan gast.' : `${m.naam} is nu <b>${SOORT[soort][0].toLowerCase()}</b>.`} Kies waaraan het huis ziet dat ${m.naam} thuis is.</p></div>${wegErbij()}
        <div class="la-keus">${kaart('telefoon', 'Met de app', 'De app van Home Assistant op de telefoon', [[1, 'Weet het snel als iemand weggaat of thuiskomt'], [1, 'Ook meldingen op de telefoon'], [0, 'De locatie moet op Altijd staan']])}
        ${kaart('wifi', 'Met de wifi', 'De router ziet of de telefoon thuis is', [[1, 'Niets nodig op de telefoon'], [0, 'Een telefoon in rust kan even weg lijken'], [0, 'Geen meldingen op de telefoon']])}</div>
        <p class="mini geen-marge">Staat de telefoon er niet bij? Log op die telefoon in bij de app van Home Assistant, of voeg je router toe in Home Assistant. Daarna staat hij hier vanzelf.</p>
        <div class="la-knoppen"><button type="button" class="knop" data-volgt="niets">Later kiezen</button></div>`;
    }
    const scherm = soort === 'scherm';
    const doe = scherm
      ? [['Richt de camera van de tablet op de code', 'Of typ het adres eronder over.'], ['Log in als Tablet hal', 'Niet met je eigen naam: dan groet hij alleen jou.'], ['Klaar', 'De wand groet voortaan wie er thuis is.']]
      : [[`Laat ${m.naam} de code scannen`, 'De bladzijde van SunArc opent op de telefoon.'], ['Zet op het startscherm', 'SunArc laat zien waar je tikt, op Android en iPhone.'], ['Open SunArc en log in', `Met het account van ${m.naam} in Home Assistant.`]];
    const na = scherm ? '' : volgt === 'telefoon' ? `<b>Laat de app van Home Assistant op de telefoon staan.</b> Daaraan ziet het huis of ${m.naam} thuis is, en daarmee komen de meldingen.` : volgt === 'wifi' ? `Het huis ziet aan de wifi of ${m.naam} thuis is. <b>Toch meldingen op de telefoon?</b> Zet dan de app van Home Assistant erbij.` : `<b>Het huis weet nog niet wanneer ${m.naam} thuis is.</b> Kies later een telefoon bij Bewoners.${soort === 'gast' ? ' Tot dan bedient een gast geen lampen.' : ''}`;
    const adres = ADRES.nabu;
    return `<div class="la-wie">${gezicht(mens)}<p>${m.naam} is nu <b>${SOORT[soort][0].toLowerCase()}</b>. Veranderen kan altijd bij Bewoners.</p></div>${wegErbij()}
      <div class="la-klaar"><div class="la-code">${qr(adres)}</div><ol class="la-doe">${doe.map(([a, b], i) => `<li><span class="la-nr">${i + 1}</span><b>${a}</b><span>${b}</span></li>`).join('')}</ol>${tel ? '' : `<div class="${scherm ? 'la-tablet' : 'la-foon'}">${scherm ? '<img src="beelden/tw-wand-beide.jpg" alt="">' : startscherm(false)}</div>`}</div>
      ${na ? `<p class="la-let"><span class="stip"></span><span>${na}</span></p>` : ''}
      <div class="la-adres"><span class="stip"></span><div><b>${adres.replace('https://', '').replace('/sunarc', '<wbr>/sunarc')}</b><span>Of stuur de link.</span></div><button type="button" class="knop" data-kopieer="${adres}">Kopieer</button></div>
      <div class="la-knoppen"><button type="button" class="knop knop-licht" data-kies="erbij">Klaar</button></div>`;
  }
  const namen = () => wegVan().map((k) => (k === 'erbij-tel' && soort === 'scherm' ? 'Op de tablet' : STAPNAAM[k]));
  const wegErbij = () => weg(wegVan().indexOf(stand), namen());

  function inhoud() {
    if (ERBIJ.includes(stand)) return erbij();
    if (stand === 'begin') {
      return `<p class="la-lead">Een eigen icoon op je telefoon, zonder Home Assistant eromheen. Dit deel doe je één keer voor het hele huis.</p>${weg(0)}${stappen('begin')}`;
    }
    if (stand === 'geen') {
      return `<p class="la-lead">Een telefoon zet SunArc alleen op het startscherm via een veilig adres. Dit huis heeft er nog geen. Kies wat bij je past.</p>${weg(1)}
      <div class="la-keus">
        <button type="button" class="la-kaart" data-kies="nabu"><h3>Nabu Casa</h3><span class="voor">Het minste werk</span><ul><li>${vink}<span>Twee stappen, in Home Assistant zelf</span></li><li>${vink}<span>Niets extra op je telefoon</span></li><li>${vink}<span>Werkt overal, thuis en onderweg</span></li><li class="min">${min}<span>Een betaald abonnement</span></li></ul><span class="knop knop-licht">Kies Nabu Casa</span></button>
        <button type="button" class="la-kaart" data-kies="delen"><h3>Tailscale</h3><span class="voor">Gratis</span><ul><li>${vink}<span>Alleen je eigen telefoons kunnen erbij</span></li><li>${vink}<span>Geen abonnement</span></li><li class="min">${min}<span>Drie stappen op drie plekken</span></li><li class="min">${min}<span>Tailscale blijft aan op elke telefoon</span></li></ul><span class="knop">Kies Tailscale</span></button>
      </div>
      <p class="mini geen-marge">Heb je al een ander adres dat met https begint? Zet het in Home Assistant bij Instellingen, Systeem, Netwerk. SunArc gebruikt het dan vanzelf.</p>`;
    }
    if (stand === 'nabu') return `<p class="la-lead">Nabu Casa geeft je Home Assistant een veilig adres. SunArc gebruikt hetzelfde adres.${computer()}</p>${weg(1)}${stappen('nabu')}<div class="la-knoppen"><button type="button" class="knop" data-kies="geen">Toch iets anders kiezen</button></div>`;
    if (stand === 'delen') return `<p class="la-lead">Tailscale draait al in dit huis. Er is alleen nog een veilig adres nodig, daarna gaat het vanzelf.${computer()}</p>${weg(1)}${stappen('delen')}<div class="la-knoppen"><button type="button" class="knop" data-kies="geen">Toch iets anders kiezen</button></div>`;
    return klaar(stand === 'klaar-nabu' ? 'nabu' : 'tailscale');
  }
  const plaats = () => (stand === 'begin' ? 0 : stand.startsWith('klaar') ? 2 : 1);
  const vakken = (lijst) => lijst.map(([a, b, nieuw]) => `<${nieuw ? `button type="button" data-kies="${nieuw}"` : 'span'} class="la-vak ${nieuw ? 'nieuw' : ''}"><b>${a}</b><small>${b}</small><i>›</i></${nieuw ? 'button' : 'span'}>`).join('');
  /** Waar het staat: het lege vak bij App en bewoners, en op de telefoon de regel die er al is. */
  function waar() {
    if (tel) {
      const rij = (ik, a, b, nieuw) => `<${nieuw ? 'button type="button" data-kies="klaar-nabu"' : 'span'} class="la-rij ${nieuw ? 'nieuw' : ''}"><span class="ik">${window.iconen.svg(ik)}</span><span><b>${a}</b><small>${b}</small></span><i>›</i></${nieuw ? 'button' : 'span'}>`;
      return `<a class="terugje">‹ Instellingen</a><h1 class="kop-1 la-kop">Profiel</h1>
        <section class="glas la-groep"><h2>Dit apparaat</h2>${rij('telefoon', 'Op je startscherm', 'SunArc met een eigen icoon', true)}</section>
        <section class="glas la-groep"><h2>Hoe de app eruitziet</h2>${rij('kleur', 'Thema en kleur', 'Donker · lucht')}${rij('weergave', 'Weergave', 'Uitgebreid')}${rij('letters', 'Grotere letters', 'uit')}</section>
        <section class="glas la-groep"><h2>Scherm</h2>${rij('aod', 'Always-on display', 'aan, na 5 min')}${rij('uit', 'Scherm uit', '23:00–07:00')}</section>`;
    }
    const kaart = (ik, a, b, lijst) => `<section class="glas la-blok"><header><span class="ik">${window.iconen.svg(ik)}</span><div><h2>${a}</h2><p>${b}</p></div></header><div>${vakken(lijst)}</div></section>`;
    return `<div><h1 class="kop-1">Instellingen</h1><p class="la-lead" style="margin-top: 6px">Alles van je huis op één plek.</p></div>
      <div class="la-blokken">
      ${kaart('thuis', 'Je huis', 'Vorm, etages, kamers, daken en waar elk apparaat staat.', [['Vorm van het huis', '3D-kaart van Nederland'], ['Etages en kamers', '3 etages, 11 kamers'], ['Waar elk apparaat staat', '24, alle met een plek']])}
      ${kaart('klimaat', 'Klimaat', 'Welke temperatuur je wilt, en wat daarvoor zorgt.', [['Temperatuur per kamer', '5 kamers doen mee'], ['Dagdelen', '7:00 tot 22:00'], ['Voorrang', 'woonkamer eerst'], ['Meten en regeling', '1 met eigen thermostaat'], ['Verwarming', 'cv-ketel']])}
      ${kaart('zon', 'Energie', 'Panelen, wie de zon krijgt en je aansluiting.', [['Zonnepanelen', '12 panelen'], ['De zon verdelen', '4 in de lijst'], ['Aansluiting', '1 × 35 A'], ['Meters', 'slimme meter'], ['Contract en prijzen', 'vast']])}
      ${kaart('persoon', 'App en bewoners', 'Wie hier woont, je telefoon, en wat de app verder doet.', [['Bewoners en inloggen', 'Noa en Sam, iemand toevoegen', 'erbij'], ['SunArc op je telefoon', 'met een eigen icoon', 'klaar-nabu'], ['Assistent', 'vaste antwoorden'], ['Extra’s', '5 van de 5 aan'], ['Je gegevens', '64 dagen bewaard'], ['Versie', '0.327.0']])}</div>`;
  }

  /** De bladzijde achter /sunarc zoals de telefoon hem in de browser opent, en daarna het startscherm. */
  function volHtml() {
    const kaal = ADRES[stand === 'klaar-tailscale' ? 'tailscale' : 'nabu'].replace('https://', '');
    if (vol === 'thuis') return startscherm(true);
    const balk = `<div class="la-browser">${slot}<span>${kaal}</span></div>`;
    if (vol === 'log') {
      return `<div class="la-welkom"><img src="${ICOON}" alt=""><h1>Welkom</h1><p>Log één keer in met je gewone account van Home Assistant.</p><button type="button" class="knop knop-licht" data-app>Inloggen</button></div>`;
    }
    return `${balk}<div class="la-welkom"><img src="${ICOON}" alt=""><h1>Zet SunArc op je telefoon</h1>${iphone
      ? `<p>Nog twee tikken in Safari.</p><ol class="la-tik"><li><span class="ik">${deel}</span><span>Tik op <b>Deel</b>, onder in beeld</span></li><li><span class="ik">${plus}</span><span>Kies <b>Zet op beginscherm</b></span></li></ol><button type="button" class="knop" data-vol="thuis">Laat zien hoe het dan is</button>`
      : '<p>Nog één tik en SunArc staat tussen je apps.</p><button type="button" class="knop knop-licht" data-vol="thuis">Zet op je startscherm</button>'}</div>`;
  }

  function teken() {
    const main = document.getElementById('main');
    const bij = ERBIJ.includes(stand);
    const m = MENS[mens];
    const koppen = bij ? wegVan().map((k) => ({ erbij: 'Wie komt erbij?', 'erbij-wat': `Wat is ${m.naam}?`, 'erbij-thuis': `Wanneer is ${m.naam} thuis?`, 'erbij-tel': soort === 'scherm' ? 'Inloggen op de tablet' : `SunArc op de telefoon van ${m.naam}` })[k]) : ['In Home Assistant', 'Een veilig adres', 'Op je telefoon'];
    const titel = bij ? 'Iemand toevoegen' : 'SunArc op je telefoon';
    const terug = bij ? (stand === 'erbij' ? ['waar', tel ? 'Instellingen' : 'Bewoners'] : [wegVan()[wegVan().indexOf(stand) - 1], 'Terug']) : ['waar', tel ? 'Profiel' : 'Instellingen'];
    const nu = bij ? wegVan().indexOf(stand) : plaats();
    const vorm = () => `<div class="vorm" aria-live="polite">${tel && !bij ? '' : `<h2 class="kop-2">${koppen[nu]}</h2>`}${inhoud()}</div>`;
    if (stand === 'waar') main.innerHTML = waar();
    else if (tel) main.innerHTML = `<button type="button" class="terugje la-terug" data-kies="${terug[0]}">‹ ${terug[1]}</button><h1 class="kop-1 la-kop">${titel}</h1><div class="glas">${vorm()}</div>`;
    else {
      const via = stand === 'klaar-tailscale' ? 'Tailscale' : 'Nabu Casa';
      const D = bij ? wegVan().map((k, i) => [namen()[i], ({ erbij: nu > 0 ? m.naam : 'Een account uit Home Assistant', 'erbij-wat': nu > 1 ? SOORT[soort][0] : 'Bewoner, scherm of gast', 'erbij-thuis': nu > i ? { telefoon: 'Met de app', wifi: 'Met de wifi', niets: 'Later kiezen' }[volgt] : 'Met de app of de wifi', 'erbij-tel': 'Met één code' })[k]]) : [['In Home Assistant', nu > 0 ? 'Klaar' : 'Eén keer, voor het hele huis'], ['Een veilig adres', nu > 1 ? `Klaar, via ${via}` : nu === 1 ? 'Nog kiezen of afmaken' : 'Daarna'], ['Op je telefoon', nu === 2 ? 'Voor elke telefoon' : 'Als laatste']];
      main.innerHTML = `<div class="groepkop"><button type="button" class="terugje" data-kies="${terug[0]}">‹ ${terug[1]}</button><h1 class="kop-1">${titel}</h1></div>
        <div class="groepveld"><div class="glas delen">${D.map(([a, b], i) => `<span class="deel ${i === nu ? 'nu' : ''} ${i < nu ? 'af' : ''}"><span class="la-nr">${i < nu ? vink : i + 1}</span><b>${a}</b><span class="zin">${b}</span></span>`).join('')}</div><div class="glas vormvak">${vorm()}</div></div>`;
    }
    const v = document.getElementById('vol');
    if (v) {
      v.hidden = !vol;
      v.innerHTML = vol ? volHtml() : '';
    }
    const zoVer = stand === 'nabu' ? 'geen' : ERBIJ.includes(stand) ? 'erbij' : stand;
    if (tel) {
      document.getElementById('schets').innerHTML = `<select data-kieslijst aria-label="Schets, wat heeft dit huis?">${KEUZES.map(([k, w]) => `<option value="${k}" ${k === zoVer ? 'selected' : ''}>Schets: ${w}</option>`).join('')}</select><button type="button" data-soort aria-pressed="${iphone}">iPhone</button>`;
      return;
    }
    document.getElementById('schets').innerHTML = `<span>Schets, wat heeft dit huis?</span>${KEUZES.map(([k, w]) => `<button type="button" data-kies="${k}" aria-pressed="${k === zoVer}">${w}</button>`).join('')}`;
  }
  function kies(naar) {
    stand = naar;
    open = 0;
    vol = null;
    code = false;
    try { history.replaceState(null, '', `#${naar}`); } catch { /* Dan blijft het adres zoals het was. */ }
    teken();
    scrollTo(0, 0);
  }

  document.addEventListener('click', (e) => {
    const k = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!k) return;
    const d = k.dataset;
    if (d.kies) return kies(d.kies);
    if (d.mens) { mens = d.mens; soort = mens === 'oppas' ? 'gast' : MENS[mens].voorstel; return kies(mens === 'oppas' ? 'erbij-thuis' : 'erbij-wat'); }
    if (d.wordt) { soort = d.wordt; return kies(soort === 'scherm' ? 'erbij-tel' : 'erbij-thuis'); }
    if (d.volgt) { volgt = d.volgt; if (mens === 'oppas') { mens = 'els'; soort = 'bewoner'; return kies('erbij'); } return kies('erbij-tel'); }
    if (d.uitleg) { uitleg = uitleg === d.uitleg ? null : d.uitleg; return teken(); }
    if ('soort' in d) { iphone = !iphone; return teken(); }
    if (d.stap != null) { open = Number(d.stap); return teken(); }
    if ('volgende' in d) {
      open += 1;
      return open >= STAPPEN[stand].length ? kies(VERDER[stand]) : teken();
    }
    if ('code' in d) { code = !code; return teken(); }
    if ('browser' in d) { vol = 'zet'; return teken(); }
    if (d.vol) { vol = d.vol; return teken(); }
    if ('app' in d) { vol = vol === 'thuis' ? 'log' : null; return teken(); }
    if (d.kopieer) {
      navigator.clipboard?.writeText(d.kopieer).catch(() => {});
      k.textContent = 'Gekopieerd';
    }
  });
  document.addEventListener('change', (e) => {
    const k = /** @type {HTMLSelectElement} */ (e.target);
    if (k.matches('[data-kieslijst]')) kies(k.value);
  });
  const uitAdres = () => {
    const h = location.hash.slice(1);
    if ([...KEUZES.map((x) => x[0]), 'nabu', ...ERBIJ].includes(h) && h !== stand) kies(h);
  };
  addEventListener('hashchange', uitAdres);
  return { start: () => { teken(); uitAdres(); } };
})();
