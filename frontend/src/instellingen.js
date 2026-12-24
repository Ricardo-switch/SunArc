/*
 * Instellingen (besluit 130; sinds besluit 321 in vier tegels, schets
 * Wand-Instellingen-Vier #tegels). Achter het tandwiel: de stand als één regel,
 * en vier groepen met hun onderdelen als knoppen, elk met wat er nu staat.
 * Bedienen doe je in het huis; hier stel je in.
 */
'use strict';

const { $$, nl, esc, haal } = app;

/** Alles wat de pagina leest, per deur; null zolang die niets gaf. */
const d = { energie: null, aansluiting: null, huis: null, functies: null, comfort: null, site: null, sessie: null, export: null, health: null, zon: null, bewoners: null, divergence: null, sluip: null, klaar: null, tekening: null, helpen: null, indeling: null, zonVerdelen: null };

async function laadAlles() {
  const deuren = { energie: 'api/energie', aansluiting: 'api/aansluiting', huis: 'api/huis', functies: 'api/functies', comfort: 'api/comfort', site: 'api/site', sessie: 'api/sessie', export: 'api/export/info', health: 'api/health', zon: 'api/zon', bewoners: 'api/bewoners', divergence: 'api/divergence', sluip: 'api/sluipverbruik', klaar: 'api/klaarzetten', tekening: 'api/huistekening', helpen: 'api/helpen', indeling: 'api/indeling', zonVerdelen: 'api/zon-verdelen' };
  const r = await Promise.allSettled(Object.values(deuren).map((p) => haal(p)));
  Object.keys(deuren).forEach((k, i) => {
    if (r[i].status === 'fulfilled') d[k] = r[i].value;
  });
  teken();
}

/* ------------------------------------------------- de stand, één regel */

/*
 * Instellingen in vier tegels (schets Wand-Instellingen-Vier #tegels, goedgekeurd
 * 17 november 2026). Bovenaan de stand als één regel: de zonnewaaier van Hoe ver
 * je huis is en wat er nog mist (het eerste, met een knop). De hele regel
 * opent Wat je huis kan (eerst stond er ook een tweede knop
 * naar dezelfde pagina).
 */
function standregel() {
  // Dezelfde som als Wat je huis kan: stand.eerstDit en stand.erbij.
  const mis = isGast() ? [] : stand.eerstDit(d);
  const v = window.waaier ? stand.voortgang(d) : null;
  // Eén getal (besluit 350): het percentage in de waaier. Wat mist staat als zin, zonder te tellen.
  const titel = mis.length ? mis[0].wat : t('instellingen.allesGoed');
  const zin = mis.length ? mis[0].zin ?? '' : v && stand.erbij(d).length ? t('inst4.kanNog') : '';
  const waaierDeel = v?.onderwerpen.length ? `<svg viewBox="0 0 190 110" aria-hidden="true" data-mini></svg>` : '';
  const doe = mis.length ? `<a class="doe" href="${mis[0].href}">${esc(mis[0].knop)}</a>` : '';
  return `<a class="hoever" href="huis-kan.html">${waaierDeel}<span class="tekst"><b>${mis.length ? '' : '<i class="punt" aria-hidden="true"></i>'}${esc(titel)}</b><span class="zin">${esc(zin)}</span></span><span class="pijl" aria-hidden="true">›</span></a>${doe}`;
}

/* --------------------------------------------------------- de tegels */

const ICOON = {
  jehuis: iconen.svg('thuis'),
  klimaat: iconen.svg('comfort'),
  energie: iconen.svg('zon'),
  app: iconen.svg('inloggen'),
};

const euro = (v) => (v == null ? null : `${taal.valuta()} ${nl(v, 2)}`);

/** Kamers binnen, en wat buiten ligt apart, zoals Welkom bij Inrichten het telt (F17). */
function kamersZin() {
  const etages = (d.huis?.etages ?? []).filter((e) => e.id !== 'buiten');
  const binnen = etages.flatMap((e) => (e.ruimtes ?? []).filter((r) => !huismodel.isBuiten(e, r))).length;
  const buiten = (d.huis?.etages ?? []).flatMap((e) => (e.ruimtes ?? []).filter((r) => huismodel.isBuiten(e, r))).length;
  return buiten ? `${binnen} ${t('inr.tel.kamersBuiten', { n: binnen, buiten })}` : t('instellingen.kamers', { n: binnen });
}

/** Wat er nu staat, per knop: [label, wat er staat, adres]. Null als het nog niet geladen is. */
function knoppenVan(id) {
  const kamers = (d.huis?.etages ?? []).flatMap((e) => e.ruimtes ?? []);
  const laden = '…';
  switch (id) {
    case 'jehuis': {
      const etages = (d.huis?.etages ?? []).filter((e) => e.id !== 'buiten' && e.ruimtes?.length).length;
      const apps = kamers.reduce((n, r) => n + r.apparaten.length, 0);
      const zonder = d.huis?.zonderRuimte?.length ?? 0;
      const bron = d.tekening?.bron ? t(`ht.bron.${d.tekening.bron}`) : null;
      return [
        [t('inst4.vorm'), bron ?? (d.tekening ? t('instellingen.nogKiezen') : laden), 'jehuis.html#bg/vorm'],
        [t('jehuis.tabKamers'), d.huis ? `${t('instellingen.etages', { n: etages })}, ${kamersZin()}` : laden, 'jehuis.html#bg'],
        [t('inst4.waar'), d.huis ? (zonder ? t('instellingen.vanTotaal', { a: apps, b: apps + zonder }) : t('inst4.allePlek', { n: apps })) : laden, 'jehuis.html#bg/apparaten'],
      ];
    }
    case 'klimaat': {
      const c = d.comfort;
      const dd = c?.dagdelen;
      const eerst = c?.voorrang?.verwarmen?.[0];
      const naam = (zoneId) => c?.kamers?.find((k) => k.id === zoneId)?.naam ?? zoneId;
      const aircos = d.helpen?.aircos?.length ?? 0;
      const soortVw = d.aansluiting?.antwoorden?.verwarming?.soort;
      return [
        [t('inst4.hoeWarm'), c ? t('inst4.kamersMee', { n: c.kamers.length }) : laden, 'comfort.html'],
        [t('instellingen.dagdelen'), dd ? t('w.tot', { van: `${dd.dag}:00`, tot: `${dd.nacht}:00` }) : laden, 'comfort.html#dagdelen'],
        [t('comfort.voorrang'), eerst ? t('inst4.eerst', { naam: naam(eerst).toLowerCase() }) : c ? t('inst4.geenVoorrang') : laden, 'comfort.html#voorrang'],
        // Afwezig en vakantie staat op de pagina Klimaat; op de tegel maakte het plaats voor Verwarming (besluit 350).
        [t('klimaat.meten'), metenZin() ?? laden, 'comfort.html#meten'],
        // De soort verwarming (besluit 350): van Energie naar Klimaat.
        [t('energie.verwarming'), soortVw ? t(`energie.soort.${soortVw}`) : d.aansluiting ? t('instellingen.nogKiezen') : laden, 'comfort.html#verwarming'],
        ...(aircos ? [[t('regeling.helpen'), t('inst4.aircos', { n: aircos }), 'comfort.html#helpen']] : []),
      ];
    }
    case 'energie': {
      const a = d.aansluiting;
      const zAntwoord = a?.antwoorden?.zekering;
      // "Weet ik niet" is geen zekering: dan die uit de configuratie, of nog kiezen.
      const z = (zAntwoord && zAntwoord !== 'weetniet' ? zAntwoord : null) ?? a?.configuratie?.zekering ?? null;
      const omv = a?.antwoorden?.omvormers?.length ?? 0;
      const p = d.energie?.instellingen?.prijzen;
      return [
        // Zoals de delen van Energie: Zonnepanelen staat hier (stap 4), het dak zelf teken je bij Je huis › Vorm;
        // De zon verdelen is de ene plek voor op zon. De soort verwarming staat sinds besluit 350 bij Klimaat.
        [t('inst4.daken'), panelenZin() ?? (a ? t('instellingen.nogKiezen') : laden), 'energie.html#panelen'],
        [t('zv.titel'), d.zonVerdelen ? t('zv.inLijst', { n: d.zonVerdelen.lijst.length }) : laden, 'energie.html#zon'],
        [t('w.aansluiting'), z ? `${z.fasen} × ${z.ampere} A` : a ? t('instellingen.nogKiezen') : laden, 'energie.html#aansluiting'],
        [t('energie.meters'), a ? (omv ? t('inst4.omvormers', { n: omv }) : t('inst4.slimmeMeter')) : laden, 'energie.html#meters'],
        [t('inst4.prijzen'), euro(p?.stroom) ?? (d.energie ? t('instellingen.nogInvullen') : laden), 'energie.html#prijzen'],
      ];
    }
    case 'app': {
      const f = d.functies?.instellingen ?? d.functies?.voorstel;
      const namen = d.bewoners ? d.bewoners.bewoners.map((b) => b.naam).join(', ') || t('instellingen.nogNiemand') : laden;
      return [
        [t('inst4.bewoners'), namen, 'bewoners.html'],
        // SunArc met een eigen icoon, zonder Home Assistant eromheen (besluit 441).
        [t('la.kop'), t('la.knopZin'), 'losseapp.html'],
        [t('groep.assistent'), f ? t(f.praten?.taalmodel ? 'functies.deel.eigen' : 'functies.deel.vast') : laden, 'functies.html?groep=assistent'],
        // Extra's: hoeveel er aan staat, niet alleen het weer; Te doen staat er sinds versie 0.309.2 ook (besluit 407).
        [t('inst4.licht'), f ? extrasZin(f) : laden, 'functies.html'],
        // Meldingen staat bij Extra's, en niet nog eens los op de tegel (besluit 352).
        // Inrichten staat hier niet meer (besluit 323): de standpagina biedt het aan, en Klaarzetten staat bij Kan er nog bij (besluit 322).
        // De back-up staat bij Je gegevens, met het logboek en Opnieuw beginnen; de versie apart (besluit 407).
        [t('w.jeGegevens'), d.export?.bestanden != null ? t('toegang.dagenBewaard', { n: d.export.bestanden }) : d.export ? '' : laden, 'toegang.html#gegevens'],
        [t('over.versieKop'), app.versieNummer(d.health?.versie) ?? laden, 'toegang.html#versie'],
      ];
    }
    default:
      return [];
  }
}

/** Wat er bij Extra's aan staat: camera's, deurbel, licht en screens, het weer en Te doen. */
function extrasZin(f) {
  const aan = [f.cameras?.aan, f.deurbel?.aan, f.licht?.bedienen !== false, f.weer?.bron != null, f.tedoen?.aan];
  return t('functies.mk.zinAan', { aan: aan.filter(Boolean).length, alle: aan.length });
}

/** Meten en regeling kort, zoals het deel bij Klimaat: hoeveel kamers een eigen regeling hebben, en hoeveel meedoen. */
function metenZin() {
  const basis = d.indeling?.indeling ?? d.indeling?.voorstel;
  if (!basis) return null;
  const kamers = basis.kamers.filter((k) => k.etage !== 'buiten' && !huismodel.isBuiten({ id: k.etage }, k));
  return t('klimaat.meten.zin', { eigen: kamers.filter((k) => !k.meedoenMet && k.regelzone).length, mee: kamers.filter((k) => k.meedoenMet).length });
}

/** De panelen kort: hoeveel, of de vlakken uit de configuratie, of wat Inrichten bevestigde. */
function panelenZin() {
  const a = d.aansluiting;
  const aantal = a?.antwoorden?.panelen?.aantal;
  // Een ligging die je bij Inrichten bevestigde, telt ook ("Klopt" gaf hier toch "nog kiezen").
  const lig = ['bevestigd', 'configuratie'].includes(a?.ligging?.stand) ? a.ligging.nu : null;
  return aantal ? (a.antwoorden.panelen.ligging === 'beide' ? t('instellingen.tweeKanten', { n: aantal }) : t('inst4.panelen', { n: aantal })) : (a?.configuratie?.panelen ?? []).length ? t('instellingen.vlakken', { n: a.configuratie.panelen.length }) : lig ? (lig.vermogenKort ?? lig.vermogen ?? lig.richting ?? null) : null;
}

/*
 * Vier tegels (schets #tegels): Je huis, Klimaat, Energie, App en bewoners. Elke
 * tegel een kop die naar de groep gaat, en de onderdelen als knoppen met wat er
 * nu staat. Wat mist, telt per tegel (de groepen van Nog te doen vallen erin).
 */
const TEGELS = [
  ['jehuis', 'jehuis.html', ['huis']],
  ['klimaat', 'comfort.html', ['comfort']],
  ['energie', 'energie.html', ['energie']],
  ['app', 'toegang.html', ['functies', 'assistent', 'toegang', 'inrichten', 'klaarzetten']],
];

function groepen() {
  const mis = isGast() ? [] : stand.eerstDit(d);
  // Een gast (besluit 151) ziet alleen App en bewoners.
  return TEGELS.filter(([id]) => !isGast() || id === 'app').map(([id, href, oud]) => {
    const hier = mis.filter((x) => oud.includes(x.groep));
    const n = hier.length;
    // Wat mist, staat bovenaan de tegel met een tik ernaartoe ("1 mist", maar wat?).
    const mistKnoppen = hier.map((x) => `<a class="deelknop mist" href="${x.href}"><span><b><i class="stip" aria-hidden="true"></i>${esc(x.wat)}</b><span>${esc(x.zin)}</span></span><span class="pijl" aria-hidden="true">›</span></a>`).join('');
    const knoppen = mistKnoppen + knoppenVan(id)
      .map(([naam, waarde, adres]) => `<a class="deelknop" href="${adres}"><span><b>${esc(naam)}</b><span>${esc(waarde ?? '')}</span></span><span class="pijl" aria-hidden="true">›</span></a>`)
      .join('');
    return `<section class="glas tegel${n ? ' aandacht' : ''}" data-tegel="${id}">
      <a class="titel" href="${href}"><span class="icoon">${ICOON[id]}</span><span class="kop"><h3>${esc(t(`inst4.${id}`))}</h3><span class="zin">${esc(t(`inst4.${id}Zin`))}</span></span>${n ? `<span class="stand mis">${esc(t('inst4.tegelMist'))}</span>` : ''}<span class="pijl" aria-hidden="true">›</span></a>
      <div class="deelknoppen">${knoppen}</div>
    </section>`;
  }).join('');
}

/* -------------------------------------------------------------- zoeken */

const ZOEKVELD = `<label class="zoek"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" data-zoek placeholder="${esc(t('instellingen.zoek'))}" aria-label="${esc(t('instellingen.zoekLabel'))}" autocomplete="off"></label><div class="gevonden" data-gevonden hidden></div>`;

function toonGevonden(veld) {
  const vak = veld.closest('[data-zoekvak]').querySelector('[data-gevonden]');
  const lijst = stand.zoek(veld.value, d);
  vak.hidden = veld.value.trim().length < 2;
  vak.innerHTML = lijst.length ? lijst.map((z) => `<a href="${z.href}">${esc(z.titel)}<span>${esc(z.waar)}</span></a>`).join('') : `<p>${esc(t('instellingen.nietsGevonden'))}</p>`;
}

/* ------------------------------------------------------------ tekenen */

/** Een gast (besluit 151): kijkt mee, en verandert geen instellingen. */
const isGast = () => d.bewoners?.ik?.soort === 'gast';
const GAST = `<h2 class="kop-3">${esc(t('instellingen.gast'))}</h2><p class="mini geen-marge boven-4">${esc(t('instellingen.gastZin'))}</p>`;

function tekenNu() {
  app.schaal();
  app.luchtVan(d.zon, 0);
  // Zoeken leidt een gast alleen naar pagina's die hij niet kan gebruiken.
  $$('[data-zoekvak]').forEach((el) => (el.hidden = isGast()));
  // Een bewoner die geen hoofdgebruiker of beheerder is (besluit 351): zijn profiel en comfort wel, de rest niet.
  // De wand met alleen gasten thuis (besluit 351): dan alleen bedienen.
  const ikNu = d.bewoners?.ik;
  const kijkZin = ikNu?.alleenBedienen ? 'instellingen.wandGasten' : ikNu?.soort === 'bewoner' && ikNu.magBeheren !== true ? 'instellingen.alleenProfiel' : null;
  $$('[data-kan]').forEach((el) => (el.innerHTML = isGast() ? `<div class="gast">${GAST}</div>` : `${standregel()}${kijkZin ? `<p class="mini geen-marge boven-4">${esc(t(kijkZin))}</p>` : ''}`));
  const v = $$('[data-mini]').length ? stand.voortgang(d) : null;
  $$('[data-mini]').forEach((svg) => waaier.teken(svg, { groepen: v.groepen, cx: 95, cy: 104, r0: 32, R: 92, getal: `${v.totaal}%`, groei: false, knoppen: false }));
  $$('[data-groepen]').forEach((el) => (el.innerHTML = groepen()));
  // Jij (besluit 181): je profiel; een gast heeft er geen, een scherm alleen hoe de app eruitziet.
  const ik = d.bewoners?.ik ?? null;
  const naam = ik?.soort === 'bewoner' && ik.naam ? ik.naam : t(ik?.soort === 'scherm' ? 'w.ditScherm' : 'jij.kop');
  const letter = ik?.soort === 'bewoner' && ik.naam ? `<span class="jijrondje" aria-hidden="true">${esc(ik.naam.charAt(0).toUpperCase())}</span>` : '';
  const onder = t(ik?.soort === 'bewoner' ? 'instellingen.jijBewoner' : 'instellingen.jijScherm');
  $$('[data-jijregel]').forEach((el) => {
    el.hidden = isGast();
    el.innerHTML = `${letter}<span><b>${esc(naam)}</b><span>${esc(onder)}</span></span><span class="pijl" aria-hidden="true">›</span>`;
  });
  $$('[data-jijpil]').forEach((el) => {
    el.hidden = isGast() || ik?.soort !== 'bewoner';
    el.innerHTML = `${letter}${esc(naam)}`;
  });
  // Het zoekveld één keer neerzetten: anders verdwijnt wat je typt.
  $$('[data-zoekvak]').forEach((el) => {
    if (!el.querySelector('[data-zoek]')) el.innerHTML = ZOEKVELD;
  });
}

/* -------------------------------------------------------------- starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);

app.start('instellingen');
document.addEventListener('input', (e) => {
  if (e.target.matches('[data-zoek]')) toonGevonden(e.target);
});
document.addEventListener('keydown', (e) => {
  if (!e.target.matches?.('[data-zoek]')) return;
  if (e.key === 'Enter') {
    const eerste = e.target.closest('[data-zoekvak]').querySelector('[data-gevonden] a');
    if (eerste) location.href = eerste.getAttribute('href');
  } else if (e.key === 'Escape') {
    e.target.value = '';
    toonGevonden(e.target);
  }
});
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('[data-zoekvak]')) $$('[data-gevonden]').forEach((el) => (el.hidden = true));
});
void laadAlles();
setInterval(() => void laadAlles(), 5 * 60_000);
