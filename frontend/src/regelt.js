/*
 * Klimaat › Automatisch regelen (besluit 451 en 452): per kamer of SunArc de verwarming en airco zelf zet.
 *   lijst      elke kamer met zijn schakelaar; wat nog niet mag, staat dicht
 *   blad       klaar: wat SunArc gaat doen. Aan: wat hij deed. Uitval: wat er teruggezet is. Nog niet: wat er ontbreekt.
 * De dienst beslist of een kamer mag (api/regelt); het scherm laat alleen zien waarom.
 *   wieRegelt.laad()    de stand van de dienst
 *   wieRegelt.er()      is er iets te kiezen in dit huis?
 *   wieRegelt.zin()     de korte zin in de lijst met delen
 *   wieRegelt.vorm(o)   het deel voor wand en telefoon. o: volgers [{ naam, met }], icoon(id), meten(id) de kamer bij
 *                       Meten en regeling, magDoel(id)
 *   wieRegelt.kaart(o)  de kaart bovenaan Klimaat op de telefoon: elke kamer met zijn schakelaar
 *   wieRegelt.inKamer(id) de schakelaar op de bladzijde van een kamer zelf
 *   wieRegelt.na        wat er na laden of een keuze getekend moet worden
 *   wieRegelt.zetDoel   (kamer, graden) zet het doel van overdag
 *   wieRegelt.kamers()  elke kamer in één zin, voor het blad Vernieuwd
 */
const wieRegelt = (function (global) {
  'use strict';
  const t = (k, p) => global.taal.t(k, p);
  const esc = (s) => global.app.esc(s);
  const graden = (c) => `${global.app.nl(c, Number.isInteger(c) ? 0 : 1)}°`;
  const ik = (n) => global.iconen?.svg?.(n) ?? '';
  const namen = (x) => new Intl.ListFormat(global.taal.locale, { type: 'conjunction' }).format(x);

  /** Wat de dienst zegt (api/regelt), of null. */
  let blad = null;
  /** De kamer die open staat (Thuis wijst er een aan met ?regel=), en of dat de vraag vooraf is. */
  let open = new URLSearchParams(location.search).get('regel');
  let vraag = false;
  /** Alles stoppen vraagt op de kaart eerst of je het zeker weet. */
  let stopVraag = false;
  let geladen = false;
  /** Loopt er een keuze, dan telt een tweede tik niet. */
  let bezig = false;
  /** De kamer waar hier een proef met het vangnet begon, tot hij klaar is. */
  let proefIn = null;
  let klok = 0;

  const api = { laad, er: () => (blad?.kamers.length ?? 0) > 0, klaar: () => geladen, zin, kamers: () => (blad?.kamers ?? []).map((k) => ({ naam: k.naam, soort: soortVan(k), zin: korteZin(k) })), vorm, kaart, inKamer, na: () => {}, zetDoel: (_kamer, _c) => {}, open: (id) => (open = id) };
  // Ook als venster-eigenschap: een ander script ziet zo of dit er al is.
  global.wieRegelt = api;

  async function laad() {
    try {
      blad = await global.app.haal('api/regelt');
    } catch {
      // Een huis waar SunArc niets mag bedienen, heeft dit deel niet.
      blad = null;
    }
    geladen = true;
    naProef();
    straks();
    api.na();
  }

  /** De proef die hier begon is klaar: dan zegt de regel bovenaan hoe het afliep, en niet meer dat hij loopt. */
  function naProef() {
    const punt = blad?.kamers.find((k) => k.id === proefIn)?.punten?.find((p) => p.id === 'vangnet');
    if (!punt || punt.loopt) return;
    proefIn = null;
    global.groep.zegBewaard(punt.goed ? 'ok' : 'fout', t(punt.goed ? 'regelt.p.vangnet' : 'regelt.p.proefMis'));
  }

  /** Loopt er een proef, of gebeurt er net iets, dan snel weer kijken. */
  function straks() {
    clearTimeout(klok);
    const loopt = blad?.kamers.some((k) => k.punten?.some((p) => p.id === 'vangnet' && p.loopt) || (k.aan && k.waarom === 'wacht-op-vangnet'));
    if (loopt) klok = setTimeout(() => void laad(), 3000);
  }

  /** Hoe een kamer ervoor staat: `regelt`, `terug` (even niet), `klaar`, `mee`. */
  const soortVan = (k) => (k.aan ? (k.waarom === 'regelt' ? 'regelt' : 'terug') : k.klaar ? 'klaar' : 'mee');
  const mist = (k) => (k.punten ?? []).filter((p) => !p.goed).length;
  /** Hoeveel dagen er minstens nog gemeten moet worden (14 dagen, waarvan 7 met verwarmen of koelen). */
  const nogDagen = (k) => {
    const p = (k.punten ?? []).find((x) => x.id === 'gemeten' && !x.goed);
    return p ? Math.max(14 - p.dagen, 7 - p.gewerkt, 1) : 0;
  };

  function zin() {
    if (!blad) return '…';
    const aan = blad.kamers.filter((k) => k.aan);
    const regelt = aan.filter((k) => k.waarom === 'regelt').length;
    if (aan.length && !regelt) return t('regelt.even');
    if (regelt) return regelt === blad.kamers.length ? t('regelt.alle', { n: regelt }) : t('regelt.telt', { n: regelt, van: blad.kamers.length });
    const klaar = blad.kamers.filter((k) => k.klaar);
    return klaar.length ? t('regelt.zijnKlaar', { n: klaar.length, namen: namen(klaar.map((k) => k.naam)) }) : t('regelt.alleenMee');
  }

  /** Wat het apparaat nu doet, in een paar woorden. */
  function doetNu(k) {
    const a = k.apparaten.find((x) => x.actie === 'heat' || x.actie === 'cool');
    return a?.doelC != null ? t(a.actie === 'cool' ? 'regelt.koelt' : 'regelt.verwarmt', { graden: graden(a.doelC) }) : t('regelt.nietsNodig');
  }

  function korteZin(k) {
    if (k.aan && k.waarom === 'regelt') {
      const zelf = k.apparaten.find((a) => a.bijgesteldTotMs != null);
      return zelf ? t('regelt.jijTot', { klok: global.app.klokVan(zelf.bijgesteldTotMs) }) : doetNu(k);
    }
    if (k.aan) return t(`regelt.waarom.${k.waarom}`);
    if (k.klaar) return t('regelt.klaar');
    if (k.punten == null) return t('regelt.kijkt');
    return nogDagen(k) ? t('regelt.nogMeten', { n: nogDagen(k) }) : t('regelt.nogNodig', { n: mist(k) });
  }

  const PIL = { regelt: 'regelt.pil.regelt', terug: 'regelt.pil.terug', klaar: 'regelt.pil.mee', mee: 'regelt.pil.mee' };
  /** De schakelaar; wat dicht is, opent het blad met wat er ontbreekt. */
  function schuif(k, soort) {
    const vorm = soort === 'regelt' ? 'is-aan' : soort === 'terug' ? 'is-wacht' : soort === 'klaar' ? '' : 'is-dicht';
    return `<button type="button" class="kr-schuif ${vorm}" role="switch" aria-checked="${k.aan}" data-regelt-schuif="${esc(k.id)}" aria-label="${esc(t('regelt.schuif', { naam: k.naam }))}"><i></i></button>`;
  }
  /** Zelf bijgesteld aan het apparaat: hier geef je de kamer terug, zonder ernaar te zoeken (besluit 457). */
  const bijgesteld = (k) => k.aan && k.waarom === 'regelt' && k.apparaten.some((a) => a.bijgesteldTotMs != null);
  const weerKnop = (k) => (bijgesteld(k) ? `<button type="button" class="knop knop-licht kr-weer" data-regelt-weer="${esc(k.id)}"${bezig ? ' disabled' : ''}>${esc(t('regelt.weerAutomatisch'))}</button>` : '');
  function rij(k, o) {
    const soort = soortVan(k);
    return `<li class="kr-rij is-${soort}${open === k.id ? ' is-open' : ''}">
      <button type="button" class="kr-kamer" data-regelt-kamer="${esc(k.id)}" aria-expanded="${open === k.id}"><span class="zv-ik">${o.icoon?.(k.id) ?? ik('kamer')}</span><span class="kr-tekst"><b>${esc(k.naam)}</b><small>${esc(korteZin(k))}</small></span><span class="kr-pil">${esc(t(PIL[soort]))}</span></button>${schuif(k, soort)}${weerKnop(k)}</li>`;
  }
  const volger = (v, o) => `<li class="kr-rij is-volgt"><span class="kr-kamer"><span class="zv-ik">${o.icoon?.(null) ?? ik('kamer')}</span><span class="kr-tekst"><b>${esc(v.naam)}</b><small>${esc(t('klimaat.doetMee', { naam: v.met }))}</small></span></span><span></span></li>`;

  /* ------------------------------------------------------------- het blad */

  const knop = (doe, tekst, licht = false) => `<button type="button" class="knop${licht ? ' knop-licht' : ''}" ${doe}${bezig ? ' disabled' : ''}>${esc(tekst)}</button>`;
  const kop = (tekst, pil = '') => `<div class="kr-kop"><b>${esc(tekst)}</b>${pil}<button type="button" class="mt-sluit" data-regelt-sluit aria-label="${esc(t('kz.sluit'))}">×</button></div>`;

  function doelZin(k) {
    const { dag = {}, nacht = {} } = k.doelen;
    const uit = [];
    if (dag.heat != null) uit.push(nacht.heat != null && nacht.heat !== dag.heat ? t('regelt.doelNacht', { dag: graden(dag.heat), nacht: graden(nacht.heat) }) : t('regelt.doel', { dag: graden(dag.heat) }));
    if (dag.cool != null) uit.push(t('regelt.doelKoel', { graden: graden(dag.cool) }));
    return uit.join(' ');
  }

  function vraagBlad(k) {
    const w = (k.punten ?? []).find((p) => p.id === 'vermogen')?.apparaten.reduce((s, a) => s + (a.w ?? 0), 0) ?? 0;
    const regel = (icoon, b, zin_) => `<li>${ik(icoon)}<span><b>${esc(b)}</b>${zin_ ? `<small>${esc(zin_)}</small>` : ''}</span></li>`;
    return `${kop(t('regelt.vraag', { naam: k.naam }))}
      <ul class="kr-doet">
        ${regel('klimaat', t('regelt.doet.zet'), doelZin(k))}
        ${blad.zekering && w > 0 ? regel('meter', t('regelt.doet.zekering'), t('regelt.doet.vermogen', { w: global.app.nl(w, 0) })) : ''}
        ${regel('hand', t('regelt.doet.hand'), t('regelt.doet.handZin'))}
        ${regel('schild', t('regelt.doet.vangnet'), t('regelt.doet.vangnetZin'))}
      </ul>
      ${tip(k)}
      <p class="kr-noot">${esc(t('regelt.noot'))}</p>
      <div class="kr-knoppen">${knop(`data-regelt-aan="${esc(k.id)}"`, t('regelt.laat'), true)}${knop('data-regelt-sluit', t('regelt.nogNiet'))}</div>`;
  }

  const wanneer = (ms) => {
    const dag = new Date(blad.nu).toDateString() !== new Date(ms).toDateString();
    return dag ? t('algemeen.gisterenOm', { klok: global.app.klokVan(ms) }) : global.app.klokVan(ms);
  };
  function gebeurd(g, k, metKamer = false) {
    const a = metKamer ? k.naam : k.apparaten.length > 1 ? k.apparaten.find((x) => x.id === g.apparaat)?.naam : null;
    const stand = g.actie === 'off' || g.doelC == null ? t('regelt.uitgezet') : graden(g.doelC);
    const wat = g.soort === 'zet' ? t(g.actie === 'off' ? 'regelt.deed.uit' : g.actie === 'cool' ? 'regelt.deed.koel' : 'regelt.deed.warm', { graden: g.doelC == null ? '' : graden(g.doelC) })
      : g.soort === 'bewoner' || g.soort === 'ander' ? t(`regelt.deed.${g.soort}`, { stand, klok: g.totMs ? global.app.klokVan(g.totMs) : '' })
        : t(`regelt.deed.${g.soort === 'aan' ? 'begin' : g.soort === 'uit' ? 'stop' : g.soort}`);
    return `<li><time>${esc(wanneer(g.tMs))}</time><span>${esc(a ? `${a}: ${wat}` : wat)}</span></li>`;
  }

  function aanBlad(k) {
    const n = k.telling ?? { dagen: 0, bijgesteld: 0, vangnet: 0 };
    const deed = k.gebeurd.slice(0, 5);
    const tel = (b, zin_) => `<span><b>${esc(b)}</b><small>${esc(zin_)}</small></span>`;
    return `${kop(k.naam, `<span class="kr-pil is-regelt">${esc(t('regelt.pil.regelt'))}</span>`)}
      <div class="kr-nu"><b>${esc(korteZin(k))}</b>${k.temperatuurC == null ? '' : `<small>${esc(t('regelt.nuGraden', { graden: graden(Math.round(k.temperatuurC * 10) / 10) }))}</small>`}</div>
      ${deed.length ? `<span class="label">${esc(t('regelt.watDeed'))}</span><ol class="kr-dag">${deed.map((g) => gebeurd(g, k)).join('')}</ol>` : ''}
      <div class="kr-telt">${tel(t('regelt.tel.dagen', { n: n.dagen }), t('regelt.tel.regelt'))}${tel(t('regelt.tel.keer', { n: n.bijgesteld }), t('regelt.tel.bijgesteld'))}${tel(t('regelt.tel.keer', { n: n.vangnet }), t('regelt.tel.vangnet'))}</div>
      <div class="kr-knoppen">${knop(`data-regelt-uit="${esc(k.id)}"`, t('regelt.stop'))}</div>`;
  }

  function terugBlad(k) {
    const u = blad.uitval;
    const zelf = k.waarom === 'uit-in-ha';
    // Vanzelf verder kan alleen na een uitval; anders is de bewoner aan zet.
    const wacht = zelf || k.waarom === 'wacht-op-bewoner';
    const uitleg = u && (k.waarom === 'teruggezet' || k.waarom === 'wacht-op-bewoner') ? t('regelt.uitval.zin', { naam: k.naam }) : t(`regelt.uitleg.${k.waarom}`);
    const deed = k.gebeurd.filter((g) => g.soort === 'vangnet' || g.soort === 'verder').slice(0, 3);
    return `${kop(u ? t('regelt.uitval', { klok: wanneer(u.sindsMs) }) : k.naam)}
      <p class="kr-noot los">${esc(uitleg)}</p>
      ${deed.length ? `<ol class="kr-dag">${deed.map((g) => gebeurd(g, k)).join('')}</ol>` : ''}
      ${u && !zelf ? `<p class="kr-noot">${esc(t(wacht ? 'regelt.uitval.wacht' : 'regelt.uitval.vanzelf'))}</p>` : ''}
      <div class="kr-knoppen">${wacht ? knop('data-regelt-verder', t('regelt.weer'), true) : ''}${knop(`data-regelt-uit="${esc(k.id)}"`, t('regelt.stop'))}</div>`;
  }

  /** Eén punt: of het klopt, wat er gemeten is, en wat je eraan kunt doen. */
  function punt(p, k, o) {
    const r = (b, zin_, doe = '') => `<li class="is-${p.goed ? 'goed' : 'nog'}"><i aria-hidden="true">${p.goed ? '✓' : '·'}</i><span><b>${esc(b)}</b>${zin_ ? `<small>${esc(zin_)}</small>` : ''}${doe}</span></li>`;
    const naar = (href, tekst, extra = '') => `<a class="knop knop-klein kr-klein" href="${href}" ${extra}>${esc(tekst)}</a>`;
    if (p.id === 'gemeten') return p.goed ? r(t('regelt.p.gemeten', { n: p.dagen }), t(p.koelt ? 'regelt.p.gekoeld' : 'regelt.p.gewerkt', { n: p.gewerkt })) : r(t('regelt.p.gemetenNiet'), t(p.koelt ? 'regelt.p.gemetenKoel' : 'regelt.p.gemetenZin', { n: Math.min(p.dagen, 14), gewerkt: Math.min(p.gewerkt, 7) }));
    if (p.id === 'vermogen') {
      const zonder = p.apparaten.filter((a) => !a.w).map((a) => a.naam);
      if (p.goed) return r(t('regelt.p.vermogen'), p.apparaten.map((a) => `${a.naam} ${global.app.nl(a.w, 0)} W`).join(', '));
      return r(t('regelt.p.vermogenNiet'), namen(zonder), naar('#meten', t('regelt.p.vulIn'), `data-naar-meten="${esc(o.meten?.(k.id) ?? k.id)}"`));
    }
    if (p.id === 'doel') {
      if (p.haaltC == null) return r(t('regelt.p.doelNog'), t('regelt.p.doelNogZin', { doel: graden(p.doelC) }));
      const zin_ = t(p.goed ? 'regelt.p.doelGoed' : 'regelt.p.doelNiet', { doel: graden(p.doelC), haalt: graden(p.haaltC) });
      return r(t(p.goed ? 'regelt.p.doel' : 'regelt.p.doelPast'), zin_, !p.goed && o.magDoel?.(k.id) ? knop(`data-regelt-doel="${esc(k.id)}:${p.haaltC}"`, t('regelt.p.zetDoel', { graden: graden(p.haaltC) })).replace('class="knop"', 'class="knop knop-klein kr-klein"') : '');
    }
    if (p.id === 'terugweg') return r(t('regelt.p.terugweg'), t('regelt.p.terugwegZin'), naar('#verwarming', t('regelt.p.kiesVerwarming')));
    if (p.goed) return r(t('regelt.p.vangnet'));
    if (!p.kan) return r(t('regelt.p.vangnetWeg'), t('regelt.p.vangnetWegZin'));
    if (p.loopt) return r(t('regelt.p.proefLoopt'), t('regelt.p.proefZin'));
    const doe = knop(`data-regelt-proef="${esc(k.id)}"`, t('regelt.p.test')).replace('class="knop"', 'class="knop knop-klein kr-klein"');
    return p.proef ? r(t('regelt.p.proefMis'), t('regelt.p.proefMisZin'), doe) : r(t('regelt.p.nietGetest'), t('regelt.p.proefZin'), doe);
  }

  /** Stelt de bewoner hier vaak zelf bij, dan een tip. De schakelaar blijft er niet door dicht. */
  function tip(k) {
    if (k.vaakBijgesteld == null) return '';
    const n = global.app.nl(k.vaakBijgesteld, Number.isInteger(k.vaakBijgesteld) ? 0 : 1);
    return `<p class="kr-noot"><b>${esc(t('regelt.tip', { n }))}</b> ${esc(t(k.doelen.dag?.heat == null ? 'regelt.tipKoel' : 'regelt.tipWarm'))}</p>`;
  }

  const nogBlad = (k, o) => `${kop(k.naam, `<span class="kr-pil">${esc(t('regelt.pil.mee'))}</span>`)}
      <p class="kr-noot los">${esc(t(k.punten == null ? 'regelt.kijktZin' : 'regelt.magAls'))}</p>
      ${k.punten == null ? '' : `<ul class="kr-punten">${k.punten.map((p) => punt(p, k, o)).join('')}</ul>`}
      ${tip(k)}
      ${k.klaar ? `<div class="kr-knoppen">${knop(`data-regelt-vraag="${esc(k.id)}"`, t('regelt.laat'), true)}</div>` : ''}`;

  /** Wat SunArc in alle kamers deed, het nieuwste eerst. */
  function deedAlles() {
    const alles = blad.kamers.flatMap((k) => k.gebeurd.map((g) => ({ g, k }))).sort((a, b) => b.g.tMs - a.g.tMs).slice(0, 6);
    return alles.length ? `<section class="kr-alles"><span class="label">${esc(t('regelt.deedAlles'))}</span><ol class="kr-dag">${alles.map((x) => gebeurd(x.g, x.k, true)).join('')}</ol></section>` : '';
  }

  /** Met de temperatuur van nu ervoor: "Nu 20,3°, niets nodig". */
  function metTemp(k) {
    const zin_ = korteZin(k);
    if (!k.aan || k.waarom !== 'regelt' || k.temperatuurC == null) return zin_;
    const kort = k.apparaten.some((a) => a.bijgesteldTotMs != null) || doetNu(k) !== t('regelt.nietsNodig') ? zin_.charAt(0).toLowerCase() + zin_.slice(1) : t('regelt.nietsNodigKort');
    return t('regelt.nuEn', { graden: graden(Math.round(k.temperatuurC * 10) / 10), zin: kort });
  }

  /** De kaart bovenaan Klimaat op de telefoon (schets design/app2/Tel-Klimaat-Automatisch.html). */
  function kaart() {
    if (!blad?.kamers.length) return '';
    const aan = blad.kamers.filter((k) => k.aan);
    const regelt = aan.filter((k) => k.waarom === 'regelt').length;
    const klaar = blad.kamers.filter((k) => k.klaar).length;
    const kopZin = aan.length && !regelt ? t('regelt.even') : regelt ? t(regelt === blad.kamers.length ? 'regelt.kaart.alle' : 'regelt.kaart.deel', { n: regelt, van: blad.kamers.length }) : klaar ? t('regelt.kaart.klaar', { n: klaar }) : t('regelt.kaart.meet');
    const rijen = blad.kamers.map((k) => `<div class="ar-rij is-${soortVan(k)}"><a href="#regelt" data-regelt-toon="${esc(k.id)}"><b>${esc(k.naam)}</b><small>${esc(metTemp(k))}</small></a>${schuif(k, soortVan(k))}${weerKnop(k)}</div>`).join('');
    const voet = aan.length
      ? `<a class="ar-voet" href="#regelt" data-regelt-toon=""><span>${esc(t('regelt.deedAlles'))}</span><span aria-hidden="true">›</span></a>
         ${stopVraag
    ? `<div class="ar-zeker"><small>${esc(t('regelt.allesZin'))}</small><div class="kr-knoppen">${knop('data-regelt-stop', t('regelt.stopAlles'))}${knop('data-regelt-stopvraag', t('regelt.nogNiet'))}</div></div>`
    : `<button type="button" class="ar-voet" data-regelt-stopvraag><span>${esc(t('regelt.alles'))}</span><span aria-hidden="true">›</span></button>`}`
      : `<p class="ar-noot">${esc(t('regelt.meetMee'))}</p>`;
    return `<section class="ar${aan.length ? ' is-aan' : ''}"><div class="ar-kop"><span class="ar-ik">${ik('schild')}</span><b>${esc(t('regelt.titel'))}</b><small>${esc(kopZin)}</small></div>${rijen}${voet}</section>`;
  }

  /** De schakelaar op de bladzijde van een kamer; leeg als SunArc deze kamer niet kan regelen. */
  function inKamer(id) {
    const k = blad?.kamers.find((x) => x.id === id);
    if (!k) return '';
    const zin_ = k.aan && k.waarom === 'regelt' && !bijgesteld(k) ? t('regelt.kamer.aan') : korteZin(k);
    return `<section class="ar ar-een${k.aan ? ' is-aan' : ''}"><div class="ar-rij is-${soortVan(k)}"><span><b>${esc(t('regelt.titel'))}</b><small>${esc(zin_)}</small></span>${schuif(k, soortVan(k))}${weerKnop(k)}</div>
      <a class="ar-voet" href="#regelt" data-regelt-toon="${esc(k.id)}"><span>${esc(t(k.aan ? 'regelt.kamer.deed' : 'regelt.kamer.bekijk'))}</span><span aria-hidden="true">›</span></a></section>`;
  }

  function vorm(o = {}) {
    if (!blad) return `<h2 class="kop-2">${esc(t('regelt.titel'))}</h2>`;
    const k = blad.kamers.find((x) => x.id === open) ?? null;
    const aan = blad.kamers.filter((x) => x.aan);
    const regelt = aan.filter((x) => x.waarom === 'regelt').length;
    const lead = aan.length && !regelt ? t('regelt.lead.even') : regelt ? t('regelt.lead.aan', { n: regelt, van: blad.kamers.length }) : t('regelt.lead');
    const lijst = `<ol class="kr-lijst">${blad.kamers.map((x) => rij(x, o)).join('')}${(o.volgers ?? []).map((v) => volger(v, o)).join('')}</ol>`;
    const voet = `<div class="kr-stop"><span><b>${esc(t('regelt.alles'))}</b><small>${esc(t('regelt.allesZin'))}</small></span><button type="button" class="knop" data-regelt-stop${aan.length && !bezig ? '' : ' disabled'}>${esc(t('regelt.stopAlles'))}</button></div>`;
    const inhoud = !k ? '' : k.aan ? (k.waarom === 'regelt' ? aanBlad(k) : terugBlad(k)) : vraag && k.klaar ? vraagBlad(k) : nogBlad(k, o);
    const slot = k ? '' : `${aan.length ? deedAlles() : ''}<p class="ar-noot">${esc(t(aan.length ? 'regelt.slot' : 'regelt.meetMee'))}</p>`;
    return `<h2 class="kop-2">${esc(t('regelt.titel'))}</h2>
      <p class="klein geen-marge">${esc(lead)}</p>
      <div class="kr${k ? ' kr-twee' : ''}"><div class="kr-links">${lijst}${voet}</div>${k ? `<section class="kr-blad" aria-live="polite">${inhoud}</section>` : ''}</div>${slot}`;
  }

  /* ----------------------------------------------------------- de keuzes */

  async function kies(body, gelukt, na) {
    if (bezig) return;
    bezig = true;
    api.na();
    global.groep.zegBewaard('bezig', t('groep.bewaren'));
    try {
      const uit = await global.groep.stuur('api/regelt', body);
      if (uit == null) return;
      if (!uit.ok) return void global.groep.zegBewaard('fout', uit.fout);
      blad = uit.antwoord.blad ?? blad;
      vraag = false;
      stopVraag = false;
      const mislukt = uit.antwoord.mislukt ?? [];
      global.groep.zegBewaard(mislukt.length ? 'fout' : 'ok', mislukt.length ? t('regelt.mislukt', { namen: namen(mislukt) }) : gelukt);
      na?.();
    } catch {
      global.groep.zegBewaard('fout', t('groep.geenVerbinding'));
    } finally {
      bezig = false;
      straks();
      api.na();
    }
  }

  document.addEventListener('click', (e) => {
    const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('[data-regelt-kamer], [data-regelt-toon], [data-regelt-stopvraag], [data-regelt-schuif], [data-regelt-sluit], [data-regelt-vraag], [data-regelt-aan], [data-regelt-uit], [data-regelt-stop], [data-regelt-verder], [data-regelt-weer], [data-regelt-proef], [data-regelt-doel]'));
    if (!el) return;
    const d = el.dataset;
    if (d.regeltStopvraag != null) stopVraag = !stopVraag;
    else if (d.regeltToon != null) {
      // Een link naar het deel zelf: open daar meteen deze kamer.
      open = d.regeltToon || null;
      vraag = false;
    } else if (d.regeltKamer != null) {
      open = open === d.regeltKamer ? null : d.regeltKamer;
      vraag = false;
    } else if (d.regeltSchuif != null) {
      const k = blad?.kamers.find((x) => x.id === d.regeltSchuif);
      if (k?.aan) return void kies({ kamer: k.id, aan: false }, t('regelt.gestopt', { naam: k.naam }));
      open = d.regeltSchuif;
      vraag = true;
      // Vanaf de kaart of de kamer: de vraag staat bij Automatisch regelen zelf.
      if (location.hash !== '#regelt') location.hash = '#regelt';
    } else if (d.regeltSluit != null) {
      open = null;
      vraag = false;
    } else if (d.regeltVraag != null) vraag = true;
    else if (d.regeltAan != null) return void kies({ kamer: d.regeltAan, aan: true }, t('regelt.begonnen'));
    else if (d.regeltUit != null) return void kies({ kamer: d.regeltUit, aan: false }, t('regelt.gestoptKort'));
    else if (d.regeltStop != null) return void kies({ stop: true }, t('regelt.allesGestopt'));
    else if (d.regeltWeer != null) {
      // Het apparaat staat een tel later goed: dan klopt ook de regel eronder.
      return void kies({ kamer: d.regeltWeer, weer: true }, t('regelt.deed.verder'), () => setTimeout(() => void laad(), 4000));
    } else if (d.regeltVerder != null) return void kies({ verder: true }, t('regelt.begonnen'));
    else if (d.regeltProef != null) {
      const kamer = d.regeltProef;
      return void kies({ kamer, proef: true }, t('regelt.p.proefLoopt'), () => (proefIn = kamer));
    }
    else if (d.regeltDoel != null) {
      const [kamer, c] = [d.regeltDoel.slice(0, d.regeltDoel.lastIndexOf(':')), Number(d.regeltDoel.slice(d.regeltDoel.lastIndexOf(':') + 1))];
      return void api.zetDoel(kamer, c);
    }
    api.na();
  });

  return api;
})(window);
