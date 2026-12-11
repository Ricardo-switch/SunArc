/*
 * Aansluiting (ronde Energie, schets Wand-Energie-Ronde en Tel-Energie-Ronde
 * #aansluiting): je drukste momenten op de aansluiting. Alles komt kant-en-klaar
 * uit de dienst (`api/fasen/pieken`, de statistiek van de meter per fase); de
 * stroom van nu komt van de fasekaart (`api/fasen`). De pagina kiest alleen
 * dagen of maanden en tekent ze.
 *
 * Zonder eigen meter per apparaat noemt de app geen apparaat (besluit 88).
 */
'use strict';

const { $$, nl, esc, haal } = app;
const { t } = taal;

let p = null;
let nu = null;
let fout = null;
let zon = null;
/** Dagen of maanden. */
let blik = 'dagen';
/** De aangetikte staaf: de dag of de maand, of null. */
let gekozen = null;

const KLEUR = ['#6fd3ff', '#f7b548', '#8f86ff'];
const A = (a) => nl(a, a < 10 && a % 1 ? 1 : 0);
const uurTekst = (u) => `${String(u % 24).padStart(2, '0')}:00`;
const datum = (dag) => new Date(`${dag}T12:00:00Z`).toLocaleDateString(taal.locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
const datumKort = (dag) => new Date(`${dag}T12:00:00Z`).toLocaleDateString(taal.locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
const maandNaam = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(taal.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const maandKort = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(taal.locale, { month: 'short', timeZone: 'UTC' }).replace('.', '');
const een = () => p.fasen.length === 1;

async function laad() {
  try {
    const res = await fetch('api/fasen/pieken', { cache: 'no-store', headers: { 'x-taal': taal.code } });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      p = body;
      fout = null;
    } else fout = body.wachten ?? body.fout ?? t('aansl.nogGeenZin');
  } catch {
    fout = t('groep.geenVerbinding');
  }
  teken();
}

async function laadNu() {
  nu = await haal('api/fasen').catch(() => null);
  teken();
}

/** De drempels van de kleuren: geel vanaf 65% van de zekering, oranje vanaf 88%. */
const drempels = () => ({ geel: Math.ceil(0.65 * p.zekeringA), oranje: Math.ceil(0.88 * p.zekeringA) });
function kleur(a) {
  const d = drempels();
  return a >= d.oranje ? '#ff7a4d' : a >= d.geel ? '#f7b548' : 'rgba(110,231,183,0.6)';
}

/** De krapste fase nu: de minste ruimte tot de grens; null zonder meting. */
function krapst() {
  if (!nu?.meters) return null;
  const metingen = (nu.fasen ?? []).filter((f) => typeof f.nuA === 'number');
  if (!metingen.length) return null;
  const f = metingen.reduce((x, y) => (y.nuA > x.nuA ? y : x));
  return { fase: f.id, a: Math.round(f.nuA), ruimte: Math.max(0, Math.round(p.grensA - f.nuA)) };
}

/** Staafjes met de zekering en de grens waar SunArc onder blijft. */
function staven(rijen, { breedte, hoogte, label, klein = false }) {
  const rand = 6;
  const onder = 24;
  const top = 16;
  const l = klein ? 26 : 32;
  const hoogste = Math.max(p.zekeringA, ...rijen.map((x) => x.a ?? 0));
  const max = Math.max(30, Math.ceil((hoogste + 3) / 5) * 5);
  const w = (breedte - l - rand) / rijen.length;
  const y = (v) => top + (1 - v / max) * (hoogte - top - onder);
  let s = '';
  for (let v = 0; v <= max; v += 10) s += `<line x1="${l}" x2="${breedte - rand}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="rgba(255,255,255,0.07)"/><text x="${l - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#8291a6">${v}</text>`;
  rijen.forEach((x, i) => {
    const xs = l + i * w + w * 0.15;
    const aan = x.sleutel === gekozen;
    const zacht = gekozen && !aan ? ' opacity="0.45"' : '';
    if (x.a != null) s += `<rect x="${xs.toFixed(1)}" y="${y(x.a).toFixed(1)}" width="${(w * 0.7).toFixed(1)}" height="${Math.max(0, y(0) - y(x.a)).toFixed(1)}" rx="2" fill="${kleur(x.a)}"${aan ? ' stroke="#fff" stroke-width="1.5"' : zacht}/>`;
    s += `<rect class="raak" data-staaf="${esc(x.sleutel)}" x="${(l + i * w).toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="${(hoogte - top - onder).toFixed(1)}" fill="transparent" role="button" tabindex="0" aria-pressed="${aan}" aria-label="${esc(x.titel)}"><title>${esc(x.titel)}</title></rect>`;
    const tekst = label(x, i);
    if (tekst) {
      const anker = i === 0 ? 'start' : i === rijen.length - 1 ? 'end' : 'middle';
      const xt = anker === 'start' ? l + i * w : anker === 'end' ? l + (i + 1) * w : xs + w * 0.35;
      s += `<text x="${xt.toFixed(1)}" y="${hoogte - 7}" text-anchor="${anker}" font-size="11" fill="#8291a6">${esc(tekst)}</text>`;
    }
  });
  s += `<line x1="${l}" x2="${breedte - rand}" y1="${y(p.zekeringA).toFixed(1)}" y2="${y(p.zekeringA).toFixed(1)}" stroke="#ff7a4d" stroke-width="1.5"/>`;
  s += `<text x="${breedte - rand}" y="${(y(p.zekeringA) - 5).toFixed(1)}" text-anchor="end" font-size="10.5" font-weight="600" fill="#ff7a4d">${esc(t('fasen.zekeringA', { a: A(p.zekeringA) }))}</text>`;
  s += `<line x1="${l}" x2="${breedte - rand}" y1="${y(p.grensA).toFixed(1)}" y2="${y(p.grensA).toFixed(1)}" stroke="#ff7a4d" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  return `<svg viewBox="0 0 ${breedte} ${hoogte}" role="group" aria-label="${esc(t(blik === 'dagen' ? 'aansl.elkeDag' : 'aansl.elkeMaand'))}">${s}</svg>`;
}

function dagTitel(d) {
  if (d.a == null) return t('aansl.staaf.leeg', { datum: datum(d.dag) });
  return t(een() ? 'aansl.staaf.dagEen' : 'aansl.staaf.dag', { datum: datum(d.dag), a: A(d.a), fase: d.fase, van: uurTekst(d.uur), tot: uurTekst(d.uur + 1) });
}
const maandTitel = (m) => t(een() ? 'aansl.staaf.maandEen' : 'aansl.staaf.maand', { maand: maandNaam(m.maand), a: A(m.a), fase: m.fase });

/** De dagen of de maanden als staafjes. */
function grafiek(breedte, hoogte, klein = false) {
  if (blik === 'maanden') {
    const rijen = p.maanden.map((m) => ({ ...m, sleutel: m.maand, titel: maandTitel(m) }));
    const elke = klein ? 2 : 1;
    return staven(rijen, { breedte, hoogte, klein, label: (m, i) => (i % elke === 0 || i === rijen.length - 1 ? maandKort(m.maand) : '') });
  }
  const rijen = p.dagen.map((d) => ({ ...d, sleutel: d.dag, titel: dagTitel(d) }));
  const elke = klein ? 10 : 7;
  return staven(rijen, { breedte, hoogte, klein, label: (d, i) => ((i % elke === 0 && i < rijen.length - 4) || i === rijen.length - 1 ? datumKort(d.dag) : '') });
}

function staafInfo() {
  if (!gekozen) return null;
  if (blik === 'maanden') {
    const m = p.maanden.find((x) => x.maand === gekozen);
    return m ? maandTitel(m) : null;
  }
  const d = p.dagen.find((x) => x.dag === gekozen);
  return d ? dagTitel(d) : null;
}
const infoHtml = (zin) => `<b>${esc(zin.charAt(0).toUpperCase() + zin.slice(1))}</b>`;
const tikHint = () => t(blik === 'dagen' ? 'aansl.tikDag' : 'aansl.tikMaand');

function titel() {
  if (fout || !p) return t('w.aansluiting');
  if (!p.meters || !p.hoogst) return t('w.aansluiting');
  return t(een() ? 'aansl.drukstEen' : 'aansl.drukst', { a: A(p.hoogst.a), fase: p.hoogst.fase });
}

function nuZin(k) {
  if (!k) return esc(t('fasen.geenMeting'));
  if (k.ruimte <= 0) return esc(t('aansl.nuVol', { fase: k.fase, grens: A(p.grensA) }));
  return t(een() ? 'aansl.nuZinEen' : 'aansl.nuZin', { fase: esc(k.fase), ruimte: `<b>${A(k.ruimte)}</b>`, grens: A(p.grensA) });
}

function hoogstZin() {
  const h = p.hoogst;
  return t(een() ? 'aansl.hoogstZinEen' : 'aansl.hoogstZin', { datum: datum(h.dag), van: uurTekst(h.uur), tot: uurTekst(h.uur + 1), fase: h.fase });
}

const dagenWoord = (n) => t(n === 1 ? 'kan.thermisch.dag1' : 'motor.stand.uitleg');

function bovenZin() {
  const b = p.boven;
  return b.vorigJaar != null && b.van === p.dagen.length ? t('aansl.bovenZin', { van: b.van, n: b.vorigJaar }) : t('aansl.bovenZinZonder', { van: b.van });
}

function perFase() {
  const balken = p.perFase
    .map((f, k) => {
      const breed = f.a == null ? 0 : Math.min(100, (f.a / p.zekeringA) * 100);
      return `<div class="pf"><em>${esc(f.id)}</em><div class="pfbalk"><i style="width: ${breed.toFixed(0)}%; background: ${KLEUR[k % 3]}"></i><s style="left: ${((p.grensA / p.zekeringA) * 100).toFixed(0)}%"></s></div><b>${f.a == null ? '–' : `${A(f.a)} A`}</b></div>`;
    })
    .join('');
  return `<section class="glas kaart"><h2 class="kop-3">${esc(t('aansl.perFase'))}</h2>${balken}<p class="mini geen-marge boven-8">${esc(t('aansl.streep'))}</p></section>`;
}

function links() {
  const k = krapst();
  return `<div class="cijfer"><div class="mini">${esc(t('aansl.nu'))}</div><div class="getal">${k ? k.a : '–'}<small>A</small></div><div class="klein">${nuZin(k)}</div></div>
    <div class="cijfer"><div class="mini">${esc(t('aansl.hoogst30'))}</div><div class="getal">${A(p.hoogst.a)}<small>A</small></div><div class="klein">${esc(hoogstZin())}</div></div>
    <div class="cijfer"><div class="mini">${esc(t('aansl.boven', { a: p.boven.drempelA }))}</div><div class="getal">${p.boven.dagen}<small>${esc(dagenWoord(p.boven.dagen))}</small></div><div class="klein">${esc(bovenZin())}</div></div>
    ${perFase()}`;
}

function legenda() {
  const d = drempels();
  return `<div class="legenda">
    <span><i style="background: rgba(110,231,183,0.6)"></i>${esc(t('aansl.leg.ruim'))}</span>
    <span><i style="background: #f7b548"></i>${esc(t('aansl.leg.vanaf', { a: d.geel }))}</span>
    <span><i style="background: #ff7a4d"></i>${esc(t('aansl.leg.vanaf', { a: d.oranje }))}</span>
    <span><i class="stip"></i>${esc(t('aansl.leg.grens', { a: A(p.grensA) }))}</span>
  </div>`;
}

function bereik() {
  if (blik === 'maanden') return p.maanden.length ? `${maandNaam(p.maanden[0].maand)} – ${maandNaam(p.maanden[p.maanden.length - 1].maand)}` : '';
  return `${datum(p.dagen[0].dag)} – ${datum(p.dagen[p.dagen.length - 1].dag)}`;
}

function midden() {
  const info = staafInfo();
  return `<section class="glas kaart grafiekkaart">
      <div class="grafiekkop"><h2 class="kop-2">${esc(t(blik === 'dagen' ? 'aansl.elkeDag' : 'aansl.elkeMaand'))}</h2><span class="mini">${esc(bereik())}</span></div>
      <div class="grafiek">${grafiek(560, 440)}</div>
      ${legenda()}
      <p class="klein staafinfo">${info ? infoHtml(info) : esc(tikHint())}</p>
    </section>`;
}

/** Wat opviel: het blok van twee uur waarin de pieken vallen, of dat ze verspreid zijn. */
function opvallend() {
  const d = p.drukst;
  if (d) {
    const zin = t(een() ? 'aansl.drukstZinEen' : 'aansl.drukstZin', { n: d.dagen, van: d.van, fase: d.fase });
    return `<section class="glas kaart opvallend opgevallen"><div class="mini">${esc(t('sluip.opgevallen'))}</div><h3>${esc(t('aansl.drukstBlok', { van: uurTekst(d.vanUur), tot: uurTekst(d.totUur) }))}</h3><p class="klein geen-marge">${esc(zin)}</p></section>`;
  }
  const gemeten = p.dagen.filter((x) => x.a != null).length;
  const zin = gemeten < 7 ? t('aansl.nogKort', { n: gemeten }) : t('aansl.verspreidZin');
  return `<section class="glas kaart opvallend gewoon"><div class="mini">${esc(t('aansl.verspreidKop'))}</div><h3>${esc(t('aansl.verspreid'))}</h3><p class="klein geen-marge">${esc(zin)}</p></section>`;
}

function rechts() {
  return `${opvallend()}
    <section class="glas kaart"><h2 class="kop-3">${esc(t('fasen.krapKop'))}</h2><p class="uitleg">${esc(t('fasen.krapZin'))}</p></section>
    <section class="glas kaart"><h2 class="kop-3">${esc(t('sluip.zoMeet'))}</h2><p class="uitleg">${esc(t('aansl.zoMeetZin'))}</p></section>`;
}

const zekering = () => `${p.fasen.length} × ${A(p.zekeringA)} A`;

function strook() {
  const ooit = p.ooit ? `<span>${t('aansl.ooit', { a: `<b>${A(p.ooit.a)} A</b>`, maand: esc(maandNaam(p.ooit.maand)) })}</span>` : '<span></span>';
  return `<div class="glas kaart strook">${ooit}<span>${t('aansl.zekering', { z: `<b>${esc(zekering())}</b>` })}</span></div>`;
}

function wisselHtml() {
  return ['dagen', 'maanden'].map((k) => `<button type="button" data-blik="${k}" aria-pressed="${k === blik}">${esc(t(`aansl.blik.${k}`))}</button>`).join('');
}

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, 0);
  $$('[data-titel]').forEach((el) => (el.textContent = titel()));
  const wand = document.querySelector('#wand');
  const tel = document.querySelector('[data-telinhoud]');
  const leegMaken = (html) => {
    wand.querySelector('[data-wissel]').innerHTML = '';
    wand.querySelector('[data-links]').innerHTML = html;
    wand.querySelector('[data-midden]').innerHTML = '';
    wand.querySelector('[data-rechts]').innerHTML = '';
    wand.querySelector('[data-strook]').innerHTML = '';
    tel.innerHTML = html;
  };
  if (fout || !p) {
    leegMaken(`<section class="glas kaart"><h2 class="kop-3">${esc(t('aansl.nogGeen'))}</h2><p class="klein geen-marge boven-8">${esc(fout ?? t('algemeen.laden'))}</p></section>`);
    return;
  }
  if (!p.meters) {
    leegMaken(`<section class="glas kaart"><h2 class="kop-3">${esc(t('fasen.meterMist'))}</h2><p class="klein geen-marge boven-8">${esc(t('fasen.zonderMeter'))}</p><a class="knop knop-licht boven-12" href="energie.html#aansluiting">${esc(t('fasen.naarAansluiting'))}</a></section>`);
    return;
  }
  if (!p.hoogst) {
    leegMaken(`<section class="glas kaart"><h2 class="kop-3">${esc(t('aansl.nogGeen'))}</h2><p class="klein geen-marge boven-8">${esc(t('aansl.nogGeenZin'))}</p></section>`);
    return;
  }
  wand.querySelector('[data-wissel]').innerHTML = wisselHtml();
  wand.querySelector('[data-links]').innerHTML = links();
  wand.querySelector('[data-midden]').innerHTML = midden();
  wand.querySelector('[data-rechts]').innerHTML = rechts();
  wand.querySelector('[data-strook]').innerHTML = strook();
  const k = krapst();
  const zin = k ? t(een() ? 'aansl.nuKortEen' : 'aansl.nuKort', { a: k.a, fase: k.fase, ruimte: A(k.ruimte), grens: A(p.grensA) }) : t('fasen.geenMeting');
  const h = p.hoogst;
  const info = staafInfo();
  tel.innerHTML = `<p class="zin">${esc(zin)}</p>
    ${opvallend()}
    <section class="glas kaart"><div class="wissel" role="group" aria-label="${esc(t('aansl.weergave'))}">${wisselHtml()}</div><div class="grafiek">${grafiek(330, 200, true)}</div><p class="mini staafinfo">${info ? infoHtml(info) : esc(tikHint())}</p></section>
    <div class="vier">
      <div><b>${A(h.a)}<small>A</small></b><span>${esc(t('aansl.tegel.hoogst', { datum: datum(h.dag), van: uurTekst(h.uur) }))}</span></div>
      <div><b>${p.boven.dagen}<small>${esc(dagenWoord(p.boven.dagen))}</small></b><span>${esc(t('aansl.tegel.boven', { a: p.boven.drempelA, van: p.boven.van }))}</span></div>
      ${p.ooit ? `<div><b>${A(p.ooit.a)}<small>A</small></b><span>${esc(t('aansl.tegel.ooit', { maand: maandNaam(p.ooit.maand) }))}</span></div>` : ''}
      <div><b>${esc(zekering())}</b><span>${esc(t('aansl.tegel.zekering'))}</span></div>
    </div>
    ${perFase()}
    <p class="mini geen-marge boven-4 rechts-4 links-4">${esc(t('aansl.zoMeetZin'))}</p>`;
}

const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);

/** Een staaf aantikken toont wat erbij hoort; nog eens tikken haalt het weg. */
function kiesStaaf(sleutel) {
  gekozen = gekozen === sleutel ? null : sleutel;
  tekenNu();
  document.querySelector(`${app.zicht()} [data-staaf="${CSS.escape(sleutel)}"]`)?.focus({ preventScroll: true });
}

document.addEventListener('click', (e) => {
  const staaf = e.target.closest?.('[data-staaf]');
  if (staaf) {
    kiesStaaf(staaf.dataset.staaf);
    return;
  }
  const el = e.target.closest?.('button[data-blik]');
  if (!el) return;
  blik = el.dataset.blik;
  gekozen = null;
  teken();
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-staaf]')) {
    e.preventDefault();
    kiesStaaf(e.target.dataset.staaf);
  } else if (e.key === 'Escape' && gekozen) {
    gekozen = null;
    teken();
  }
});

app.start('opbrengst');
void laad();
void laadNu();
haal('api/zon').then((z) => ((zon = z), teken())).catch(() => {});
setInterval(() => void laad(), 15 * 60_000);
setInterval(() => void laadNu(), 60_000);
