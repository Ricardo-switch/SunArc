/*
 * Functies (besluiten 109, 111 en 130). Welke camera's de app toont en met
 * welk beeld, welke melder de deurbel is, of je licht en screens bedient in de
 * app, en waar het weer vandaan komt. Praten met je huis (besluit 148): welk
 * taalmodel uit Home Assistant de assistent laat praten in eigen woorden, en of
 * hij met een zin mag bedienen. Meldingen (besluit 149 en 346): wat er in de
 * bel komt, per soort, en wanneer een batterij of airco-filter. In de opbouw van elke groep (130): links
 * de delen, wat je kiest wordt meteen bewaard. Bewaren vraagt een beheerder.
 * De dienst doet een voorstel uit wat Home Assistant heeft.
 *
 * Licht en screens heeft per kamer de lampen, scènes en screens, met een
 * schakelaar om er een uit de app te halen. Dit scherm, het always-on display,
 * scherm uit en op je startscherm (eerst hier onder Weergave, besluit 167)
 * staan sinds stap 4 punt 2 bij Jij (ditscherm.js); hun oude adres gaat daarheen.
 */
'use strict';

const { $$, esc, haal } = app;

/*
 * De assistent (besluit 217): Praten met je huis en Stem en luisteren staan als
 * eigen groep bij Instellingen (functies.html?groep=assistent); Te doen staat bij
 * Extra's (besluit 407), daar zocht je het. Een
 * oud adres als functies.html#praten gaat vanzelf naar die groep, en andersom.
 */
const ASSISTENT = ['praten', 'stem'];
const isAssistent = new URLSearchParams(location.search).get('groep') === 'assistent';
{
  const h = decodeURIComponent(location.hash.slice(1));
  if (['scherm', 'aod', 'uit', 'startscherm'].includes(h)) location.replace(`jij.html#${h}`);
  else if (!isAssistent && ASSISTENT.includes(h)) location.replace(`functies.html?groep=assistent#${h}`);
  else if (isAssistent && h && !ASSISTENT.includes(h)) location.replace(`functies.html#${h}`);
  if (isAssistent) {
    document.title = `${t('groep.assistent')} · SunArc`;
    $$('h1[data-t="groep.functies"]').forEach((el) => {
      el.dataset.t = 'groep.assistent';
      el.textContent = t('groep.assistent');
    });
  }
}

let info = null;
let concept = null;
let zon = null;
/** Het laatste proefantwoord van het taalmodel (besluit 148): vast naast eigen woorden. */
let proef = null;
/** Hoeveel vragen er naar het taalmodel gingen en hoe snel (besluit 213); null tot hij geladen is. */
let teller = null;
/** Het huis en de indeling: de lampen, scènes en screens per kamer. */
let huisData = null;
let indeling = null;
/** Hoe de schermen luisteren (besluit 208): wie het wekwoord hoort, en hoe vaak het huis vandaag wakker werd. */
let luisterStand = null;
/** De stemmen om uit te kiezen (besluit 212), en vrouw of man in beeld. */
let stemmen = null;
let geslacht = null;
/** Klaarzetten per niveau (besluit 246): wat er nog open is voor de assistent en het scherm. */
let klaar = null;
/** Voor Meldingen (besluit 346): of er een wintertest loopt, en hoeveel bewoners er zijn. */
let site = null;
let bewoners = null;

async function laadKlaar() {
  klaar = await klaarstappen.laad().catch(() => klaar);
  klaarstappen.volg(klaar?.functies, laadKlaar);
  teken();
}
/*
 * De functie van Klaarzetten bij dit deel (besluit 246): de assistent bij Stem
 * en luisteren, de wand bij Scherm uit. Niet meer bij Praten:
 * die stappen gaan over "Hé huis", en op de telefoon begonnen Praten en Stem
 * daardoor met hetzelfde blok, alsof het één pagina was.
 */
function klaarVan(deel) {
  const id = { stem: 'assistent' }[deel];
  return id ? ((klaar?.functies ?? []).find((x) => x.id === id) ?? null) : null;
}
/** Hoeveel stappen er nog open zijn, voor rechts in de lijst; leeg als niets. */
function nogTekst(deel) {
  const f = klaarVan(deel);
  const n = f ? klaarstappen.open(f).length : 0;
  return n ? t('kz.nogKort', { n }) : null;
}
/*
 * De open stappen boven het deel, alleen op de telefoon: op de wand is Praten
 * en Scherm uit al vol, en de wand scrolt nooit. Daar staat het rechts in de lijst.
 */
function nogKlaar(deel) {
  const f = klaarVan(deel);
  if (!f || !app.telStand()) return '';
  const n = klaarstappen.open(f).length;
  return klaarstappen.nog(f, t(f.id === 'wand' ? 'kz.nogScherm' : 'kz.nogHeHuis', { n }));
}
async function laad() {
  const [f, z, h, i] = await Promise.allSettled([haal('api/functies'), haal('api/zon'), haal('api/huis'), haal('api/indeling'), haal('api/luister-stand').then((x) => (luisterStand = x)), haal('api/stemmen').then((x) => (stemmen = x)), laadKlaar(), haal('api/site').then((x) => (site = x)), haal('api/bewoners').then((x) => (bewoners = x)), haalWeerNu()]);
  if (z.status === 'fulfilled') zon = z.value;
  if (h.status === 'fulfilled') huisData = h.value;
  if (i.status === 'fulfilled') indeling = i.value;
  if (f.status === 'fulfilled') {
    info = f.value;
    metBellen(info.voorstel);
    metBellen(info.instellingen);
    concept = JSON.parse(JSON.stringify(info.instellingen ?? info.voorstel));
    concept.weer ??= info.voorstel.weer;
    concept.licht ??= info.voorstel.licht;
    concept.schermen ??= info.voorstel.schermen ?? { bedienen: true };
    concept.praten ??= info.voorstel.praten ?? { taalmodel: null, bedienen: true };
    concept.tedoen ??= info.voorstel.tedoen ?? { aan: false, boodschappen: null, todo: null, afval: null, gezin: null };
    concept.praten.spraak ??= null;
    concept.meldingen ??= info.voorstel.meldingen ?? { batterij: 10, filter: 20 };
    concept.meldingen.uit ??= ['comfort'];
  }
  teken();
}

/* ------------------------------------------------------------ tekenen */

function keuzes(label, sleutel, opties, huidig, uit = false) {
  return `<div class="keuzes" role="group" aria-label="${esc(label)}">${opties.map(([w, x]) => `<button type="button" data-kies="${esc(sleutel)}" data-waarde='${esc(JSON.stringify(w))}' aria-pressed="${JSON.stringify(w) === JSON.stringify(huidig)}" ${uit ? 'disabled' : ''}>${esc(x)}</button>`).join('')}</div>`;
}
const aanUit = () => [[true, t('w.aan')], [false, t('w.uit')]];

/** Het beeld dat van deze camera in de lijst staat, of null als hij niet getoond wordt. */
const gekozenBeeld = (c) => c.beelden.find((b) => concept.cameras.lijst.includes(b.id))?.id ?? null;

function cameras() {
  const lijst = info.gevonden.cameras;
  const aan = concept.cameras.aan;
  const rijen = lijst
    .map((c, i) => {
      const beeld = gekozenBeeld(c);
      const opties = [[null, t('functies.nietTonen')], ...c.beelden.map((b) => [b.id, b.naam.charAt(0).toUpperCase() + b.naam.slice(1)])];
      return `<div class="regelrij" style="flex-direction: column; align-items: stretch"><div class="l"><b>${esc(c.naam)}</b><span>${esc(t(beeld ? 'functies.inKamer' : 'functies.nietInApp'))}</span></div>${keuzes(t('w.beeldVan', { naam: c.naam }), `camera:${i}`, opties, beeld, !aan)}</div>`;
    })
    .join('');
  return `<h2 class="kop-2">${esc(t('functies.cameras'))}</h2>
    ${keuzes(t('functies.camerasInApp'), 'camerasAan', aanUit(), aan)}
    <div>${lijst.length ? rijen : `<p class="uitleg">${esc(t('functies.geenCameras'))}</p>`}</div>
    <p class="mini">${esc(t('functies.vloeiend'))}</p>`;
}

/** De deurbellen als lijst: elk een melder en een camera. Een bestand met één deurbel wordt een lijst van één. */
function metBellen(f) {
  if (!f?.deurbel) return f;
  const { aan, melder, camera, bellen, ...rest } = f.deurbel;
  // Altijd in dezelfde volgorde: zo ziet Terug naar standaard alleen echte verschillen.
  f.deurbel = { aan, melder, camera, bellen: bellen ?? (melder ? [{ melder, camera: camera ?? null }] : []), ...rest };
  return f;
}
/** De eerste deurbel staat ook los in het bestand, voor een oudere versie. */
function bellenGekozen(bellen) {
  const d = concept.deurbel;
  d.bellen = bellen;
  d.melder = bellen[0]?.melder ?? null;
  d.camera = bellen[0]?.camera ?? null;
}
/** Een deurbel zonder camera kan de dienst niet bewaren; de naam van die deurbel, of null. */
const belZonderBeeld = () => {
  const x = concept.deurbel.aan ? concept.deurbel.bellen.find((b) => !b.camera) : null;
  return x ? belNaam(info.gevonden.melders.find((m) => m.id === x.melder)) : null;
};
/** Zoals hij in de app heet: de camera van hetzelfde apparaat, of anders de melder. */
function belNaam(m) {
  return info.gevonden.cameras.find((c) => c.beelden.some((b) => b.id === m?.camera))?.naam ?? m?.naam ?? t('w.deurbel');
}

function deurbel() {
  const d = concept.deurbel;
  const melders = info.gevonden.melders;
  const uit = !d.aan;
  const beelden = info.gevonden.cameras.flatMap((c) => c.beelden.map((b) => ({ id: b.id, naam: c.beelden.length > 1 ? `${c.naam}, ${b.naam}` : c.naam })));
  // Per deurbel een schakelaar, met daaronder het beeld dat verschijnt.
  const rij = (m) => {
    const bel = d.bellen.find((b) => b.melder === m.id);
    const naam = belNaam(m);
    const beeld = bel && !uit ? `<label class="veldnaam">${esc(t('functies.beeld'))}<select class="invoer" data-bel-camera="${esc(m.id)}"><option value="">${esc(t('functies.kiesCamera'))}</option>${beelden.map((x) => `<option value="${esc(x.id)}" ${x.id === bel.camera ? 'selected' : ''}>${esc(x.naam)}</option>`).join('')}</select></label>` : '';
    return `<div class="belrij"><div class="mk-rij${bel ? '' : ' uit'}"><span><b>${esc(naam)}</b>${m.naam === naam ? '' : `<small>${esc(m.naam)}</small>`}</span><button type="button" class="schakelaar" role="switch" aria-checked="${!!bel}" aria-label="${esc(naam)}" data-bel="${esc(m.id)}" ${uit ? 'disabled' : ''}></button></div>${beeld}</div>`;
  };
  const zeker = melders.filter((m) => m.zeker);
  const misschien = melders.filter((m) => !m.zeker);
  const open = !zeker.length || misschien.some((m) => d.bellen.some((b) => b.melder === m.id));
  // Kan dit scherm vanzelf aan? Alleen in Fully Kiosk Browser, met de JavaScript-interface aan.
  const kan = typeof window.fully?.turnScreenOn === 'function';
  const scherm = !d.schermAan || uit ? '' : `<p class="mini" data-scherm-kan="${kan}">${esc(t(kan ? 'functies.schermKan' : 'functies.schermKanNiet'))}</p>`;
  return `<h2 class="kop-2">${esc(t('w.deurbel'))}</h2>
    ${keuzes(t('w.deurbel'), 'belAan', aanUit(), d.aan, !melders.length)}
    ${melders.length ? '' : `<p class="uitleg">${esc(t('functies.geenDeurbel'))}</p>`}
    ${zeker.length ? `<div>${zeker.map(rij).join('')}</div>` : ''}
    ${misschien.length ? `<details ${open ? 'open' : ''}><summary class="mini" style="cursor: pointer; font-weight: 700; color: var(--zacht)">${esc(t('functies.heetDeurbel'))}</summary>${misschien.map(rij).join('')}</details>` : ''}
    <span class="veldnaam">${esc(t('functies.schermAan'))}</span>
    ${keuzes(t('functies.schermAanLabel'), 'schermAan', [[true, t('w.ja')], [false, t('ht.nee')]], d.schermAan, uit)}
    ${scherm}
    ${tijdschuif.html('bel', {
      ...tijdschuif.minuten([[30, 0], [60, 20], [120, 44], [300, 75], [600, 100]], (v) => (v < 120 ? 15 : v < 300 ? 30 : 60), [30, 60, 120, 300, 600], tijdschuif.seconden),
      g: [d.seconden],
      vraag: t('functies.hoeLang'),
      klein: true,
      uit,
      wacht: 400,
      op: ([v], klaar) => {
        concept.deurbel.seconden = v;
        if (klaar) bewaarMetBel();
      },
    })}`;
}

/*
 * Licht en screens (besluit 167): bedienen in de app of alleen kijken, en per
 * kamer de lampen, scènes en screens, met een schakelaar om er een uit de app
 * te halen (dat is verbergen, zoals bij Kamers en indeling). Bij een screen of
 * hij zijn stand terugmeldt: alleen zo'n screen mag later in de regeling.
 * SunArc regelt licht en screens niet; dat doe je zelf.
 */
function lichtPerKamer() {
  const lay = indeling?.indeling ?? indeling?.voorstel;
  const weg = new Set(lay?.verborgen ?? []);
  const kamers = [];
  for (const e of huisData?.etages ?? []) {
    for (const r of e.ruimtes ?? []) {
      const dingen = (r.apparaten ?? []).filter((d) => d.soort === 'licht' || d.soort === 'screen');
      kamers.push({ id: r.id, naam: r.naam, dingen, scenes: r.scenes ?? [] });
    }
  }
  // Wat verborgen is, staat bij de kamer waar het stond.
  for (const v of huisData?.verborgen ?? []) {
    if (v.soort !== 'licht' && v.soort !== 'screen') continue;
    const k = kamers.find((x) => x.id === lay?.apparaten?.[v.id]?.kamer);
    if (k) k.dingen.push({ ...v, verborgen: true });
  }
  return kamers.filter((k) => k.dingen.length || k.scenes.length).map((k) => ({ ...k, dingen: k.dingen.map((d) => ({ ...d, verborgen: d.verborgen || weg.has(d.id) })) }));
}

function licht() {
  const mag = info.lichtMogelijk === true;
  const schermMag = info.schermMogelijk === true;
  const kamers = lichtPerKamer();
  const bedienen = () => [[true, t('functies.bedienen')], [false, t('functies.kijken')]];
  // Per kamer een knopje per lamp en screen: aan staat hij in de app. Compact, zodat het op de wand past.
  const knopje = (d) => {
    const terug = d.soort === 'screen' ? t(d.scherm?.terugmelding ? 'functies.meldtTerug' : d.scherm?.terugmelding === false ? 'functies.geenTerug' : 'functies.screen') : '';
    return `<button type="button" data-in-app="${esc(d.id)}" aria-pressed="${!d.verborgen}" aria-label="${esc(t('functies.inApp', { naam: d.naam }))}">${esc(d.naam)}${terug ? `<small> · ${esc(terug)}</small>` : ''}</button>`;
  };
  const lijst = kamers
    .map((k) => {
      // Op de wand alleen hoeveel scènes, anders schoof het blad; op de telefoon de namen, elke naam één keer.
      const namen = [...new Set(k.scenes.map((x) => x.naam))];
      const tel = namen.length ? `<span class="scenetal" title="${esc(namen.join(', '))}"> · ${esc(t('functies.scenesTal', { n: namen.length }))}</span>` : '';
      return `<div class="lichtkamer"><b>${esc(k.naam)}${tel}</b>${k.dingen.length ? `<div class="keuzes">${k.dingen.map(knopje).join('')}</div>` : ''}${namen.length ? `<span class="mini scenelijst">${esc(t('functies.scenes', { namen: namen.join(', ') }))}</span>` : ''}</div>`;
    })
    .join('');
  // Alleen wat deze installatie toestaat (besluit 130): een knop die niets kan, staat er niet.
  return `<h2 class="kop-2">${esc(t('functies.licht'))}</h2>
    <div class="lichtbedienen">${mag ? `<div><span class="veldnaam">${esc(t('functies.lichtScenes'))}</span>${keuzes(t('functies.lichtBedienen'), 'lichtAan', bedienen(), concept.licht.bedienen)}</div>` : ''}
    ${schermMag ? `<div><span class="veldnaam">${esc(t('functies.screens'))}</span>${keuzes(t('functies.schermenBedienen'), 'schermenAan', bedienen(), concept.schermen.bedienen)}</div>` : ''}</div>
    <p class="mini">${esc(t(mag || schermMag ? 'functies.bedienenHuis' : 'functies.nietToegestaan'))}</p>
    ${lijst ? `<h3 class="kop-3 geen-marge boven-8">${esc(t('functies.inDeApp'))}</h3><p class="mini">${esc(t('functies.tikUit'))}${kamers.some((k) => k.dingen.some((d) => d.soort === 'screen')) ? ` ${esc(t('functies.somfy'))}` : ''}</p><div class="lichtkamers">${lijst}</div>` : ''}`;
}

/** Een schakelaar, zoals bij Praten met je huis. */
const schakel = (aan, data, label, uit = false) => `<button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${esc(label)}" ${data} ${uit ? 'disabled' : ''}></button>`;

/** Een lamp of screen uit de app halen, of terug (besluit 167): verbergen in de indeling. */
async function inApp(id, aan) {
  const lay = JSON.parse(JSON.stringify(indeling?.indeling ?? indeling?.voorstel ?? null));
  if (!lay) return;
  lay.verborgen = aan ? (lay.verborgen ?? []).filter((x) => x !== id) : [...new Set([...(lay.verborgen ?? []), id])];
  // Zichtbaar zolang de dienst bewaart; daarna het huis opnieuw.
  indeling = { ...indeling, indeling: lay };
  teken();
  groep.bewaarStraks(async () => {
    const uit = await groep.stuur('api/indeling', lay);
    if (uit?.ok) {
      const [h, i] = await Promise.allSettled([haal('api/huis'), haal('api/indeling')]);
      if (h.status === 'fulfilled') huisData = h.value;
      if (i.status === 'fulfilled') indeling = i.value;
      teken();
    }
    return uit;
  }, 200);
}

/**
 * Te doen (besluit 216, schets Wand-Te-doen): aan of uit, en welke lijst van
 * Home Assistant de boodschappen en de to-do is, en welke agenda het afval en
 * het gezin. Het voorstel kiest ze vanzelf op hun naam.
 */
function teDoenVorm() {
  const td = concept.tedoen;
  const lijsten = info.gevonden.lijsten ?? [];
  const agendas = info.gevonden.agendas ?? [];
  // Een keuzelijst per vak: een rij knoppen met elf agenda's was onoverzichtelijk.
  const keus = (sleutel, label, opties) =>
    `<label class="veldnaam tdkeus">${esc(label)}<select class="invoer" data-tedoen-keus="${sleutel}" ${td.aan ? '' : 'disabled'}><option value="">${esc(t('w.geen'))}</option>${opties
      .map((x) => `<option value="${esc(x.id)}" ${td[sleutel] === x.id ? 'selected' : ''}>${esc(x.naam)}</option>`)
      .join('')}</select></label>`;
  return `<h2 class="kop-2">${esc(t('w.teDoen'))}</h2>
    ${keuzes(t('w.teDoen'), 'tedoen:aan', aanUit(), td.aan)}
    <p class="mini">${esc(t('functies.tedoen.uitleg'))}</p>
    ${lijsten.length ? `<div class="tdkeuzes">${keus('boodschappen', t('functies.tedoen.boodschappen'), lijsten)}${keus('todo', t('w.toDo'), lijsten)}</div>` : `<p class="uitleg">${esc(t('functies.tedoen.geenLijsten'))}</p>`}
    ${agendas.length ? `<div class="tdkeuzes">${keus('afval', t('w.afval'), agendas)}${keus('gezin', t('functies.tedoen.gezin'), agendas)}</div>` : ''}
    <p class="mini">${esc(t('functies.tedoen.jij'))} <a href="jij.html#agenda">${esc(t('w.jouwAgendaS'))} ›</a></p>`;
}

/**
 * Praten met je huis (besluit 148, 213; schets Wand-Instellingen-Praten, 30
 * oktober 2026). Zoals Stem en luisteren: links het brein (welk model, hoe
 * vaak en hoe snel, proberen), rechts wat de assistent mag bedienen, met
 * zinnen om te proberen en wat er naar buiten gaat.
 */
function praten() {
  const modellen = info.gevonden.taalmodellen ?? [];
  const p = concept.praten;
  if (p.taalmodel && teller == null) {
    teller = 'bezig';
    void haal('api/praten/teller').then(
      (r) => ((teller = r), teken()),
      () => (teller = { dagen: [] }),
    );
  }
  const status = p.taalmodel ? breinStatus() : null;
  // Gaf een model vandaag een fout, dan staat dat op zijn eigen kaart, met waarom (0.290.8).
  const fout = (id) => {
    const m = id ? tellerDag()?.modellen?.[id] : null;
    return m?.fouten ? `<em class="breinfout">${esc(foutReden(m.reden))}</em>` : '';
  };
  const kaart = (id, naam, soort) =>
    `<button type="button" class="breinkaart" data-kies="taalmodel" data-waarde='${esc(JSON.stringify(id))}' aria-pressed="${p.taalmodel === id}"><b>${esc(naam)}</b><span>${esc(soort)}</span>${fout(id)}</button>`;
  const links = `<div class="stemlinks">
      <div class="stemkop"><h2 class="kop-2">${esc(t('functies.praten.kop'))}</h2>${status ? `<span class="breinpil ${status.soort}">${esc(status.tekst)}</span>` : ''}</div>
      <p class="uitleg">${esc(t('functies.praten.uitleg'))}</p>
      ${modellen.length
        ? `<div class="breinkaarten" role="group" aria-label="${esc(t('functies.praten.taalmodel'))}">${modellen.map((m) => kaart(m.id, m.naam, aanbieder(m.id))).join('')}${kaart(null, t('w.uit'), t('functies.praten.alleenVast'))}</div>`
        : `<p class="uitleg">${esc(t('functies.praten.geenAI'))}</p>`}
      ${p.taalmodel ? gebruikHtml() : ''}
      ${p.taalmodel ? proefHtml() : ''}
      <div class="buiten"><div><b class="wel">${esc(t('functies.praten.gaatNaar'))}</b><span>${esc(t('functies.praten.gaatNaarZin'))}</span></div><div><b class="niet">${esc(t('functies.praten.blijft'))}</b><span>${esc(t('functies.praten.blijftZin'))}</span></div></div>
    </div>`;
  return `<div class="stemtwee">${links}${bedienHtml()}</div>`;
}

/** Gemini, OpenAI of Claude, uit het id van de AI-taak; anders niets. */
function aanbieder(id) {
  return /google|gemini/.test(id) ? 'Gemini' : /openai|chatgpt/.test(id) ? 'OpenAI' : /anthropic|claude/.test(id) ? 'Claude' : /ollama/.test(id) ? 'Ollama' : t('functies.praten.taalmodel');
}

/** De dag van vandaag in de teller, voor alle modellen samen, of null. */
function tellerDag() {
  if (!teller || teller === 'bezig') return null;
  const vandaag = teller.vandaag ?? new Intl.DateTimeFormat('en-CA').format(new Date());
  return teller.dagen.find((x) => x.dag === vandaag) ?? null;
}
/**
 * Een dag, alleen voor het gekozen model (0.290.8): de fouten van een model dat je
 * even probeerde tellen daar niet mee. Een dag van vóór 0.290.8 kent geen modellen.
 */
function vanGekozen(d) {
  if (!d?.modellen) return d ?? null;
  const m = d.modellen[concept.praten.taalmodel];
  return m ? { dag: d.dag, ...m } : { dag: d.dag, vragen: 0, fouten: 0, gemiddeldMs: null, langsteMs: null };
}
/** De laatste fout van een model in gewone woorden, uit de code van de dienst. */
function foutReden(code) {
  return t(['op', 'druk', 'tegoed', 'mag-niet'].includes(code) ? `functies.praten.reden.${code}` : 'functies.praten.reden.fout');
}
/** Vandaag, voor het gekozen model, of null. */
function tellerVandaag() {
  return vanGekozen(tellerDag());
}

/** Hoe het model het doet (besluit 213): werkt, te traag, of alleen fouten vandaag. */
function breinStatus() {
  const d = tellerVandaag();
  if (!d || !d.vragen) return null;
  if (d.fouten === d.vragen) return { soort: 'fout', tekst: t('functies.praten.status.fout') };
  if (teller.eigenWoorden === false || (d.gemiddeldMs != null && d.gemiddeldMs > teller.wachtMs)) return { soort: 'traag', tekst: t('functies.praten.status.traag') };
  return { soort: 'werkt', tekst: t('functies.praten.status.werkt') };
}

/** Vandaag in drie getallen, en per dag van de afgelopen week een staafje (besluit 213). */
function gebruikHtml() {
  if (!teller || teller === 'bezig') return '';
  const d = tellerVandaag();
  const s = (ms) => (ms == null ? '–' : `${taal.getal(ms / 1000, 1)} s`);
  const vak = (getal, label, kleur = '') => `<div class="breingetal${kleur}"><b>${esc(getal)}</b><span>${esc(label)}</span></div>`;
  const traag = d?.gemiddeldMs != null && d.gemiddeldMs > teller.wachtMs;
  // De week: zeven dagen tot en met vandaag, ook de dagen zonder vragen.
  const eind = Date.parse(`${teller.vandaag ?? new Intl.DateTimeFormat('en-CA').format(new Date())}T12:00:00Z`);
  const dagen = Array.from({ length: 7 }, (_, i) => {
    const ms = eind - (6 - i) * 86_400_000;
    const dag = new Date(ms).toISOString().slice(0, 10);
    return { dag, ms, vragen: vanGekozen(teller.dagen.find((x) => x.dag === dag))?.vragen ?? 0 };
  });
  const hoogst = Math.max(1, ...dagen.map((x) => x.vragen));
  const kort = new Intl.DateTimeFormat(taal.code === 'en' ? 'en-GB' : 'nl-NL', { weekday: 'narrow', timeZone: 'UTC' });
  const week = dagen.reduce((n, x) => n + x.vragen, 0);
  const staven = `<div class="breinweek" role="img" aria-label="${esc(t('functies.praten.teller.week', { n: week }))}">${dagen
    .map((x, i) => `<div class="staaf${i === 6 ? ' nu' : ''}"><i style="height: ${Math.round((x.vragen / hoogst) * 100)}%"></i><span>${esc(kort.format(x.ms))}</span></div>`)
    .join('')}</div>`;
  const noot = teller.eigenWoorden === false ? t('functies.praten.teller.overslaan') : traag ? t('functies.praten.teller.traag', { w: taal.getal(teller.wachtMs / 1000, 0) }) : d?.fouten ? `${t('functies.praten.teller.fouten', { n: d.fouten })}${d.reden && d.reden !== 'fout' ? ` ${foutReden(d.reden)}` : ''}` : null;
  return `<div class="breingebruik">
      <div class="breingetallen">${vak(String(d?.vragen ?? 0), t('functies.praten.vandaagVragen'))}${vak(s(d?.gemiddeldMs), t('functies.praten.gemiddeld'), traag ? ' traag' : '')}${vak(s(d?.langsteMs), t('functies.praten.langste'))}</div>
      ${staven}
    </div>
    ${noot ? `<p class="mini${traag || teller.eigenWoorden === false ? ' breinlet' : ''}">${esc(noot)}</p>` : ''}`;
}

/** Proberen (besluit 148): het vaste antwoord naast eigen woorden, met hoe lang het duurde. */
function proefHtml() {
  const knop = `<button type="button" class="knop knop-licht" data-proef ${proef === 'bezig' ? 'disabled' : ''}>${esc(t(proef === 'bezig' ? 'functies.praten.proberen' : proef ? 'functies.praten.nogEens' : 'functies.praten.probeer'))}</button>`;
  if (!proef || proef === 'bezig') return `<div>${knop}</div>`;
  return `<div class="proef"><div><span>${esc(t('functies.praten.vast'))}</span>${esc(proef.vast)}</div><div class="eigen"><span>${esc(t('functies.praten.eigen'))}</span>${esc(proef.eigen ?? t('functies.praten.lukteNiet'))}</div></div>
    <div class="breinproef">${knop}${proef.snel && proef.ms != null ? `<span class="mini">${esc(t('functies.praten.na', { s: taal.getal(proef.ms / 1000, 1) }))}</span>` : ''}</div>
    ${proef.reden ? `<p class="mini breinlet">${esc(proef.reden)}</p>` : ''}`;
}

/** Rechts: wat de assistent mag bedienen, zinnen om te proberen, en wat er naar buiten gaat. */
function bedienHtml() {
  const p = concept.praten;
  const bedienKan = info.lichtMogelijk === true || info.schermMogelijk === true;
  const icoon = (pad) => `<span class="breinicoon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pad}</svg></span>`;
  const rij = (ik, kop, zin, rechts, klasse = '') => `<div class="regelrij breinrij${klasse}">${ik}<div class="l"><b>${esc(kop)}</b><span>${esc(zin)}</span></div>${rechts}</div>`;
  const rijen = [
    bedienKan
      ? rij(
          icoon('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
          t(info.schermMogelijk ? 'functies.licht' : 'functies.praten.rij.licht'),
          t(info.schermMogelijk ? 'functies.praten.rij.lichtSchermZin' : 'functies.praten.rij.lichtZin'),
          schakel(p.bedienen, `data-kies="pratenBedienen" data-waarde='${!p.bedienen}'`, t('functies.praten.bedienen')),
        )
      : '',
    info.gevonden.klimaatBrug
      ? rij(icoon('<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>'), t('functies.praten.klimaat'), t('functies.praten.rij.klimaatZin'), schakel(p.klimaat === true, `data-kies="pratenKlimaat" data-waarde='${p.klimaat !== true}'`, t('functies.praten.klimaat')))
      : '',
    rij(icoon('<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-8h10v8M7 17h10"/>'), t('functies.praten.rij.nooit'), t('functies.praten.rij.nooitZin'), `<span class="breinnooit">${esc(t('w.nooit'))}</span>`, ' grijs'),
  ].join('');
  const zinnen = ['functies.praten.zin1', 'functies.praten.zin2', 'functies.praten.zin3', ...(p.taalmodel ? ['functies.praten.zin4'] : [])];
  return `<div class="stemrechts">
      <h2 class="kop-2 breinrechtskop">${esc(t('functies.praten.bedienKort'))}</h2>
      <div class="breinrijen">${rijen}</div>
      <div><span class="veldnaam">${esc(t('functies.praten.probeerEens'))}</span><div class="breinzinnen">${zinnen.map((k) => `<span>${esc(t(k))}</span>`).join('')}</div></div>
    </div>`;
}

const SPEEL = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

/** De stem die nu spreekt: de keuze, of vanzelf (besluit 212). */
function stemGekozen() {
  const opties = stemmen?.opties ?? [];
  const keuze = concept.praten.stemKeuze ?? null;
  if (keuze && opties.some((o) => o.id === keuze)) return keuze;
  // Vanzelf: de stem die de dienst nu gebruikt, of het apparaat.
  return opties.find((o) => o.id.startsWith(`${stemmen?.nu ?? '-'}|`))?.id ?? 'apparaat';
}

/** Hoeveel stemmen er staan voordat "Nog n stemmen" de rest opent. */
const STEMMEN_KORT = 3;
let alleStemmen = false;

const LIJN = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const VERSTAAN_IK = {
  oor: LIJN('<path d="M6 9a6 6 0 0 1 12 0c0 3-2 4-3 5.5S14 18 12 19.5 8 20 8 18"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.5-1.5 2-1.5 3"/>'),
  slot: LIJN('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  klok: LIJN('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'),
};

/*
 * Stem en luisteren (besluit 212, schets Tel-Instellingen-Stem): de stem, luisteren
 * en verstaan. Elke instelling is één regel, met de keuze rechts of eronder; het
 * voorbeeld hoor je met de knop bij de stem. Op de wand de stem links, rechts
 * luisteren en verstaan.
 */
function stemVorm() {
  const opties = stemmen?.opties ?? [];
  const gekozen = stemGekozen();
  geslacht ??= opties.find((o) => o.id === gekozen)?.geslacht ?? 'vrouw';
  const kenmerk = (o) => o.kenmerk[taal.code] ?? o.kenmerk.nl;
  const regel = (o) => `<div class="stemregel" role="button" tabindex="0" data-stem-kies="${esc(o.id)}" aria-pressed="${o.id === gekozen}">
      <span class="kies" aria-hidden="true"></span><b>${esc(o.naam)}</b>
      <button type="button" class="speel" data-stem-speel="${esc(o.id)}" aria-label="${esc(t('functies.stem.laatHoren', { naam: o.naam }))}">${SPEEL}</button>
      <span class="soort"><span class="stemlabel ${o.soort}">${esc(t(`functies.stem.soort.${o.soort}`))}</span>${esc(o.soort === 'hd' ? t('functies.stem.viaGoogle', { wat: kenmerk(o) }) : kenmerk(o))}</span>
    </div>`;
  const hd = opties.filter((o) => o.soort === 'hd' && o.geslacht === geslacht).slice(0, 6);
  const huis = opties.filter((o) => o.soort === 'huis' && o.geslacht === geslacht);
  const rest = [...hd, ...huis, ...opties.filter((o) => o.soort === 'apparaat')];
  // De gekozen stem bovenaan, dan HD, in huis en dit apparaat.
  const lijst = [...rest.filter((o) => o.id === gekozen), ...rest.filter((o) => o.id !== gekozen)];
  const kort = alleStemmen ? lijst : lijst.slice(0, STEMMEN_KORT);
  const meer = lijst.length - kort.length;
  return `<div class="stemtwee stem"><section class="stemvak"><div class="stemkop"><h2 class="kop-2">${esc(t('functies.stem.titel'))}</h2>
      ${keuzes(t('functies.stem.geslacht'), 'stemGeslacht', [['vrouw', t('functies.stem.vrouw')], ['man', t('functies.stem.man')]], geslacht)}</div>
    <div class="stemlijst">${kort.map(regel).join('')}</div>
    ${meer > 0 ? `<button type="button" class="stemmeer" data-stem-meer>${esc(meer === 1 ? t('functies.stem.meerEen') : t('functies.stem.meer', { n: meer }))}</button>` : ''}</section>
    <div class="stemrechts">${luisterVak()}${verstaanVak()}</div></div>`;
}

/** Luisteren, dat de app zelf doet (besluit 208, 211): "Hé huis" op dit scherm, hoe gevoelig, hoe lang hij wacht. */
function luisterVak() {
  let hier;
  try {
    hier = localStorage.getItem('sc-luisteren') === 'aan';
  } catch {
    hier = false;
  }
  const https = window.isSecureContext;
  return `<section class="stemvak"><h2 class="kop-2">${esc(t('functies.luister.kop'))}</h2>
    <div class="stemrij wekwoord"><span class="bol" aria-hidden="true"></span><div class="l"><b>${esc(t('functies.luister.hier'))}</b><span${https ? '' : ' style="color: var(--zon-t)"'}>${esc(t(https ? 'functies.luister.hierZin' : 'functies.luister.https'))}</span></div>
      <button type="button" class="schakelaar" role="switch" aria-checked="${hier && https}" aria-label="${esc(t('functies.luister.hierLabel'))}" data-hier="${hier ? 'uit' : 'aan'}" ${https || hier ? '' : 'disabled'}></button></div>
    ${hier && https ? schuiven(luisterStand?.zelf === true) : ''}
  </section>`;
}

/** Hoe dit scherm luistert (besluit 208): de gevoeligheid van "Hé huis" en de wachttijd na je laatste woord. */
function schuiven(zelf) {
  const lees = (k, std) => {
    try {
      return localStorage.getItem(k) ?? std;
    } catch {
      return std;
    }
  };
  const g = Number(lees('sc-gevoeligheid', '3'));
  const w = lees('sc-wachttijd', 'normaal');
  const v = luisterStand?.vandaag;
  // Vaak wakker zonder vraag: dan is hij waarschijnlijk te gevoelig.
  const vaakVals = v && v.zonderVraag >= 3 && v.zonderVraag * 2 >= v.wakker;
  const gevoel = zelf
    ? `<div class="stemrij onder"><div class="l"><b>${esc(t('functies.luister.gevoelig'))}</b></div><b class="waarde" data-gevoelig-naam>${esc(t(`functies.luister.stand${g}`))}</b>
      <input type="range" min="1" max="5" step="1" value="${g}" data-gevoelig aria-label="${esc(t('functies.luister.gevoelig'))}">
      ${vaakVals && g > 1 ? `<p class="uitleg" style="color: var(--zon-t)">${esc(t('functies.luister.teVaak'))}</p>` : ''}</div>`
    : '';
  return `${gevoel}<div class="stemrij onder"><div class="l"><b>${esc(t('functies.luister.wachttijd'))}</b></div>
    ${keuzes(t('functies.luister.wachttijd'), 'wachttijd', [['vlot', t('functies.luister.vlot')], ['normaal', t('functies.luister.normaal')], ['rustig', t('functies.luister.rustig')]], w)}</div>`;
}

/**
 * Verstaan (besluit 211, aanvulling besluit 383): Whisper in huis met zijn model,
 * of via de spraakassistent. Een klein model krijgt de weg naar small-int8.
 */
function verstaanVak() {
  const ls = luisterStand;
  const e = ls?.verstaan ?? null;
  const naam = e == null ? null : /whisper/i.test(e) ? 'Whisper' : e.replace(/^stt\./, '').replace(/_/g, ' ');
  const m = ls?.model ?? null;
  const rij = (ik, kop, zin, rechts = '', onder = '', mis = false) =>
    `<div class="stemrij status${mis ? ' mis' : ''}"><span class="ik">${VERSTAAN_IK[ik]}</span><div class="l"><b>${esc(kop)}</b><span>${esc(zin)}</span></div>${rechts}${onder ? `<div class="onder">${onder}</div>` : ''}</div>`;
  // Naar de instellingen van Whisper: in Home Assistant meteen, anders via Klaarzetten.
  const naarModel = (pad) => (app.inHA() ? `<button type="button" class="knop stemknop" data-ha-model="${esc(pad)}">${esc(t('functies.verstaan.kies'))} ›</button>` : `<a class="knop stemknop" href="klaarzetten.html#assistent">${esc(t('functies.verstaan.kies'))} ›</a>`);
  const rijen = [];
  if (naam && m?.klein) rijen.push(rij('oor', t('functies.verstaan.inHuis', { naam }), t('functies.verstaan.klein', { model: m.naam }), '', naarModel(m.pad), true));
  else if (naam) rijen.push(rij('oor', t('functies.verstaan.inHuis', { naam }), m ? t('functies.verstaan.model', { model: m.naam }) : t('functies.verstaan.inHuisZin'), `<span class="breinpil werkt">${esc(t('vandaag.werkt'))}</span>`));
  else rijen.push(rij('oor', t('functies.verstaan.ha'), t('functies.verstaan.haZin'), '', `<a class="knop" href="klaarzetten.html#assistent">${esc(t('kz.gids.begin'))} ›</a>`, true));
  // Met een spraakassistent kan verstaan buiten huis gebeuren: dan zeggen we niet dat de stem in huis blijft.
  if (naam) rijen.push(rij('slot', t('functies.luister.privacy'), t('functies.luister.privacyZin')));
  // Assist in Home Assistant zelf (0.290.8): verstaat de voorkeur daar via internet, dan één regel,
  // met de spraakassistent in huis die je als voorkeur kunt kiezen. SunArc verandert daar niets.
  const lijst = info.gevonden.spraakassistenten ?? [];
  const voorkeur = lijst.find((s) => s.voorkeur);
  if (naam && voorkeur?.wolk) {
    const thuis = lijst.find((s) => s.spraakNaarTekst && !s.wolk);
    const knop = thuis ? (app.inHA() ? `<button type="button" class="knop" data-ha-model="/config/voice-assistants/assistants">${esc(t('functies.verstaan.voorkeurKies', { naam: thuis.naam }))} ›</button>` : `<span class="mini">${esc(t('functies.verstaan.voorkeurWaar', { naam: thuis.naam }))}</span>`) : '';
    rijen.push(rij('oor', t('functies.verstaan.voorkeur'), t('functies.verstaan.voorkeurZin', { naam: voorkeur.naam }), '', knop, true));
  }
  const v = ls?.vandaag;
  if (v && v.wakker > 0) rijen.push(rij('klok', t(v.wakker === 1 ? 'functies.luister.vandaagEen' : 'functies.luister.vandaag', { n: v.wakker }), t('functies.luister.zonderVraag', { n: v.zonderVraag })));
  return `<section class="stemvak"><h2 class="kop-2">${esc(t('functies.verstaan.kop'))}</h2>${rijen.join('')}</section>`;
}

/** Wat de gekozen weerbron nu geeft, of waarom er nog niets is. */
let weerNu = null;
let weerKijk = null;
function haalWeerNu(nogKeren = 6) {
  clearTimeout(weerKijk);
  return haal('api/weer').then(
    (x) => (weerNu = { vandaag: x.vandaag, bron: x.bron }),
    (e) => {
      weerNu = { code: e.nogNiet ? (e.code ?? 'nogNiets') : 'fout' };
      // Net gekozen: de bron heeft een paar tellen nodig. Even later nog eens kijken.
      if (weerNu.code === 'nogNiets' && nogKeren > 0) weerKijk = setTimeout(() => void haalWeerNu(nogKeren - 1).then(teken), 5000);
    },
  );
}
function weerNuZin() {
  if (!weerNu || concept.weer.bron == null) return '';
  const v = weerNu.vandaag;
  if (!v) return `<p class="fw-nu mist" data-weer-nu role="status">${esc(t(`functies.weer.geen.${weerNu.code}`))}</p>`;
  const wat = [v.buitenC == null ? null : t('functies.weer.graden', { graden: taal.getal(v.buitenC, 0) }), v.soort ? t(`niemand.weer.${v.soort}`) : null].filter(Boolean).join(', ');
  return `<p class="fw-nu" data-weer-nu role="status">${esc(wat ? t('functies.weer.nu', { wat }) : t('functies.weer.werkt'))}</p>`;
}

function weer() {
  const bronnen = info.gevonden.weerbronnen ?? [];
  // Open-Meteo voorop (besluit 130): werkt voor elk huis. De rest onder "Andere bron".
  const meteo = bronnen.find((b) => b.id === 'open-meteo');
  const andere = bronnen.filter((b) => b.id !== 'open-meteo');
  const anderGekozen = concept.weer.bron !== 'open-meteo';
  return `<h2 class="kop-2">${esc(t('w.weer'))}</h2>
    ${meteo ? keuzes(t('functies.weer.bron'), 'weerBron', [['open-meteo', t('functies.weer.meteo')]], concept.weer.bron) : ''}
    ${weerNuZin()}
    <p class="mini">${esc(t((zon?.panelen ?? []).length ? 'functies.weer.waarvoor' : 'functies.weer.waarvoorZonder'))}</p>
    <details ${anderGekozen ? 'open' : ''}><summary class="mini" style="cursor: pointer; font-weight: 700; color: var(--zacht)">${esc(t('functies.weer.andere'))}</summary>
      <div class="boven-8">${keuzes(t('functies.weer.andereLabel'), 'weerBron', [...andere.map((b) => [b.id, b.naam]), [null, t('functies.weer.geen')]], concept.weer.bron)}</div>
    </details>
    <span class="veldnaam">${esc(t('functies.weer.perUur'))}</span>
    ${keuzes(t('functies.weer.perUurLabel'), 'weerUren', [[true, t('functies.weer.bewaren')], [false, t('functies.weer.nietBewaren')]], concept.weer.uren !== false)}
    <p class="mini">${esc(t('functies.weer.uitleg'))}</p>`;
}

/** Meldingen (besluit 149): onder welk percentage een batterij of filter een melding geeft. */
const DREMPELS = () => [[null, t('w.nooit')], [5, '5%'], [10, '10%'], [20, '20%'], [30, '30%']];
/*
 * Meldingen (besluit 346, schets Wand-Instellingen-Meldingen): alles wat de bel
 * kent, in groepen, met een schakelaar per soort. Rook, een meter en wat niet
 * klopt staan altijd aan; batterij en filter houden hun grens. Wat je huis niet
 * heeft (geen auto, geen thuisaccu, geen panelen), staat er niet.
 */
const MELD_ALTIJD = 'altijd';
function meldGroepen() {
  const opslag = huisData?.opslag;
  const heeft = {
    panelen: (zon?.panelen ?? []).length > 0,
    accu: !!opslag?.batterij,
    auto: (opslag?.autos ?? []).length > 0,
    comfort: (bewoners?.bewoners ?? []).length > 1,
    co2: (huisData?.etages ?? []).some((e) => e.ruimtes.some((r) => r.co2Ppm != null)),
    mijlpaal: site?.migrating === true,
  };
  const rij = (soort, keuze = soort) => ({ soort, keuze });
  const groep = (id, rijen) => ({ id, rijen: rijen.filter((x) => heeft[x.soort] !== false) });
  return [
    groep('veiligheid', [rij('rook', MELD_ALTIJD), rij('co2')]),
    groep('apparaten', [rij('nieuw'), rij('weg'), rij('stil'), rij('batterij', 'grens'), rij('filter', 'grens')]),
    groep('energie', [rij('meter', MELD_ALTIJD), rij('sluip'), rij('panelen'), rij('stekker'), rij('accu'), rij('auto')]),
    groep('sunarc', [rij('klopt', MELD_ALTIJD), rij('comfort'), rij('versie'), rij('mijlpaal')]),
  ];
}
function meldRij({ soort, keuze }) {
  const m = concept.meldingen;
  const titel = t(`functies.mk.${soort}`);
  const zin = `<span><b>${esc(titel)}</b><small>${esc(t(`functies.mk.${soort}.zin`))}</small></span>`;
  if (keuze === MELD_ALTIJD) return `<div class="mk-rij">${zin}<span class="mk-altijd">${esc(t('functies.mk.altijd'))}</span></div>`;
  if (keuze === 'grens') return `<div class="mk-rij grens${m[soort] == null ? ' uit' : ''}">${zin}${keuzes(t('functies.mk.onder', { titel }), soort === 'batterij' ? 'drempelBatterij' : 'drempelFilter', DREMPELS(), m[soort])}</div>`;
  const aan = !m.uit.includes(soort);
  return `<div class="mk-rij${aan ? '' : ' uit'}">${zin}<button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${esc(titel)}" data-meld-schakel="${esc(soort)}"></button></div>`;
}
function meldingen() {
  const groepen = meldGroepen().filter((g) => g.rijen.length);
  const groepHtml = ({ id, rijen }) => `<section class="mk-groep"><h3>${esc(t(`functies.mk.groep.${id}`))}</h3>${rijen.map(meldRij).join('')}</section>`;
  const telefoon = `<a class="mk-tel" href="jij.html#meldingen"><span><b>${esc(t('functies.mk.telefoon'))}</b><small>${esc(t('functies.mk.telefoonZin'))}</small></span><span class="pijl" aria-hidden="true">›</span></a>`;
  const kop = `<div class="mk-kop"><h2 class="kop-2">${esc(t('w.meldingen'))}</h2><span>${esc(t('functies.mk.uitleg'))}</span></div>`;
  if (app.telStand()) return `${kop}${groepen.map(groepHtml).join('')}${telefoon}`;
  // Op de wand twee kolommen: links veiligheid en je apparaten, rechts energie en SunArc.
  const links = groepen.filter((g) => g.id === 'veiligheid' || g.id === 'apparaten');
  const rechts = groepen.filter((g) => g.id === 'energie' || g.id === 'sunarc');
  return `${kop}<div class="mk-twee"><div class="mk-kol">${links.map(groepHtml).join('')}${telefoon}</div><div class="mk-kol">${rechts.map(groepHtml).join('')}</div></div>`;
}

/*
 * Het geluid van de bel voor meldingen (belgeluid.js): alleen op een wand, en
 * van dit scherm. Elke keuze laat zich meteen horen.
 */
let nachtTijden = null;
function geluidDeel() {
  const g = window.belgeluid.keuze();
  if (!nachtTijden) {
    nachtTijden = { van: '23:00', tot: '07:00' };
    void window.belgeluid.nacht().then((n) => ((nachtTijden = n), teken()));
  }
  const uit = !g.aan;
  return `<h2 class="kop-2">${esc(t('functies.geluid.kop'))}</h2>
    <p class="uitleg">${esc(t('functies.geluid.uitleg'))}</p>
    ${keuzes(t('functies.geluid.kop'), 'geluid:aan', aanUit(), g.aan)}
    <span class="veldnaam">${esc(t('functies.geluid.welk'))}</span>
    ${keuzes(t('functies.geluid.welk'), 'geluid:welk', window.belgeluid.WELKE.map((w) => [w, t(`functies.geluid.${w}`)]), g.welk, uit)}
    <div class="stemrij onder"><div class="l"><b>${esc(t('functies.geluid.hard'))}</b></div><b class="waarde" data-geluid-hard-naam>${g.hard}%</b>
      <input type="range" min="10" max="100" step="5" value="${g.hard}" data-geluid-hard aria-label="${esc(t('functies.geluid.hard'))}" ${uit ? 'disabled' : ''}></div>
    <div class="mk-rij"><span><b>${esc(t('functies.geluid.nacht'))}</b><small>${esc(t('functies.geluid.nachtZin', nachtTijden))}</small></span><button type="button" class="schakelaar" role="switch" aria-checked="${g.nacht}" aria-label="${esc(t('functies.geluid.nacht'))}" data-geluid-nacht ${uit ? 'disabled' : ''}></button></div>
    <p class="mini">${esc(t('functies.geluid.tik'))}</p>`;
}
/** Een keuze voor het geluid van dit scherm: bewaren, en laten horen als het aan staat. */
function kiesGeluid(w, horen = true) {
  window.belgeluid.bewaar(w);
  teken();
  if (horen && window.belgeluid.keuze().aan) void window.belgeluid.speel().then((ok) => ok || groep.zegBewaard('fout', t('functies.geluid.kanNiet')));
  groep.zegBewaard('ok', t('functies.luister.bewaard'));
}

function delen() {
  const alle = alleDelen();
  if (isAssistent) return alle.filter((x) => ASSISTENT.includes(x.id));
  return alle.filter((x) => !ASSISTENT.includes(x.id));
}

function alleDelen() {
  if (!info || !concept) return [];
  const f = concept;
  const beelden = f.cameras.aan ? f.cameras.lijst.length : 0;
  const weerNaam = (info.gevonden.weerbronnen ?? []).find((b) => b.id === f.weer.bron)?.naam?.replace(' (via internet)', '') ?? t('w.geen');
  const s = f.deurbel.seconden;
  return [
    { id: 'cameras', titel: t('functies.cameras'), zin: f.cameras.aan ? t('functies.deel.inApp', { n: beelden }) : t('w.uit2'), stand: 'goed' },
    { id: 'deurbel', titel: t('w.deurbel'), zin: f.deurbel.aan ? t('instellingen.beeld', { duur: tijdschuif.seconden(s) }) : t('w.uit2'), stand: belZonderBeeld() ? 'mist' : 'goed' },
    { id: 'licht', titel: t('functies.licht'), zin: t((info.lichtMogelijk || info.schermMogelijk) && f.licht.bedienen ? 'instellingen.bedienen' : 'instellingen.alleenKijken'), stand: 'goed' },
    { id: 'weer', titel: t('w.weer'), zin: weerNaam, stand: f.weer.bron ? 'goed' : 'leeg' },
    { id: 'meldingen', titel: t('w.meldingen'), zin: meldZin(), stand: 'goed' },
    ...(app.telStand() ? [] : [{ id: 'belgeluid', titel: t('functies.geluid.kop'), zin: geluidZin(), stand: 'goed' }]),
    { id: 'praten', titel: t('functies.deel.praten'), zin: f.praten.taalmodel ? (info.gevonden.taalmodellen ?? []).find((m) => m.id === f.praten.taalmodel)?.naam ?? t('functies.deel.eigen') : t('functies.deel.vast'), stand: 'goed' },
    // Stem en luisteren (besluit 212): de stem van je huis, en "Hé huis".
    { id: 'stem', titel: t('functies.deel.stem'), zin: (stemmen?.opties ?? []).find((o) => o.id === stemGekozen())?.naam ?? t('functies.deel.vanzelf'), stand: 'goed' },
    // Te doen (besluit 216): de lijsten en agenda's van Home Assistant.
    { id: 'tedoen', titel: t('w.teDoen'), zin: f.tedoen?.aan ? t('functies.tedoen.zin', { n: ['boodschappen', 'todo', 'afval', 'gezin'].filter((k) => f.tedoen[k]).length }) : t('w.uit2'), stand: 'goed' },
  ];
}

/** Bij het geluid van de bel: welk geluid, of uit. */
const geluidZin = () => (window.belgeluid.keuze().aan ? t(`functies.geluid.${window.belgeluid.keuze().welk}`) : t('w.uit2'));

/** Hoeveel soorten de bel meldt (besluit 346): wat je kunt kiezen, en daarvan aan. */
function meldZin() {
  const m = concept.meldingen;
  const rijen = meldGroepen().flatMap((g) => g.rijen).filter((x) => x.keuze !== MELD_ALTIJD);
  const aan = rijen.filter((x) => (x.keuze === 'grens' ? m[x.soort] != null : !m.uit.includes(x.soort))).length;
  return aan === rijen.length ? t('functies.mk.alles') : t('functies.mk.zinAan', { aan, alle: rijen.length });
}

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, 0);
  if (!info || !concept) return;
  const nu = groep.tekenDelen(delen().map((x) => (x.id && nogTekst(x.id) ? { ...x, nog: nogTekst(x.id) } : x)));
  const vorm = { cameras, deurbel, licht, weer, praten, stem: stemVorm, tedoen: teDoenVorm, meldingen, belgeluid: geluidDeel }[nu]?.() ?? '';
  // Terug naar standaard (besluit 204): rechtsboven, alleen als dit deel afwijkt van wat de app voorstelt.
  const terug = afwijkend(nu) ? `<button type="button" class="knop stdknop" data-standaard-deel="${esc(nu)}">${esc(t('w.terugNaarStandaard'))}</button>` : '';
  $$('[data-vorm]').forEach((el) => {
    el.innerHTML = terug + nogKlaar(nu) + vorm;
    el.classList.toggle('metstd', !!terug);
  });
  // Geen opsomming meer ernaast (besluit 344): dan is er ook geen knop Hulp.
  $$('[data-naast]').forEach((el) => (el.innerHTML = ''));
}
/** Welke instellingen bij een deel horen (besluit 204), om ze terug te zetten naar het voorstel. */
const STANDAARD_DEEL = { cameras: ['cameras'], deurbel: ['deurbel'], licht: ['licht', 'schermen'], weer: ['weer'], meldingen: ['meldingen'], praten: ['praten'] };
function afwijkend(deel) {
  const sleutels = STANDAARD_DEEL[deel];
  return !!sleutels && sleutels.some((s) => info.voorstel?.[s] != null && JSON.stringify(concept[s]) !== JSON.stringify({ ...info.voorstel[s], ...vulAan(s, concept[s], info.voorstel[s]) }));
}
/** Velden die het voorstel niet noemt maar het concept wel (zoals een lege lijst): die tellen niet als afwijking. */
function vulAan(s, nu, voorstel) {
  return Object.fromEntries(Object.keys(nu ?? {}).filter((k) => !(k in voorstel)).map((k) => [k, nu[k]]));
}

function bewaar() {
  groep.bewaarStraks(async () => {
    const uit = await groep.stuur('api/functies', concept);
    if (uit?.ok) {
      info = uit.antwoord;
      metBellen(info.voorstel);
      metBellen(info.instellingen);
    }
    if (uit?.ok) void haalWeerNu().then(teken);
    return uit;
  });
}

/* ------------------------------------------------------------ doen */

document.addEventListener('click', (e) => {
  if (klaarstappen.klik(e, laadKlaar)) return;
  const knop = e.target.closest('button');
  if (!knop || knop.disabled || !concept) return;
  // Terug naar standaard (besluit 204): dit deel weer zoals de app het voorstelt.
  if (knop.dataset.standaardDeel) {
    for (const s of STANDAARD_DEEL[knop.dataset.standaardDeel] ?? []) if (info.voorstel?.[s] != null) concept[s] = JSON.parse(JSON.stringify(info.voorstel[s]));
    teken();
    bewaar();
    return;
  }
  if (knop.hasAttribute('data-geluid-nacht')) return kiesGeluid({ nacht: knop.getAttribute('aria-checked') !== 'true' }, false);
  // Een deurbel aan of uit; de laatste uit is de deurbel uit.
  if (knop.dataset.bel) {
    const m = info.gevonden.melders.find((x) => x.id === knop.dataset.bel);
    const bellen = concept.deurbel.bellen;
    bellenGekozen(bellen.some((b) => b.melder === m.id) ? bellen.filter((b) => b.melder !== m.id) : [...bellen, { melder: m.id, camera: m.camera ?? null }]);
    if (!concept.deurbel.bellen.length) concept.deurbel.aan = false;
    teken();
    return bewaarMetBel();
  }
  // Een soort melding aan of uit (besluit 346).
  if (knop.dataset.meldSchakel) {
    const soort = knop.dataset.meldSchakel;
    const aan = knop.getAttribute('aria-checked') !== 'true';
    concept.meldingen.uit = aan ? concept.meldingen.uit.filter((x) => x !== soort) : [...concept.meldingen.uit, soort];
    teken();
    bewaar();
    return;
  }
  if (knop.dataset.inApp) return void inApp(knop.dataset.inApp, knop.getAttribute('aria-pressed') !== 'true');
  // Dit scherm luistert (besluit 150): alleen in deze browser, niet bij de dienst.
  if (knop.dataset.hier) {
    try {
      localStorage.setItem('sc-luisteren', knop.dataset.hier);
    } catch {
      // Dan niet.
    }
    // Aan: meteen beginnen, zonder de pagina te verversen.
    if (knop.dataset.hier === 'aan' && !window.luisteren) {
      const sc = document.createElement('script');
      sc.src = 'luisteren.js';
      document.head.appendChild(sc);
    }
    teken();
    return groep.zegBewaard('ok', t(knop.dataset.hier === 'aan' ? 'functies.luistertNu' : 'functies.luistertNiet'));
  }
  // Proberen (besluit 148): één vraag aan het gekozen taalmodel, er verandert niets.
  if (knop.hasAttribute('data-proef') && concept.praten.taalmodel) {
    proef = 'bezig';
    teken();
    void haal(`api/praten/proef?model=${encodeURIComponent(concept.praten.taalmodel)}`).then(
      (r) => ((proef = r), (teller = null), teken()),
      () => ((proef = { vast: t('functies.praten.geenAntwoord'), eigen: null }), teken()),
    );
    return;
  }
  if (knop.dataset.kies) {
    const w = JSON.parse(knop.dataset.waarde);
    const s = knop.dataset.kies;
    // De wachttijd hoort bij dit scherm (besluit 208), niet bij de dienst.
    if (s.startsWith('geluid:')) return kiesGeluid({ [s.slice(7)]: w });
    if (s === 'wachttijd') return bewaarHier('sc-wachttijd', w, t('functies.luister.bewaard'));
    // Vrouw of man in beeld (besluit 212): alleen de lijst, er wordt niets bewaard.
    if (s === 'stemGeslacht') return void ((geslacht = w), teken());
    if (s === 'camerasAan') concept.cameras.aan = w;
    else if (s === 'belAan') {
      concept.deurbel.aan = w;
      // Aanzetten zonder keuze: elke deurbel met een eigen camera, en anders de eerste.
      if (w && !concept.deurbel.bellen.length) {
        const alle = info.gevonden.melders;
        const met = alle.filter((m) => m.zeker && m.camera);
        bellenGekozen((met.length ? met : alle.slice(0, 1)).map((m) => ({ melder: m.id, camera: m.camera ?? null })));
      }
    } else if (s === 'schermAan') concept.deurbel.schermAan = w;
    else if (s === 'lichtAan') concept.licht.bedienen = w;
    else if (s === 'schermenAan') concept.schermen.bedienen = w;
    else if (s === 'weerBron') concept.weer.bron = w;
    else if (s === 'weerUren') concept.weer.uren = w;
    else if (s === 'taalmodel') {
      concept.praten.taalmodel = w;
      proef = null;
    } else if (s === 'pratenBedienen') concept.praten.bedienen = w;
    // De klimaatbrug (besluit 210): de knoppen van je eigen regeling, tot stap B.
    else if (s === 'pratenKlimaat') concept.praten.klimaat = w;
    // Te doen (besluit 216): aan of uit, en welke lijst en agenda wat is.
    else if (s.startsWith('tedoen:')) concept.tedoen[s.slice(7)] = w;
    else if (s === 'spraak') concept.praten.spraak = w;
    else if (s === 'stemBron') concept.praten.stem = w;
    else if (s === 'stemVerstaan') concept.praten.verstaan = w;
    else if (s === 'drempelBatterij') concept.meldingen.batterij = w;
    else if (s === 'drempelFilter') concept.meldingen.filter = w;
    else if (s.startsWith('camera:')) {
      // Per camera één beeld: het andere beeld van dezelfde camera gaat eruit.
      const c = info.gevonden.cameras[Number(s.slice(7))];
      const anders = new Set(c.beelden.map((b) => b.id));
      concept.cameras.lijst = concept.cameras.lijst.filter((id) => !anders.has(id));
      if (w) concept.cameras.lijst.push(w);
    }
    teken();
    // Een deurbel aan zonder melder of beeld kan de dienst niet bewaren: eerst kiezen.
    bewaarMetBel();
  }
});
/** Bewaren, tenzij een deurbel nog geen camera heeft: dan eerst kiezen. */
function bewaarMetBel() {
  const zonder = belZonderBeeld();
  if (zonder) return groep.zegBewaard('fout', t('functies.kiesDeurbel', { naam: zonder }));
  bewaar();
}

/* ------------------------------------------------- stem kiezen en horen (besluit 212) */

let speler = null;
/** Een stem laten horen: uit Home Assistant, of die van het apparaat zelf. */
function speelStem(id, knop) {
  speler?.pause();
  window.speechSynthesis?.cancel();
  $$('.speel.speelt').forEach((k) => k.classList.remove('speelt'));
  const zin = stemmen?.voorbeeld?.[taal.code] ?? stemmen?.voorbeeld?.nl ?? '';
  const klaar = () => knop.classList.remove('speelt');
  knop.classList.add('speelt');
  if (id === 'apparaat') {
    // De stem van dit scherm zelf, of Fully Kiosk aan de wand; zonder stem zeggen we dat, in plaats van stilte.
    if (!app.kanApparaatSpreken()) {
      klaar();
      groep.zegBewaard('fout', t('functies.stem.geenApparaat'));
      return;
    }
    void app.zegMetApparaat(zin.replace(/(\d+),(\d)/g, '$1 komma $2'), taal.code).then((gelukt) => {
      klaar();
      if (!gelukt) groep.zegBewaard('fout', t('functies.stem.geenApparaat'));
    });
    return;
  }
  speler = new Audio(`api/stem?tekst=${encodeURIComponent(zin)}&taal=${taal.code}&keuze=${encodeURIComponent(id)}`);
  speler.onended = klaar;
  speler.onerror = () => {
    klaar();
    groep.zegBewaard('fout', t('functies.stem.lukteNiet'));
  };
  speler.play().catch(klaar);
}

document.addEventListener('click', (e) => {
  const speel = e.target.closest?.('[data-stem-speel]');
  if (speel) {
    e.stopPropagation();
    return speelStem(speel.dataset.stemSpeel, speel);
  }
  // Nog meer stemmen: de hele lijst, er wordt niets bewaard.
  if (e.target.closest?.('[data-stem-meer]')) return void ((alleStemmen = true), teken());
  // Het model van Whisper: zijn instellingen in Home Assistant.
  const model = e.target.closest?.('[data-ha-model]');
  if (model) return void app.naarHAScherm(model.dataset.haModel);
  const kies = e.target.closest?.('[data-stem-kies]');
  if (!kies || !concept) return;
  concept.praten.stemKeuze = kies.dataset.stemKies;
  // Wie al luistert of praat, gebruikt meteen de nieuwe stem.
  window.luisteren?.stemOpnieuw?.();
  teken();
  bewaar();
  speelStem(kies.dataset.stemKies, kies.querySelector('[data-stem-speel]'));
}, true);

// De helderheid: het getal loopt mee met de schuif, bewaard bij loslaten (besluit 206).
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.matches?.('[data-gevoelig]')) el.parentElement.querySelector('[data-gevoelig-naam]').textContent = t(`functies.luister.stand${el.value}`);
});

/** Een schuif van dit scherm (besluit 208): alleen in deze browser, en meteen in gebruik. */
function bewaarHier(sleutel, waarde, zin) {
  try {
    localStorage.setItem(sleutel, waarde);
  } catch {
    // Dan alleen voor nu.
  }
  window.luisteren?.opnieuw?.();
  teken();
  groep.zegBewaard('ok', zin);
}

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches?.('[data-geluid-hard]')) return kiesGeluid({ hard: Number(el.value) });
  if (el.matches?.('[data-gevoelig]')) return bewaarHier('sc-gevoeligheid', String(el.value), t('functies.luister.bewaard'));
  // Te doen (besluit 216): welke lijst of agenda wat is, uit een keuzelijst.
  if (el.matches?.('[data-tedoen-keus]') && concept) {
    concept.tedoen[el.dataset.tedoenKeus] = el.value || null;
    teken();
    return bewaar();
  }
  const veld = e.target.closest('[data-bel-camera]');
  if (!veld || !concept) return;
  bellenGekozen(concept.deurbel.bellen.map((b) => (b.melder === veld.dataset.belCamera ? { ...b, camera: veld.value || null } : b)));
  teken();
  bewaarMetBel();
});

/* ------------------------------------------------------------ starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);
addEventListener('hashchange', teken);

app.start('instellingen');
void laad();


