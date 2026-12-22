/*
 * Sluipverbruik (besluit 192, schets Wand-Sluipverbruik en Tel-Sluipverbruik).
 * Wat het huis 's nachts gebruikt als er niets draait, uit de nachten van de
 * slimme meter. Alles komt kant-en-klaar uit de dienst (`api/sluipverbruik`);
 * de pagina kiest alleen welke nachten in beeld staan en tekent ze.
 *
 * Zonder eigen meter per apparaat noemt de app geen oorzaak (besluit 88): de
 * bewoner kan zelf zeggen wat het is, of dat hij het niet weet. Wat de app wel
 * meet, zoals een laadpaal, telt de dienst zelf af (besluit 421): de staaf
 * toont dat deel grijs, en alles rekent met wat er zonder overbleef (`restW`).
 */
'use strict';

const { $$, nl, esc, haal, deur } = app;
const { t } = taal;

let r = null;
let fout = null;
let telling = null;
let zon = null;
let voork = null;
/** Nachten of maanden, en hoeveel vensters van 30 nachten terug. */
const keuze = { blik: 'nachten', terug: 0 };
/** De bewoner typt wat het is (besluit 88). */
let zeggen = false;
/** De aangetikte staaf: de dag van een nacht of de maand, of null. */
let gekozen = null;

const VENSTER = 30;
const GRENS = 50;
const W = (w) => `${Math.round(w)}`;
/** Wat er van een nacht overbleef zonder wat de app zelf meet (besluit 421). */
const rest = (n) => n.restW ?? n.w;
const groot = (z) => z.charAt(0).toUpperCase() + z.slice(1);
const GEMETEN_KLEUR = 'rgba(201,212,223,0.5)';
/** "Tesla laadde met 2850 W", per gemeten apparaat. */
const gemetenZin = (n) => (n.gemeten ?? []).map((g) => t('sluip.laadde', { naam: g.naam, w: W(g.w) })).join(', ');
const euro = (n) => `${taal.valuta()} ${nl(n, 0)}`;
const kwh = (n) => nl(n, 0);
const datum = (dag, jaar = false) => new Date(`${dag}T12:00:00Z`).toLocaleDateString(taal.locale, { day: 'numeric', month: 'long', ...(jaar ? { year: 'numeric' } : {}), timeZone: 'UTC' });
const maandNaam = (m, jaar = true) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(taal.locale, { month: 'long', ...(jaar ? { year: 'numeric' } : {}), timeZone: 'UTC' });
const maandKort = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(taal.locale, { month: 'short', timeZone: 'UTC' }).replace('.', '');

async function laad() {
  try {
    const res = await fetch('api/sluipverbruik', { cache: 'no-store', headers: { 'x-taal': taal.code } });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      r = body;
      fout = null;
    } else {
      fout = body.wachten ?? body.fout ?? t('sluip.nogNiet');
      // Nog geen week aan nachten: aftellen, zoals op Energie.
      telling = await haal('api/sluipverbruik/nachten').catch(() => null);
    }
  } catch {
    fout = t('groep.geenVerbinding');
  }
  teken();
}

/** De nachten in beeld: 30, het laatste venster eerst. */
function venster() {
  const alle = r.nachten;
  const eind = Math.max(VENSTER, alle.length - keuze.terug * VENSTER);
  return alle.slice(Math.max(0, eind - VENSTER), eind);
}

/** Staafjes met de lijn van je gewone nacht en de grens van de melding. */
function staven(rijen, { breedte, hoogte, label, lijnen = true, klein = false }) {
  const rand = 6;
  const b = 24;
  const top = 10;
  // De schaal volgt het huis zelf: wat de app mat, zoals de auto, loopt tot de bovenrand (besluit 421).
  const hoogste = Math.max(...rijen.map((x) => rest(x)), r.gewoonW + GRENS);
  const max = Math.max(100, Math.ceil((hoogste + 10) / 100) * 100);
  // De as zo breed als zijn langste getal: bij 1.200 viel de 1 op de telefoon weg.
  const l = Math.max(klein ? 30 : 38, nl(max, 0).length * 6.6 + 12);
  const w = (breedte - l - rand) / rijen.length;
  const y = (v) => top + (1 - v / max) * (hoogte - top - b);
  let s = '';
  const stap = max > 400 ? 200 : 100;
  for (let v = 0; v <= max; v += stap) s += `<line x1="${l}" x2="${breedte - rand}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="rgba(255,255,255,0.07)"/><text x="${l - 7}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#8291a6">${nl(v, 0)}</text>`;
  rijen.forEach((x, i) => {
    const xs = l + i * w + w * 0.16;
    const aan = x.sleutel === gekozen;
    // Een andere staaf aangetikt: deze wat zachter, zodat de gekozen opvalt.
    const zacht = gekozen && !aan ? ' opacity="0.45"' : '';
    // Wat de app zelf mat, zoals de auto (besluit 421): grijs bovenop, de staaf zelf is wat overbleef.
    const onder = rest(x);
    const boven = Math.max(top, y(x.w));
    if (onder < x.w) s += `<rect data-gemeten x="${xs.toFixed(1)}" y="${boven.toFixed(1)}" width="${(w * 0.68).toFixed(1)}" height="${Math.max(0, y(onder) - boven + 3).toFixed(1)}" rx="3" fill="${GEMETEN_KLEUR}"${zacht}/>`;
    s += `<rect x="${xs.toFixed(1)}" y="${y(onder).toFixed(1)}" width="${(w * 0.68).toFixed(1)}" height="${Math.max(0, y(0) - y(onder)).toFixed(1)}" rx="3" fill="${x.hoog ? '#ff7a4d' : aan ? 'rgb(111,211,255)' : 'rgba(111,211,255,0.55)'}"${aan ? ' stroke="#fff" stroke-width="1.5"' : zacht}/>`;
    // Een reden bij deze nacht (besluit 335): een stip erboven; lijkt hij op een reden, een open stip.
    if (x.reden?.tekst || x.herkend) s += `<circle cx="${(xs + w * 0.34).toFixed(1)}" cy="${(Math.max(top + 7, y(x.w)) - 7).toFixed(1)}" r="3" fill="${x.reden?.tekst ? '#eef3f7' : 'none'}" stroke="#eef3f7" stroke-width="1.4"${zacht}/>`;
    // Over de hele hoogte aan te tikken, ook een lage staaf op de telefoon.
    s += `<rect class="raak" data-staaf="${esc(x.sleutel)}" x="${(l + i * w).toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="${(hoogte - top - b).toFixed(1)}" fill="transparent" role="button" tabindex="0" aria-pressed="${aan}" aria-label="${esc(x.titel)}"><title>${esc(x.titel)}</title></rect>`;
    const tekst = label(x, i);
    if (tekst) {
      const anker = i === 0 ? 'start' : i === rijen.length - 1 ? 'end' : 'middle';
      const xt = anker === 'start' ? l + i * w : anker === 'end' ? l + (i + 1) * w : xs + w * 0.34;
      s += `<text x="${xt.toFixed(1)}" y="${hoogte - 7}" text-anchor="${anker}" font-size="11" fill="#8291a6">${esc(tekst)}</text>`;
    }
  });
  if (lijnen) {
    s += `<line x1="${l}" x2="${breedte - rand}" y1="${y(r.gewoonW).toFixed(1)}" y2="${y(r.gewoonW).toFixed(1)}" stroke="#6ee7b7" stroke-width="1.6" stroke-dasharray="5 4"/>`;
    s += `<line x1="${l}" x2="${breedte - rand}" y1="${y(r.gewoonW + GRENS).toFixed(1)}" y2="${y(r.gewoonW + GRENS).toFixed(1)}" stroke="#ff7a4d" stroke-width="1.2" stroke-dasharray="2 4" opacity="0.8"/>`;
  }
  return `<svg viewBox="0 0 ${breedte} ${hoogte}" role="group" aria-label="${esc(t(keuze.blik === 'nachten' ? 'sluip.perNacht' : 'sluip.perMaand'))}">${s}</svg>`;
}

/** De nachten of de maanden als staafjes, met de titel van elk staafje. */
function grafiek(breedte, hoogte, klein = false) {
  if (keuze.blik === 'maanden') {
    const rijen = r.maanden.map((m) => ({ ...m, sleutel: m.maand, titel: `${maandNaam(m.maand)}: ${W(m.w)} W` }));
    const elke = Math.max(1, Math.ceil(rijen.length / (klein ? 4 : 7)));
    return staven(rijen, { breedte, hoogte, klein, label: (m, i) => (i % elke === 0 || i === rijen.length - 1 ? `${maandKort(m.maand)}${m.maand.endsWith('-01') || i === 0 ? ` ’${m.maand.slice(2, 4)}` : ''}` : '') });
  }
  const rijen = venster().map((n) => ({ ...n, sleutel: n.dag, titel: `${datum(n.dag)}: ${W(n.w)} W${n.gemeten ? ` · ${gemetenZin(n)}` : ''}${n.reden?.tekst ? ` · ${n.reden.tekst}` : ''}` }));
  const elke = klein ? 10 : 5;
  return staven(rijen, { breedte, hoogte, klein, label: (n, i) => (i % elke === 0 || i === rijen.length - 1 ? new Date(`${n.dag}T12:00:00Z`).toLocaleDateString(taal.locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '') : '') });
}

/**
 * Wat er bij de aangetikte staaf hoort: een nacht tegen je
 * gewone nacht, een maand tegen dezelfde maand een jaar eerder. Zonder keuze
 * null.
 */
function staafInfo() {
  if (!gekozen) return null;
  if (keuze.blik === 'maanden') {
    const m = r.maanden.find((x) => x.maand === gekozen);
    if (!m) return null;
    const v = r.maanden.find((x) => x.maand === `${Number(m.maand.slice(0, 4)) - 1}${m.maand.slice(4)}`);
    const verschil = v ? m.w - v.w : 0;
    const zin = !v ? '' : Math.abs(verschil) < 10 ? t('sluip.staaf.zoals', { maand: maandNaam(v.maand) }) : t(verschil > 0 ? 'sluip.staaf.meerDan' : 'sluip.staaf.minderDan', { n: W(Math.abs(verschil)), maand: maandNaam(v.maand) });
    return { kop: t('sluip.staaf.maand', { maand: maandNaam(m.maand), w: W(m.w) }), zin };
  }
  const n = r.nachten.find((x) => x.dag === gekozen);
  if (!n) return null;
  const verschil = rest(n) - r.gewoonW;
  const gewoon = W(r.gewoonW);
  const zinRest = n.hoog
    ? t('sluip.staaf.hoog', { n: W(verschil), gewoon })
    : verschil >= 10
      ? t('sluip.staaf.boven', { n: W(verschil), gewoon })
      : verschil <= -10
        ? t('sluip.staaf.onder', { n: W(-verschil), gewoon })
        : t('sluip.staaf.rond', { gewoon });
  const zin = n.gemeten ? `${gemetenZin(n)} · ${t('sluip.zonderAuto')} ${W(rest(n))} W, ${zinRest.charAt(0).toLowerCase()}${zinRest.slice(1)}` : zinRest;
  const dag = new Date(`${n.dag}T12:00:00Z`).toLocaleDateString(taal.locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return { kop: t('sluip.staaf.nacht', { datum: dag, w: W(n.w) }), zin: n.dag === r.laagste.dag ? `${zin}. ${t('sluip.staaf.laagste')}` : zin };
}
const infoHtml = (i) => `<b>${esc(i.kop.charAt(0).toUpperCase() + i.kop.slice(1))}</b>${i.zin ? ` · ${esc(i.zin)}` : ''}`;
const tikHint = () => t(keuze.blik === 'nachten' ? 'sluip.staaf.tikNacht' : 'aansl.tikMaand');

/** Sinds welke maand het steeds hoger lag dan een jaar eerder, en hoeveel; null als dat niet zo is. */
function hogerDanVorigJaar() {
  const m = r.maanden;
  const vorig = (x) => m.find((y) => y.maand === `${Number(x.maand.slice(0, 4)) - 1}${x.maand.slice(4)}`);
  const verschillen = [];
  for (let i = m.length - 1; i >= 0; i--) {
    const v = vorig(m[i]);
    if (!v || m[i].w - v.w < GRENS) break;
    verschillen.unshift({ maand: m[i].maand, meer: m[i].w - v.w });
  }
  return verschillen.length >= 2 ? { sinds: verschillen[0].maand, min: Math.min(...verschillen.map((x) => x.meer)), max: Math.max(...verschillen.map((x) => x.meer)) } : null;
}

function titel() {
  if (fout || !r) return t('w.sluipverbruik');
  if (keuze.blik === 'maanden') {
    const h = hogerDanVorigJaar();
    return h ? t('sluip.hogerSinds', { maand: maandNaam(h.sinds, false) }) : t('sluip.perMaandKop', { maand: maandNaam(r.maanden[0].maand) });
  }
  return t('sluip.vannachtTitel', { w: W(rest(r.vannacht)) });
}

function links() {
  const boven = r.bovenW;
  const zin = r.hoog ? t('sluip.boven', { boven: `<b>${W(boven)} W</b>`, gewoon: W(r.gewoonW) }) : t('sluip.rond', { gewoon: W(r.gewoonW) });
  // Laadde de auto vannacht, dan staat erbij dat de app dat zelf aftelde (besluit 421).
  const onder = r.vannacht.gemeten ? `${esc(gemetenZin(r.vannacht))}, ${t('sluip.zonderAuto')} ${W(rest(r.vannacht))} W, ${zin}` : zin;
  const vorig = r.vorigJaar ? t('sluip.vorigJaar', { maand: maandNaam(r.vorigJaar.maand, false), w: W(r.vorigJaar.w) }) : '';
  const jaar = r.perJaarEuro != null ? t('sluip.perJaarEuro', { euro: euro(r.perJaarEuro) }) : t('sluip.zonderPrijs');
  const scheelt = r.scheelt
    ? `<section class="glas kaart"><h2 class="kop-3">${esc(t('sluip.weerNaar', { w: W(r.gewoonW) }))}</h2><p class="klein geen-marge boven-8">${r.scheelt.euro != null ? t('sluip.scheeltEuro', { kwh: `<b class="getal" style="font-size: 18px">${kwh(r.scheelt.kwh)} kWh</b>`, euro: `<b class="getal" style="font-size: 18px">${euro(r.scheelt.euro)}</b>` }) : t('sluip.scheeltKwh', { kwh: `<b class="getal" style="font-size: 18px">${kwh(r.scheelt.kwh)} kWh</b>` })}</p></section>`
    : '';
  return `<div class="cijfer"><div class="mini">${esc(t('sluip.vannacht'))}</div><div class="getal">${W(rest(r.vannacht))}<small>W</small></div><div class="klein">${onder}</div></div>
    <div class="cijfer"><div class="mini">${esc(t('sluip.gemiddeld30'))}</div><div class="getal">${W(r.gemiddeldW)}<small>W</small></div><div class="klein">${esc(vorig)}</div></div>
    <div class="cijfer"><div class="mini">${esc(t('sluip.zoEenJaar'))}</div><div class="getal">${kwh(r.perJaarKwh)}<small>kWh</small></div><div class="klein">${esc(jaar)}</div></div>
    ${scheelt}`;
}

function legenda() {
  return `<div class="legenda">
    <span><i class="blok" style="background: rgba(111,211,255,0.55)"></i>${esc(t('sluip.blad.gewoon'))}</span>
    <span><i class="blok" style="background: #ff7a4d"></i>${esc(t('sluip.leg.hoog', { grens: GRENS }))}</span>
    <span><i style="color: #6ee7b7"></i>${esc(t('sluip.leg.lijn', { w: W(r.gewoonW) }))}</span>
    <span><i style="color: #ff7a4d"></i>${esc(t('sluip.leg.melding'))}</span>
    ${venster().some((x) => x.gemeten) ? `<span><i class="blok" style="background: ${GEMETEN_KLEUR}"></i>${esc(t('sluip.leg.auto'))}</span>` : ''}
    ${r.nachten.some((x) => x.reden?.tekst) ? `<span><i class="stip-reden"></i>${esc(t('sluip.leg.reden'))}</span>` : ''}
    ${r.nachten.some((x) => x.herkend) ? `<span><i class="stip-reden open"></i>${esc(t('sluip.leg.lijkt'))}</span>` : ''}
    <span class="tik">${esc(tikHint())}</span>
  </div>`;
}

function midden() {
  const nachten = keuze.blik === 'nachten';
  const v = nachten ? venster() : null;
  const kanTerug = nachten && r.nachten.length > (keuze.terug + 1) * VENSTER;
  const kop = nachten
    ? `<span class="blader"><button type="button" data-terug-venster ${kanTerug ? '' : 'disabled'} aria-label="${esc(t('sluip.eerder'))}">‹</button><span class="mini">${esc(`${datum(v[0].dag)} – ${datum(v[v.length - 1].dag)}`)}</span><button type="button" data-vooruit-venster ${keuze.terug > 0 ? '' : 'disabled'} aria-label="${esc(t('sluip.later'))}">›</button></span>`
    : `<span class="mini">${esc(t('sluip.gemiddeldPerNacht'))}</span>`;
  const h = nachten ? null : hogerDanVorigJaar();
  const info = staafInfo();
  const onder = info
    ? `<span class="klein staafinfo">${infoHtml(info)}</span>`
    : nachten
    ? `<span class="klein">${t('sluip.laagsteOoit', { w: `<b>${W(r.laagste.w)} W</b>`, maand: esc(maandNaam(r.laagste.dag.slice(0, 7))) })}</span><span class="klein">${esc(t('sluip.opvallendIn30', { n: r.hoogIn30 }))}</span>`
    : `<span class="klein">${esc(h ? t('sluip.meerDanVorigJaar', { maand: maandNaam(h.sinds, false), min: h.min, max: h.max }) : t('sluip.laagsteMaand', { maand: maandNaam(laagsteMaand().maand), w: W(laagsteMaand().w) }))}${h ? ` ${esc(t('sluip.laagsteMaand', { maand: maandNaam(laagsteMaand().maand), w: W(laagsteMaand().w) }))}` : ''}</span>`;
  return `<section class="glas kaart grafiekkaart">
      <div class="grafiekkop"><h2 class="kop-2">${esc(t(nachten ? 'sluip.elkeNacht' : 'sluip.perMaandKop', { maand: maandNaam(r.maanden[0].maand) }))}</h2>${kop}</div>
      <div class="grafiek">${grafiek(560, 500)}</div>
      ${legenda()}
    </section>
    <section class="glas kaart onderregel">${onder}</section>`;
}
const laagsteMaand = () => r.maanden.reduce((a, b) => (b.w < a.w ? b : a));

/** Wat opviel (besluit 88): het wat en het hoeveel, en per nacht wat de bewoner zelf zegt (besluit 335). */
function opvallend() {
  // Vaak meer dan gewoon, niet op rij: een eigen kaart; bij een hoge nacht staat het in de zin.
  if (!r.reeks && r.vaak) {
    const kop = t('sluip.vaakTitel', { n: r.vaak.nachten, meer: r.vaak.meerW });
    return `<section class="glas kaart opvallend opgevallen"><div class="mini">${esc(t('sluip.vaakKop'))}</div><h3>${esc(kop)}</h3><p class="klein geen-marge">${esc(t('sluip.vaakZin', { maand: maandNaam(r.vaak.sinds.slice(0, 7), false) }))}</p>${redenDeel()}</section>`;
  }
  if (!r.reeks) {
    return `<section class="glas kaart opvallend gewoon"><div class="mini">${esc(t('sluip.gewoonKop'))}</div><h3>${esc(t('sluip.gewoonTitel'))}</h3><p class="klein geen-marge">${esc(t(r.hoogIn30 ? 'sluip.gewoonZin' : 'sluip.gewoonRustig', { n: r.hoogIn30 }))}</p>${r.hoogIn30 || gekozenNacht() ? redenDeel() : ''}</section>`;
  }
  const sinds = r.reeks.nachten > 1 ? t('sluip.sindsTitel', { datum: datum(r.reeks.sinds), boven: Math.round(r.bovenW / 10) * 10 }) : t('sluip.ingangHoog', { boven: W(r.bovenW) });
  const zin = r.vaak ? t('sluip.ookVaak', { n: r.vaak.nachten }) : r.reeks.nachten > 1 ? t('sluip.opRij', { n: r.reeks.nachten }) : t('sluip.staatIetsAan');
  return `<section class="glas kaart opvallend opgevallen"><div class="mini">${esc(t('sluip.opgevallen'))}</div><h3>${esc(sinds)}</h3><p class="klein geen-marge">${esc(zin)}</p>${redenDeel()}</section>`;
}

/** De nacht waar de kaart over gaat: de aangetikte, anders de laatste als die opviel. */
function gekozenNacht() {
  if (keuze.blik !== 'nachten') return null;
  const dag = gekozen ?? (r.hoog ? r.vannacht.dag : null);
  return dag ? (r.nachten.find((x) => x.dag === dag) ?? null) : null;
}

/** Per reden hoeveel nachten (van de laatste 30), hoeveel erop lijken, en hoeveel er nog geen reden hebben. */
function tellingZin() {
  const lijkt = new Map();
  for (const n of r.nachten.slice(-VENSTER)) if (n.herkend) lijkt.set(n.herkend.tekst, (lijkt.get(n.herkend.tekst) ?? 0) + 1);
  const delen = [
    ...(r.redenen ?? []).map((x) => t('sluip.tel.reden', { tekst: x.tekst, n: x.nachten })),
    ...[...lijkt].map(([tekst, n]) => t('sluip.tel.lijkt', { tekst, n })),
  ];
  if (!delen.length) return t('sluip.tikVoorReden');
  return r.zonderReden ? `${delen.join(', ')} · ${t('sluip.tel.zonder', { n: r.zonderReden })}` : delen.join(', ');
}

/** Het deel over één nacht (besluit 335): wat de bewoner zei, waar hij op lijkt, of de knoppen. */
function redenDeel() {
  const n = gekozenNacht();
  const telling = `<p class="klein telling">${esc(tellingZin())}</p>`;
  if (!n) return telling;
  const dag = new Date(`${n.dag}T12:00:00Z`).toLocaleDateString(taal.locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const meer = rest(n) - r.gewoonW;
  const hoeveel = n.hoog ? t('sluip.nacht.meer', { w: W(rest(n)), n: W(meer) }) : t('sluip.nacht.gewoon', { w: W(rest(n)) });
  const kop = `<div class="nachtkop"><b>${esc(t('sluip.nacht.kop', { datum: dag }))}</b>${n.gemeten ? `<span>${esc(gemetenZin(n))}</span>` : ''}<span>${esc(n.gemeten ? `${groot(t('sluip.zonderAuto'))} ${hoeveel}` : hoeveel)}</span></div>`;
  const knoppen = (...k) => `<div class="knoppen">${k.join('')}</div>`;
  const antwoordKnoppen = (r.antwoorden ?? []).map((a) => `<button type="button" class="knop knop-klein knop-licht" data-antwoord="${esc(a)}">${esc(a)}</button>`);
  const anders = (licht = false) => `<button type="button" class="knop knop-klein${licht ? ' knop-licht' : ''}" data-zeg>${esc(t('ht.erf.anders'))}</button>`;
  let onder;
  if (zeggen) {
    onder = `<div class="zeg"><input data-zeg-tekst maxlength="80" placeholder="${esc(t('sluip.zegVoorbeeld'))}" aria-label="${esc(t('sluip.nacht.wat'))}" value="${esc(n.reden?.tekst ?? '')}"><button type="button" class="knop knop-licht" data-zeg-bewaar>${esc(t('w.bewaar'))}</button></div>`;
  } else if (n.reden?.tekst) {
    onder = `<p class="klein reden">${esc(t('sluip.jijZei', { tekst: n.reden.tekst }))}</p>${knoppen(anders())}`;
  } else if (n.reden?.weetNiet) {
    onder = `<p class="klein reden">${esc(t('sluip.nacht.weetNietZin'))}</p>${knoppen(...antwoordKnoppen, anders())}`;
  } else if (n.herkend) {
    onder = `<p class="klein reden"><b>${esc(t('sluip.nacht.weer', { tekst: n.herkend.tekst }))}</b> ${esc(t('sluip.nacht.weerZin', { n: W(n.herkend.meerW), tekst: n.herkend.tekst }))}</p>${knoppen(`<button type="button" class="knop knop-licht" data-ja>${esc(t('w.ja'))}</button>`, anders())}`;
  } else if (n.hoog) {
    onder = `<p class="klein reden">${esc(t('sluip.nacht.wat'))}</p>${knoppen(...antwoordKnoppen, anders(!antwoordKnoppen.length), `<button type="button" class="knop knop-klein" data-weet-niet>${esc(t('ct.weetniet'))}</button>`)}`;
  } else onder = '';
  return `${telling}<div class="nachtdeel">${kop}${onder}</div>`;
}

/** De melding op je telefoon (besluit 79): per account, zoals bij Jij. */
function melding() {
  const m = voork?.tel?.meldingen;
  if (!m) return '';
  const aan = m.sluip !== false;
  return `<section class="glas kaart"><div class="regelrij"><div><b>${esc(t('sluip.meldingKop'))}</b><span>${esc(t('sluip.meldingZin', { grens: GRENS }))}</span></div><button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${esc(t('sluip.meldingKop'))}" data-sluip-melding></button></div></section>`;
}

function rechts() {
  return `${opvallend()}${melding()}
    <section class="glas kaart"><h2 class="kop-3">${esc(t('sluip.zoMeet'))}</h2><p class="uitleg">${esc(t('sluip.zoMeetZin'))}</p></section>`;
}

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, 0);
  $$('[data-wissel]').forEach((el) => (el.innerHTML = ['nachten', 'maanden'].map((k) => `<button type="button" data-blik="${k}" aria-pressed="${k === keuze.blik}">${esc(t(`sluip.blik.${k}`))}</button>`).join('')));
  $$('[data-titel]').forEach((el) => (el.textContent = titel()));
  const wand = document.querySelector('#wand');
  const tel = document.querySelector('[data-telinhoud]');
  if (fout || !r) {
    const nog = nogMeten.nog(telling);
    const leeg = nog
      ? `<section class="glas kaart" data-nogsluip><h2 class="kop-3">${esc(t('sluip.nogNietKop'))}</h2><p class="klein boven-8">${nogMeten.label(nog)}</p><p class="klein geen-marge">${esc(t('nogmeten.sluip'))}</p>${nogMeten.nachten(telling)}</section>`
      : `<section class="glas kaart"><h2 class="kop-3">${esc(t('sluip.nogNietKop'))}</h2><p class="klein geen-marge boven-8">${esc(fout ?? t('algemeen.laden'))}</p></section>`;
    wand.querySelector('[data-links]').innerHTML = leeg;
    wand.querySelector('[data-midden]').innerHTML = '';
    wand.querySelector('[data-rechts]').innerHTML = '';
    tel.innerHTML = leeg;
    return;
  }
  // Niet onder de vinger opnieuw opbouwen terwijl iemand typt. Alleen als het veld open hoort te zijn: na
  // bewaren of Escape kan de cursor er nog in staan (hij komt er 30 ms na het openen in), en dan moet het weg.
  if (zeggen && document.activeElement?.matches?.('[data-zeg-tekst]')) return;
  wand.querySelector('[data-links]').innerHTML = links();
  wand.querySelector('[data-midden]').innerHTML = midden();
  wand.querySelector('[data-rechts]').innerHTML = rechts();
  const vier = `<div class="vier">
      <div><b>${W(r.gemiddeldW)}<small>W</small></b><span>${esc(t('sluip.gemiddeld30Kort'))}</span></div>
      <div><b>${kwh(r.perJaarKwh)}<small>kWh</small></b><span>${esc(r.perJaarEuro != null ? t('sluip.zoEenJaarEuro', { euro: euro(r.perJaarEuro) }) : t('sluip.zoEenJaar'))}</span></div>
      ${r.scheelt?.euro != null ? `<div><b>${euro(r.scheelt.euro)}</b><span>${esc(t('sluip.minderBij', { w: W(r.gewoonW) }))}</span></div>` : r.vorigJaar ? `<div><b>${W(r.vorigJaar.w)}<small>W</small></b><span>${esc(t('sluip.vorigJaarKort', { maand: maandNaam(r.vorigJaar.maand) }))}</span></div>` : ''}
      <div><b>${W(r.laagste.w)}<small>W</small></b><span>${esc(t('sluip.laagsteKort', { maand: maandNaam(r.laagste.dag.slice(0, 7)) }))}</span></div>
    </div>`;
  tel.innerHTML = `<p class="zin">${r.vannacht.gemeten ? `${esc(gemetenZin(r.vannacht))}, ${esc(t('sluip.zonderAuto'))} ${W(rest(r.vannacht))} W, ` : ''}${r.hoog ? t('sluip.boven', { boven: `<b>${W(r.bovenW)} W</b>`, gewoon: W(r.gewoonW) }) : esc(t('sluip.rond', { gewoon: W(r.gewoonW) }))}</p>
    ${opvallend()}
    <section class="glas kaart"><div class="wissel" role="group" aria-label="${esc(t('sluip.weergave'))}">${['nachten', 'maanden'].map((k) => `<button type="button" data-blik="${k}" aria-pressed="${k === keuze.blik}">${esc(t(`sluip.blik.${k}`))}</button>`).join('')}</div><div class="grafiek">${grafiek(330, 200, true)}</div><p class="mini staafinfo">${staafInfo() ? infoHtml(staafInfo()) : esc(tikHint())}</p></section>
    ${vier}
    ${melding()}
    <p class="mini geen-marge boven-4 rechts-4 links-4">${esc(t('sluip.zoMeetKort'))}</p>`;
}

const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);

async function zeg(body) {
  // Per nacht (besluit 335): de nacht waar de kaart over gaat.
  const n = gekozenNacht();
  if (!n) return;
  const res = await deur('api/sluipverbruik', { dag: n.dag, ...body }).catch(() => null);
  // Na Enter staat de cursor nog in het veld; dan tekent de pagina niet opnieuw (zie tekenNu).
  if (document.activeElement?.matches?.('[data-zeg-tekst]')) /** @type {HTMLElement} */ (document.activeElement).blur();
  if (res?.ok) r = await res.json();
  zeggen = false;
  teken();
}

/** Een staaf aantikken toont wat erbij hoort; nog eens tikken haalt het weg. */
function kiesStaaf(sleutel) {
  gekozen = gekozen === sleutel ? null : sleutel;
  zeggen = false;
  tekenNu();
  // Met het toetsenbord: de focus blijft op dezelfde staaf.
  document.querySelector(`${app.zicht()} [data-staaf="${CSS.escape(sleutel)}"]`)?.focus({ preventScroll: true });
}

document.addEventListener('click', async (e) => {
  const staaf = e.target.closest?.('[data-staaf]');
  if (staaf) {
    kiesStaaf(staaf.dataset.staaf);
    return;
  }
  const el = e.target.closest('button');
  if (!el) return;
  if (el.dataset.blik) {
    keuze.blik = el.dataset.blik;
    gekozen = null;
    teken();
  } else if (el.hasAttribute('data-terug-venster')) {
    keuze.terug++;
    gekozen = null;
    teken();
  } else if (el.hasAttribute('data-vooruit-venster')) {
    keuze.terug = Math.max(0, keuze.terug - 1);
    gekozen = null;
    teken();
  } else if (el.hasAttribute('data-zeg')) {
    zeggen = true;
    teken();
    setTimeout(() => document.querySelector(`${app.zicht()} [data-zeg-tekst]`)?.focus(), 30);
  } else if (el.hasAttribute('data-zeg-bewaar')) {
    const tekst = document.querySelector(`${app.zicht()} [data-zeg-tekst]`)?.value.trim();
    if (tekst) await zeg({ tekst });
    else {
      zeggen = false;
      teken();
    }
  } else if (el.hasAttribute('data-weet-niet')) {
    await zeg({ weetNiet: true });
  } else if (el.dataset.antwoord) {
    await zeg({ tekst: el.dataset.antwoord });
  } else if (el.hasAttribute('data-ja')) {
    const n = gekozenNacht();
    if (n?.herkend) await zeg({ tekst: n.herkend.tekst });
  } else if (el.hasAttribute('data-sluip-melding')) {
    const aan = el.getAttribute('aria-checked') !== 'true';
    el.setAttribute('aria-checked', String(aan));
    const res = await deur('api/voorkeuren', { plek: 'tel', meldingen: { sluip: aan } }).catch(() => null);
    if (res?.ok) voork = await res.json();
    teken();
  }
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-staaf]')) {
    e.preventDefault();
    kiesStaaf(e.target.dataset.staaf);
    return;
  }
  if (e.key === 'Enter' && e.target.matches?.('[data-zeg-tekst]')) document.querySelector(`${app.zicht()} [data-zeg-bewaar]`)?.click();
  if (e.key === 'Escape' && zeggen) {
    zeggen = false;
    teken();
  } else if (e.key === 'Escape' && gekozen) {
    gekozen = null;
    teken();
  }
});

app.start('opbrengst');
void laad();
haal('api/voorkeuren').then((v) => ((voork = v), teken())).catch(() => {});
haal('api/zon').then((z) => ((zon = z), teken())).catch(() => {});
setInterval(() => void laad(), 30 * 60_000);
