/*
 * De stand kiezen (schets, 28 november 2026), voor Wand-Stand-Kiezen en
 * Tel-Stand-Kiezen. Bouwt op het standenblad van 8 november (stand-meldingen.js):
 * links blijft de stand van nu met de dag als balk en wat er meespeelt, rechts
 * kun je nu kiezen.
 *
 * Wat anders is:
 * - Elke stand die je kiest, loopt vanzelf af. Dag tot een tijd of tot het
 *   licht uit is, Nacht tot het voorverwarmen, Afwezig tot iemand thuiskomt,
 *   Vakantie tot de dag dat je terugkomt. Daarna weer Automatisch.
 * - Voorverwarmen is geen keuze meer: het staat alleen in de balk.
 * - Handmatig heet Alles met de hand: SunArc stuurt niets, de beveiliging blijft.
 * - Wat met de hand gaat, staat in de knop: "Dag · 2 met de hand". Per apparaat
 *   kun je het teruggeven; Automatisch zet alles terug en zegt eerst wat.
 *
 * Keuzes van Ricardo (28 november): aflopen zoals hier (Dag 's avonds een uur,
 * tot 00:00 of tot het licht uit is); iedere bewoner mag kiezen en de knop zegt
 * wie; Afwezig zonder trackers tot een tijd met min en plus; Gasten later.
 * Bouwen pas als SunArc echt regelt (stap B).
 *
 * Standen (hash), met -blad erachter het blad open:
 *   #hand       10:15, Automatisch, de Nest en de airco zolder met de hand
 *   #kies       22:40, Automatisch (Nacht), Dag wordt gekozen (alleen -blad)
 *   #gekozen    22:45, Dag gekozen tot 00:00
 *   #vakantie   22:40, Vakantie wordt gekozen (-blad); dicht: Vakantie staat aan
 */
(function () {
  'use strict';

  /* Het voorbeeldhuis: voorverwarmen 6:00, dag 7:00, nacht 22:00; de woonkamer 19,5°, 20,5°, 's nachts niet. */
  const DAGDELEN = [
    { van: 0, tot: 6, naam: 'Nacht', temp: 'niet', kleur: 'var(--violet)' },
    { van: 6, tot: 7, naam: 'Voor', temp: '19,5°', kleur: 'var(--zon)' },
    { van: 7, tot: 22, naam: 'Dag', temp: '20,5°', kleur: 'var(--ijs)' },
    { van: 22, tot: 24, naam: 'Nacht', temp: 'niet', kleur: 'var(--violet)' },
  ];

  const NACHT_LINKS = {
    stand: 'Nacht', kleur: null, nu: 22.67,
    onder: 'uit de dagdelen · om 06:00 voorverwarmen',
    mee: [],
    noot: 'Niets bijzonders: het huis volgt de dagdelen.',
  };

  const STANDEN = {
    hand: {
      moment: 'ochtend', groet: 'Goedemorgen', kort: '2 met de hand', achter: 'hand',
      kop: 'De woonkamer wordt verwarmd', zin: 'Het is er 20,8°. De Nest staat met de hand op 21,5°, tot 13:00.',
      links: {
        stand: 'Dag', kleur: 'var(--mint)', nu: 10.25,
        onder: 'uit de dagdelen · om 22:00 nacht',
        mee: [
          { kleur: 'var(--mint)', ik: 'hand', wat: 'Airco zolder met de hand', hoe: 'Op 21°, gezet in de app.', waarde: 'tot 12:00', terug: true },
          { kleur: 'var(--mint)', ik: 'nest', wat: 'De Nest met de hand', hoe: 'Iemand draaide aan de thermostaat: 21,5°.', waarde: 'tot 13:00', terug: true },
        ],
        noot: 'Wat met de hand gaat, wint van de stand tot het eind. Eerder terug kan per apparaat.',
      },
      nu: 'automatisch', open: 'automatisch',
    },
    kies: {
      moment: 'avond', groet: 'Goedenavond', kort: 'Nacht tot 06:00', achter: 'kies',
      kop: 'Rustige avond', zin: 'Het is 19,4° in de woonkamer. Vannacht wordt er niet verwarmd.',
      links: NACHT_LINKS,
      nu: 'automatisch', open: 'dag',
    },
    gekozen: {
      moment: 'avond', groet: 'Goedenavond', kort: 'Dag gekozen, tot 00:00', achter: 'gekozen',
      kop: 'De woonkamer wordt verwarmd', zin: 'Het is er 19,4°, het doel is 20,5°. Dag tot 00:00, daarna Nacht.',
      links: {
        stand: 'Dag', kleur: 'var(--ijs)', nu: 22.75, gekozenTot: 24,
        onder: 'gekozen · om 00:00 weer automatisch',
        mee: [
          { kleur: 'var(--ijs)', ik: 'kies', wat: 'Dag gekozen', hoe: 'Om 22:43 op de wand. Daarna weer Nacht.', waarde: 'tot 00:00', terug: false },
        ],
        noot: 'Een gekozen stand wint van de dagdelen tot het eind.',
      },
      nu: 'dag', open: 'automatisch',
    },
    vakantie: {
      moment: 'avond', groet: 'Goedenavond', kort: 'Vakantie tot zo 6 dec', achter: 'kies', achterDicht: 'vakantie',
      kop: 'Rustige avond', zin: 'Vakantie tot zondag 6 december. Om 18:00 is het weer 20,5° in de woonkamer.',
      links: NACHT_LINKS,
      nu: 'automatisch', open: 'vakantie',
    },
  };

  /* De standen die je kunt kiezen, met hoe ze aflopen. */
  const KEUZES = [
    { id: 'automatisch', naam: 'Automatisch', uitleg: 'Volgt de dagdelen. Is niemand thuis, dan Afwezig.' },
    { id: 'dag', naam: 'Dag', uitleg: 'De temperaturen van overdag, tot een tijd die je kiest.' },
    { id: 'nacht', naam: 'Nacht', uitleg: 'Vroeg naar bed: tot het voorverwarmen om 06:00.' },
    { id: 'afwezig', naam: 'Afwezig', uitleg: 'Even weg: tot iemand thuiskomt.' },
    { id: 'vakantie', naam: 'Vakantie', uitleg: 'Langer weg, tot de dag dat je terugkomt.' },
    { id: 'hand', naam: 'Alles met de hand', uitleg: 'SunArc stuurt niets. De beveiliging blijft aan.' },
  ];

  const IK = {
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a5 5 0 0 1-4.2-2.3L4 14.5a1.5 1.5 0 0 1 2.4-1.8L8 14"/>',
    nest: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 1.5"/>',
    kies: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  };
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  /** De dag als balk, zoals op 8 november; een gekozen Dag loopt gestreept door tot zijn eind. */
  function balk(l) {
    const pct = (u) => `${(u / 24) * 100}%`;
    let delen = DAGDELEN.map((d) => `<div class="sb-deel" style="left: ${pct(d.van)}; width: ${pct(d.tot - d.van)}; --k: ${d.kleur}"><b>${d.tot - d.van >= 4 ? d.naam : ''}</b><span>${d.tot - d.van >= 4 ? d.temp : ''}</span></div>`).join('');
    if (l.gekozenTot) delen += `<div class="sb-deel verlengd kz-gekozen" style="left: ${pct(22)}; width: ${pct(l.gekozenTot - 22)}; --k: var(--ijs)"><b>Dag</b></div>`;
    const uren = [0, 6, 12, 18, 24].map((u) => `<i style="left: ${pct(u)}">${String(u).padStart(2, '0')}:00</i>`).join('');
    return `<div class="sb-balk"><div class="sb-delen">${delen}</div><div class="sb-nu" style="left: ${pct(l.nu)}"><em>nu</em></div><div class="sb-uren">${uren}</div></div><p class="sb-bij">${l.gekozenTot ? 'Gestreept: Dag gekozen tot 00:00. De graden van de woonkamer.' : 'Voorverwarmen 6:00, dag 7:00, nacht 22:00. De graden van de woonkamer.'}</p>`;
  }

  /** Wat er open staat onder een keuze: de manier waarop hij afloopt, en de knop. */
  function openDeel(id, s) {
    if (id === 'automatisch' && s.nu === 'automatisch') {
      // Al automatisch, maar iets gaat met de hand: zeg wat er teruggaat.
      return `<div class="kz-open">
        <p class="kz-zin">Twee apparaten gaan met de hand. Terug naar automatisch zet ze zo:</p>
        <div class="kz-terug"><span>Airco zolder</span><s>21°</s><b>uit, zoals Dag</b></div>
        <div class="kz-terug"><span>De Nest</span><s>21,5°</s><b>20,5°</b></div>
        <button type="button" class="knop knop-licht kz-zet">Alles terug naar automatisch</button>
      </div>`;
    }
    if (id === 'automatisch') {
      return `<div class="kz-open">
        <p class="kz-zin">Nu weer de dagdelen: <b>Nacht</b>, de woonkamer wordt niet verwarmd. Om 06:00 voorverwarmen.</p>
        <button type="button" class="knop knop-licht kz-zet">Terug naar automatisch</button>
      </div>`;
    }
    if (id === 'dag') {
      return `<div class="kz-open">
        <div class="keuze keuze-klein" role="group" aria-label="Hoe lang"><button type="button" aria-pressed="false">Een uur</button><button type="button" aria-pressed="true">Tot 00:00</button><button type="button" aria-pressed="false">Tot het licht uit is</button></div>
        <p class="kz-zin">Tot 00:00 de woonkamer op 20,5°. Daarna weer automatisch: Nacht.</p>
        <button type="button" class="knop knop-licht kz-zet">Zet op Dag tot 00:00</button>
      </div>`;
    }
    if (id === 'vakantie') {
      return `<div class="kz-open">
        <div class="kz-stap"><span>Terug op</span><button type="button" aria-label="Een dag eerder">−</button><b>zo 6 december</b><button type="button" aria-label="Een dag later">+</button></div>
        <div class="kz-stap"><span>Thuis rond</span><button type="button" aria-label="Een uur eerder">−</button><b>18:00</b><button type="button" aria-label="Een uur later">+</button></div>
        <p class="kz-zin">Tot dan 12° en springt de airco niet bij. Om 18:00 is de woonkamer weer 20,5°: SunArc begint op tijd met verwarmen.</p>
        <button type="button" class="knop knop-licht kz-zet">Zet op Vakantie</button>
      </div>`;
    }
    return '';
  }

  /** Wat er onder een keuze staat als hij nu al geldt, vanzelf of gekozen. */
  function nuTekst(id, s) {
    if (id === s.nu && id === 'automatisch') return s.open === 'automatisch' ? 'nu, 2 met de hand' : 'nu';
    if (id === s.nu) return 'nu · tot 00:00';
    if (s.nu === 'automatisch' && id === s.links.stand.toLowerCase()) return 'nu vanzelf';
    return '';
  }

  function blad(s) {
    const l = s.links;
    const mee = l.mee.map((m) => `<div class="sb-mee" style="--k: ${m.kleur}"><span class="ik">${svg(IK[m.ik])}</span><span><b>${m.wat}</b><small>${m.hoe}</small></span><span class="waarde">${m.waarde}${m.terug ? '<button type="button" class="kz-geef">Geef terug</button>' : ''}</span></div>`).join('');
    const rijen = KEUZES.map((k) => {
      const nu = nuTekst(k.id, s);
      const open = k.id === s.open;
      return `<div class="kz-rij${k.id === s.nu ? ' nu' : ''}${open ? ' open' : ''}">
        <button type="button" class="kz-kop"><b>${k.naam}${nu ? `<span class="mini"> · ${nu}</span>` : ''}</b><span>${k.uitleg}</span>${open ? '' : '<i aria-hidden="true">›</i>'}</button>
        ${open ? openDeel(k.id, s) : ''}
      </div>`;
    }).join('');
    return `<div class="bladkop"><h2 class="kop-2">De stand van het huis</h2><button type="button" class="knop knop-licht">Klaar</button></div>
      <div class="sb-kolommen">
        <div class="sb-links">
          <div class="sb-held"><span class="sb-stip" style="--k: ${l.kleur ?? 'rgb(var(--wit) / 0.35)'}"></span><b>${l.stand}</b><span>${l.onder}</span></div>
          ${balk(l)}
          ${mee ? `<h3>Wat er meespeelt</h3>${mee}` : ''}
          <p class="sb-noot">${l.noot}</p>
        </div>
        <div class="sb-rechts">
          <h3>Kiezen</h3>
          ${rijen}
        </div>
      </div>`;
  }

  function teken() {
    const scherm = document.body.dataset.scherm;
    const delen = location.hash.slice(1).split('-').filter(Boolean);
    const open = delen.includes('blad');
    const naam = STANDEN[delen.find((d) => d !== 'blad')] ? delen.find((d) => d !== 'blad') : 'hand';
    const s = STANDEN[naam];
    const vlak = document.querySelector('.scherm');
    const achter = open ? s.achter : (s.achterDicht ?? s.achter);
    vlak.style.backgroundImage = scherm === 'wand' ? `url('screens/Stand-kiezen-achtergrond-${achter}.png')` : `url('screens/Stand-achtergrond-tel-${s.moment}.png')`;
    vlak.dataset.moment = s.moment;
    // Dicht met vakantie aan: de telefoon zegt het in de regel, in violet.
    const kleur = !open && s.achterDicht ? 'var(--violet)' : s.links.kleur;
    document.querySelector('[data-groet]').innerHTML = scherm === 'wand'
      ? s.groet
      : `${s.groet}<span class="sep">·</span><button type="button" class="standregel${kleur ? ' speelt' : ''}" style="--k: ${kleur ?? 'var(--zacht)'}">${kleur ? '<span class="stip"></span>' : ''}<span>${s.kort}</span><i>›</i></button>`;
    document.querySelector('[data-kop]').textContent = s.kop;
    document.querySelector('[data-zin]').textContent = s.zin;
    const b = document.querySelector('[data-blad]');
    b.hidden = !open;
    document.querySelector('[data-achter]').hidden = !open;
    if (open) b.innerHTML = blad(s);
  }

  addEventListener('hashchange', teken);
  teken();
})();
