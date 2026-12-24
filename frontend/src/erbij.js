/*
 * Iemand toevoegen (besluit 441, schets Wand-Losse-App en Tel-Losse-App), in de
 * stijl van Wie woont hier bij Inrichten. Vier stappen: wie het is, wat het
 * wordt, waaraan het huis ziet dat diegene thuis is, en SunArc op de telefoon.
 *
 * De stap staat achter # in het adres, zodat de terugknop van de telefoon werkt:
 * #wie, #wat/<id>, #thuis/<id>, #tel/<id> en #zonder (iemand zonder account).
 * Kiezen doet alleen de hoofdgebruiker (besluit 151). Een andere bewoner of een
 * beheerder krijgt de code: wie daarmee inlogt, is eerst gast.
 */
'use strict';
/* global losseDelen, wieGezicht, wieHuizen, wieKaarten */

const { haal, deur } = app;
const { esc, metHtml, pad, letOp, punten } = losseDelen;

/** Zoveel rijen met telefoons, zodat het op de wand past; zijn er meer, dan is de laatste rij een lijst met de rest. */
const RIJEN = 3;

/** api/bewoners; undefined is nog niet gevraagd, null is niet te lezen. */
let data;
let los = null;
let sessie = null;
let huisData = null;
let zon = null;
/** Staat Een account maken open. */
let uitleg = false;
/** Bij iemand zonder account: de naam, en welke telefoon. */
let naam = '';
let gekozenBron = null;
let bezig = false;
let fout = '';

const plek = () => {
  const [stap, ...rest] = decodeURIComponent(location.hash.slice(1)).split('/');
  return { stap: stap || 'wie', id: rest.join('/') || null };
};
const naar = (stap, id = null, vervang = false) => {
  const h = `#${id ? `${stap}/${encodeURIComponent(id)}` : stap}`;
  if (vervang) location.replace(h);
  else location.hash = h;
};

/** Iedereen die SunArc kent, en de accounts die nog niets zijn, in één vorm. */
function mensen() {
  return [
    ...(data?.bewoners ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: 'bewoner', account: true, x })),
    ...(data?.gasten ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: 'gast', account: x.account, x })),
    ...(data?.schermen ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: 'scherm', account: true, x })),
    ...(data?.accounts ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: null, account: true, x })),
  ];
}
const mens = (id) => mensen().find((p) => p.id === id) ?? null;
const hoofd = () => (data?.bewoners ?? []).find((b) => b.hoofd) ?? null;

async function stuur(body) {
  if (bezig) return false;
  bezig = true;
  try {
    const res = await deur('api/bewoners', body);
    const uit = await res.json().catch(() => ({}));
    if (res.ok) {
      data = uit;
      fout = '';
      return true;
    }
    fout = uit.fout ?? t('w.datLukteNiet');
  } catch {
    fout = t('w.datLukteNiet');
  } finally {
    bezig = false;
  }
  teken();
  return false;
}

/* ------------------------------------------------------------- wie het is */

const pijl = '<i class="la-pijl" aria-hidden="true">›</i>';
const foutRegel = () => (fout ? `<span class="fout" role="alert">${esc(fout)}</span>` : '');

function wieVorm() {
  const nieuw = data.accounts ?? [];
  const rij = (p) => `<button type="button" class="tw-rijtje" data-eb-wie="${esc(p.id)}">${wieGezicht(p)}<span><b>${esc(p.naam)}</b><em class="mist">${esc(t('eb.wie.nog'))}</em></span>${pijl}</button>`;
  const lijst = nieuw.length ? `<div class="la-rijen">${nieuw.map((a) => rij({ ...a, soort: null })).join('')}</div>` : '';
  const personen = app.inHA() ? `<div class="la-knoppen"><button type="button" class="knop knop-licht" data-eb-ha="/config/person">${esc(t('la.openHA'))}</button></div>` : '';
  const maak = `<button type="button" class="tw-rijtje" data-eb-uitleg aria-expanded="${uitleg}"><i class="tw-g la-kaal" aria-hidden="true">+</i><span><b>${esc(t('eb.wie.maak'))}</b><em>${esc(t('eb.wie.maakZin'))}</em></span></button>${uitleg ? `<div class="la-meer">${pad('eb.wie.maakPad')}<p>${t('eb.wie.maakUitleg')}</p>${personen}</div>` : ''}`;
  const zonder = `<button type="button" class="tw-rijtje" data-eb-zonder><i class="tw-g la-kaal" aria-hidden="true">${iconen.svg('telefoon')}</i><span><b>${esc(t('eb.wie.zonder'))}</b><em>${esc(t('eb.wie.zonderZin'))}</em></span>${pijl}</button>`;
  return `<p class="la-lead">${esc(t(nieuw.length ? 'eb.wie.lead' : 'eb.wie.geen'))}</p>${lijst}<h3 class="la-tussen">${esc(t('eb.wie.erNiet'))}</h3><div class="la-rijen">${maak}${zonder}</div>`;
}

/* ----------------------------------------------------------- wat het wordt */

function watVorm(p) {
  const omdat = p.soort ? esc(t('inr.wie.omdat.altijd')) : esc(t(`inr.wie.omdat.${p.x.persoon ? 'persoon' : p.x.lokaal ? 'lokaal' : 'geenPersoon'}`, { naam: p.naam }));
  const voorstel = p.soort ? null : p.x.persoon ? 'bewoner' : p.x.lokaal ? 'scherm' : null;
  const h = hoofd();
  return `<div class="la-wie">${wieGezicht(p)}<p>${omdat}</p></div>${wieKaarten(p, { voorstel, hoofd: h ? { id: h.id, naam: h.naam, soort: 'bewoner' } : null })}${foutRegel()}`;
}

async function wordt(p, soort) {
  if (p.soort !== soort) {
    const voor = new Set(mensen().filter((m) => m.soort).map((m) => m.id));
    if (!(await stuur({ actie: 'wat', id: p.id, soort }))) return;
    // Een account wordt een bewoner of gast met een eigen id; een scherm houdt dat van zijn account.
    p = mens(p.id)?.soort ? mens(p.id) : mensen().find((m) => m.soort === soort && !voor.has(m.id));
    if (!p) return naar('wie');
  }
  // Hangt de persoon in Home Assistant al aan dit account, dan valt er niets te kiezen; een scherm is altijd thuis.
  naar(soort === 'scherm' || p.x.gekoppeld ? 'tel' : 'thuis', p.id);
}

/* ------------------------------------------------------------ thuis of weg */

/**
 * Een voorstel voor de naam uit de naam in Home Assistant: "Noor aanwezig (wifi)",
 * "Telefoon van Noor" en "noor-iphone" worden "Noor"; staat er geen naam in, dan niets.
 */
const GEEN_NAAM = /^(?:telefoon|phone|iphone|ipad|android|pixel|galaxy|samsung|oneplus|xiaomi|redmi|nokia|sony|tablet|laptop|watch|tracker|wifi|gsm|mobiel|mobile|aanwezig|present|van|de|het|the|of|my|mijn|pro|max|plus|mini|ultra)$/i;
function naamUit(s) {
  const w = (s ?? '').replace(/\(.*?\)/g, ' ').replace(/['’]s\b/g, ' ').split(/[^\p{L}]+/u).find((x) => x.length > 1 && !GEEN_NAAM.test(x)) ?? '';
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** De telefoons, met wie zo heet bovenaan. */
function bronnen(lijst, wie) {
  const zoek = wie.trim().toLowerCase();
  const lijkt = (x) => (zoek && x.naam.toLowerCase().includes(zoek) ? 0 : 1);
  const op = (via) => lijst.filter((x) => x.via === via).sort((a, b) => lijkt(a) - lijkt(b) || a.naam.localeCompare(b.naam));
  return { app: op('app'), wifi: op('wifi'), anders: op('anders') };
}

/** Eén manier: de uitleg, met de telefoons die Home Assistant zo ziet. */
function manier(via, lijst, kop, nu) {
  const staat = (x) => (x.thuis == null ? '' : t(x.thuis ? `eb.nu.${via}` : `eb.niet.${via}`));
  const knop = (x) => `<button type="button" class="la-bron" data-eb-bron="${esc(x.id)}"${nu !== undefined ? ` aria-pressed="${x.id === nu}"` : ''}><span><b>${esc(x.naam)}</b><small>${esc(staat(x))}</small></span>${nu !== undefined ? '' : pijl}</button>`;
  // Wat in de lijst eronder gekozen is, staat er weer als knop bij.
  const eerste = lijst.length > RIJEN ? RIJEN - 1 : RIJEN;
  const eerst = lijst.filter((x, i) => i < eerste || x.id === nu);
  const rest = lijst.filter((x) => !eerst.includes(x));
  const kies = rest.length ? keuzelijst(rest, taal.t('eb.nog', { n: rest.length })) : '';
  return `<section class="la-kaart la-vast"><h3>${esc(t(`eb.${via}.kop`))}</h3><span class="voor">${esc(t(`eb.${via}.voor`))}</span>${punten([[1, `eb.${via}.1`], [via === 'app' ? 1 : 0, `eb.${via}.2`], [0, `eb.${via}.3`]])}<div class="la-bronnen">${lijst.length ? `<small>${esc(kop)}</small>${eerst.map(knop).join('')}${kies}` : `<p class="mini geen-marge">${esc(t(`eb.${via}.geen`))}</p>`}</div></section>`;
}
const keuzelijst = (lijst, zin) => `<select class="invoer" data-eb-meer aria-label="${esc(zin)}"><option value="">${esc(zin)}</option>${lijst.map((x) => `<option value="${esc(x.id)}">${esc(x.naam)}</option>`).join('')}</select>`;

function manieren(lijst, wie, kop, nu, verder = '') {
  const b = bronnen(lijst, wie);
  const anders = b.anders.length ? `<div class="la-anders"><span>${esc(t('eb.anders'))}</span>${keuzelijst(b.anders, b.anders.find((x) => x.id === nu)?.naam ?? t('eb.kiesLijst'))}</div>` : '';
  return `<div class="la-keus">${manier('app', b.app, kop, nu)}${manier('wifi', b.wifi, kop, nu)}</div>${anders || verder ? `<div class="la-onder">${verder}${anders}</div>` : ''}`;
}

function thuisVorm(p) {
  const kop = `<div class="la-wie">${wieGezicht(p)}<p>${t('eb.thuis.lead', { naam: esc(p.naam), soort: esc(t(`eb.soort.${p.soort}`)) })}</p></div>`;
  const verder = `<div class="la-knoppen"><button type="button" class="knop${p.x.aanwezigheid ? ' knop-licht' : ''}" data-eb-verder>${esc(t(p.x.aanwezigheid ? 'eb.zoHouden' : 'eb.later'))}</button></div>`;
  if (p.x.gekoppeld) return `${kop}${volgtAl(p)}${verder}`;
  return `${kop}${p.x.aanwezigheid ? volgtAl(p) : ''}${manieren((p.x.kiesbaar ?? []).filter((x) => x.id !== p.x.aanwezigheid), p.naam, t('eb.kiesTel', { naam: p.naam }), undefined, verder)}${foutRegel()}`;
}
const volgtAl = (p) => letOp(metHtml('eb.al', { naam: p.naam, bron: p.x.aanwezigheidNaam ?? '' }));

function zonderVorm() {
  const lijst = data.trackers ?? [];
  return `<p class="la-lead">${esc(t('eb.thuis.leadZonder'))}</p>
    ${manieren(lijst, naam, t('eb.kiesTelZonder'), gekozenBron)}
    <div class="la-veld"><label for="eb-naam">${esc(t('eb.naam'))}</label><input class="invoer" id="eb-naam" data-eb-naam maxlength="40" autocomplete="off" value="${esc(naam)}"><button type="button" class="knop knop-licht" data-eb-voegtoe ${gekozenBron && naam.trim() ? '' : 'disabled'}>${esc(t('eb.voegToe'))}</button></div>${foutRegel()}`;
}

/* --------------------------------------------------------- op de telefoon */

/** Waaraan het huis ziet dat iemand thuis is, en wat dat voor zijn telefoon betekent. */
function naVorm(p) {
  if (p.soort === 'scherm') return '';
  if (!p.x.aanwezigheid) return letOp(`${metHtml('eb.na.niets', { naam: p.naam })}${p.soort === 'gast' ? ` ${esc(t('eb.na.gast'))}` : ''}`);
  const via = p.x.kiesbaar?.find((x) => x.id === p.x.aanwezigheid)?.via ?? 'anders';
  return letOp(metHtml(`eb.na.${via}`, { naam: p.naam, bron: p.x.aanwezigheidNaam ?? '' }));
}

/**
 * De code. `p` is wie er net gekozen is; null is de code voor wie hij ook is,
 * van een bewoner die zelf niet kiest.
 */
function telVorm(p) {
  const adres = los?.url ?? losseDelen.adresHier();
  const inHA = !los?.url && app.inHA();
  const eigen = los?.soort === 'eigen';
  const scherm = p?.soort === 'scherm';
  const log = p ? esc(t('eb.doe.logZin', { naam: p.naam })) : esc(t('eb.doe.logLos'));
  const doe = scherm
    ? [[esc(t('eb.tab.scan')), esc(t('eb.tab.scanZin'))], [esc(t('eb.tab.log', { naam: p.naam })), esc(t('eb.tab.logZin'))], [esc(t('eb.tab.klaar')), esc(t('eb.tab.klaarZin'))]]
    : [
        [esc(p ? t('eb.doe.scan', { naam: p.naam }) : t('eb.doe.scanLos')), esc(t(inHA ? 'eb.doe.scanHA' : 'eb.doe.scanZin'))],
        ...(inHA
          ? [[esc(t('eb.doe.inlog')), log], [esc(t('eb.doe.opent')), esc(t('eb.doe.opentZin'))]]
          : eigen
            ? [[esc(t('eb.doe.inlog')), log], [esc(t('eb.doe.zet')), esc(t('la.doe.zetZinBrowser'))]]
            : [[esc(t('eb.doe.zet')), esc(t('la.doe.zetZin'))], [esc(t('eb.doe.log')), log]]),
      ];
  const wie = p
    ? `<div class="la-wie">${wieGezicht(p)}<p>${t('eb.isNu', { naam: esc(p.naam), soort: esc(t(`eb.soort.${p.soort}`)) })}</p></div>`
    : hoofd() ? `<p class="la-lead">${esc(t('eb.telLos', { naam: hoofd().naam }))}</p>` : '';
  const nog = inHA ? letOp(`${esc(t('eb.nogGeenIcoon'))}${losseDelen.magKlaarzetten(data, sessie) ? ` <a href="losseapp.html">${esc(t('eb.naarLos'))} ›</a>` : ''}`) : '';
  return `${wie}<div class="la-klaar">${`<div class="la-code">${losseDelen.qr(adres)}</div>`}${losseDelen.doe(doe)}${app.telStand() || scherm ? '' : losseDelen.foon()}</div>
    ${p ? naVorm(p) : ''}${los?.url && los.via === 'tailscale' ? letOp(esc(t('la.tsTel'))) : ''}${nog}${losseDelen.adresRij(adres, t('eb.link'))}
    ${p ? `<div class="la-knoppen"><a class="knop knop-licht" href="bewoners.html#${encodeURIComponent(scherm ? `scherm:${p.id}` : p.id)}">${esc(t('eb.klaar'))}</a></div>` : ''}`;
}

/* ----------------------------------------------------------------- tekenen */

const TERUG = { href: 'bewoners.html' };
let huisKlaar = false;

/** Het eigen huis in de telefoons en de wand op de kaarten. */
function tekenHuizen(vak) {
  if (!huisData || !vak.querySelector('[data-tw-huis]')) return;
  // Het standaardhuis laadt pas als het nodig is, en tekent dan opnieuw.
  if (!huisKlaar && window.huisThuis && !window.huisThuis.poppenhuis(() => tekenHuizen(vak))) return;
  huisKlaar = true;
  const tek = huismodel.tekening(huisData, { zon, kamer: (r) => huismodel.kamerModel(r, null) });
  wieHuizen(vak, { beschrijving: '', tijd: app.tijdVanDeDag(zon), zon: { aandeel: 0, panelen: tek.panelen }, ...huismodel.huisDelen(tek), net: true, stromen: [], labels: [] }, huisData, zon, teken);
}

function tekenNu() {
  app.schaal();
  const { stap, id } = plek();
  const terug = { ...TERUG, naam: t('eb.terug') };
  const zet = (o) => losseDelen.pagina({ titel: t('bewoners.toevoegen'), terug, ...o });
  if (data === undefined) return void zet({ stappen: [{ naam: t('eb.weg.wie') }], nu: 0, kop: '', inhoud: `<p class="la-lead">${esc(t('algemeen.laden'))}…</p>` });
  if (data === null) return void zet({ stappen: [{ naam: t('eb.weg.wie') }], nu: 0, kop: '', inhoud: `<p class="la-lead">${esc(t('bewoners.geenLogmap'))}</p>` });
  if (data.ik.soort === 'gast') return void zet({ stappen: [{ naam: t('eb.weg.tel') }], nu: 0, kop: '', inhoud: `<p class="la-lead">${esc(t('eb.gast'))}</p>` });
  if (!data.ik.hoofd) return void zet({ stappen: [{ naam: t('eb.weg.tel'), zin: t('eb.zin.tel') }], nu: 0, kop: t('eb.kop.telLos'), inhoud: telVorm(null) });

  const p = id ? mens(id) : null;
  if (id && !p) return naar('wie', null, true);
  // Een stap die er voor deze niet is: dan naar de stap die er wel is.
  if (['wat', 'thuis', 'tel'].includes(stap) && !p) return naar('wie', null, true);
  if ((stap === 'thuis' || stap === 'tel') && !p?.soort) return naar('wat', id, true);

  const scherm = p?.soort === 'scherm';
  const wie = { naam: t('eb.weg.wie'), zin: p?.naam ?? t(stap === 'zonder' ? 'eb.zin.zonder' : 'eb.zin.wie'), naar: '#wie' };
  const weg = stap === 'zonder' ? [wie, { naam: t('eb.weg.thuis'), zin: t('eb.zin.thuis') }] : [
    wie,
    { naam: t('eb.weg.wat'), zin: p?.soort ? t(`inr.wie.soort.${p.soort}`) : t('eb.zin.wat'), naar: `#wat/${encodeURIComponent(id ?? '')}` },
    ...(scherm ? [] : [{ naam: t('eb.weg.thuis'), zin: p?.x.aanwezigheidNaam ? t('eb.zin.volgt', { naam: p.x.aanwezigheidNaam }) : t(stap === 'tel' ? 'eb.zin.later' : 'eb.zin.thuis'), naar: `#thuis/${encodeURIComponent(id ?? '')}` }]),
    { naam: t(scherm ? 'eb.weg.tablet' : 'eb.weg.tel'), zin: t('eb.zin.tel') },
  ];
  const [nu, kop, inhoud] =
    stap === 'zonder' ? [1, t('eb.kop.thuisZonder'), zonderVorm()]
    : stap === 'wat' ? [1, t('inr.wie.kop.geen', { naam: p.naam }), watVorm(p)]
    : stap === 'thuis' ? [2, t('eb.kop.thuis', { naam: p.naam }), thuisVorm(p)]
    : stap === 'tel' ? [weg.length - 1, scherm ? t('eb.kop.tablet') : t('eb.kop.tel', { naam: p.naam }), telVorm(p)]
    : [0, t('eb.kop.wie'), wieVorm()];
  const el = zet({ stappen: weg, nu, kop, inhoud });
  if (el && stap === 'wat') tekenHuizen(el);
}
const teken = app.gebundeld(tekenNu);

/* ------------------------------------------------------------ wat je doet */

addEventListener('hashchange', () => {
  fout = '';
  teken();
  scrollTo(0, 0);
});
addEventListener('standwissel', teken);

async function kiesBron(id) {
  const { stap, id: wie } = plek();
  if (stap === 'zonder') {
    gekozenBron = id;
    if (!naam.trim()) naam = naamUit((data.trackers ?? []).find((x) => x.id === id)?.naam);
    teken();
  } else if (await stuur({ actie: 'aanwezigheid', id: wie, bron: id })) naar('tel', wie);
}

document.addEventListener('click', async (e) => {
  const knop = /** @type {HTMLButtonElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
  if (!knop || !data) return;
  const d = knop.dataset;
  const { id } = plek();
  if (d.ebWie) naar('wat', d.ebWie);
  else if (knop.hasAttribute('data-eb-uitleg')) {
    uitleg = !uitleg;
    teken();
  } else if (knop.hasAttribute('data-eb-zonder')) naar('zonder');
  else if (d.ebHa) {
    app.onthoudPagina('erbij.html');
    if (!app.naarHAScherm(d.ebHa)) app.vergeetPagina();
  } else if (d.wieSoort) {
    const p = mens(id);
    if (p) await wordt(p, d.wieSoort);
  } else if (d.ebBron) await kiesBron(d.ebBron);
  else if (knop.hasAttribute('data-eb-verder')) naar('tel', id);
  else if (knop.hasAttribute('data-eb-voegtoe')) {
    const voor = new Set((data.gasten ?? []).map((g) => g.id));
    if (!(await stuur({ actie: 'tracker', bron: gekozenBron, naam: naam.trim() }))) return;
    const nieuw = (data.gasten ?? []).find((g) => !voor.has(g.id));
    location.href = `bewoners.html${nieuw ? `#${encodeURIComponent(nieuw.id)}` : ''}`;
  }
});
document.addEventListener('change', (e) => {
  const el = /** @type {HTMLSelectElement} */ (e.target);
  if (el.matches('[data-eb-meer]') && el.value) void kiesBron(el.value);
});
document.addEventListener('input', (e) => {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (!el.matches('[data-eb-naam]')) return;
  naam = el.value;
  const knop = /** @type {HTMLButtonElement | null} */ (el.parentElement?.querySelector('[data-eb-voegtoe]') ?? null);
  if (knop) knop.disabled = !(gekozenBron && naam.trim());
});

/* Een nieuw account of een nieuwe telefoon in Home Assistant staat hier vanzelf bij. */
async function kijk() {
  const { stap } = plek();
  if (document.visibilityState !== 'visible' || bezig || !data?.ik.hoofd || !['wie', 'thuis', 'zonder'].includes(stap)) return;
  // Niet tekenen onder iemand die net typt of kiest.
  if (document.activeElement?.matches?.('input, select')) return;
  const nu = await haal('api/bewoners').catch(() => null);
  if (!nu || bezig || JSON.stringify(nu) === JSON.stringify(data)) return;
  data = nu;
  teken();
}
setInterval(() => void kijk(), 5000);

app.start('instellingen');
teken();
void (async () => {
  const [b, l, s, h, z] = await Promise.allSettled([haal('api/bewoners'), haal('api/losse-app'), haal('api/sessie'), haal('api/huis'), haal('api/zon')]);
  data = b.status === 'fulfilled' ? b.value : null;
  if (l.status === 'fulfilled') los = l.value;
  if (s.status === 'fulfilled') sessie = s.value;
  if (h.status === 'fulfilled') huisData = h.value;
  if (z.status === 'fulfilled') zon = z.value;
  teken();
})();
