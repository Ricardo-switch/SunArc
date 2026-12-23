/*
 * Je huis (besluit 308, stap 2 tot 5): de tekentafel in de standen Vorm, Kamers,
 * Apparaten en Huis (het huis zoals getekend, kit/huis-maat.js, zoals op Thuis), met de echte etages, kamers, zones en apparaten uit de indeling. De schets is de maatstaf
 * (design/app2/Wand-Huis-Tekenen en Tel-Huis-Tekenen); de motor staat in
 * kit/huistekenen.js en is dezelfde als in de schets.
 *
 * Alles gaat door één deur, `api/huistekening`: lezen geeft de vorm van het
 * huis (de gebouwen van Daken en panelen, of een rechthoek uit het
 * woningtype), de etages, de kamers, de apparaten en wat er al getekend is;
 * bewaren zet alleen de tekening, de zonelijnen, en per apparaat de kamer en
 * de plek in de indeling (een plek naast een zonelijn zet ook de zone). Er gaat niets naar Home
 * Assistant. Bewaren gebeurt na het loslaten, en het antwoord tekent de
 * tekening niet opnieuw: wat onder je vinger ligt, blijft liggen.
 *
 * Bij Vorm (stap 4) staat wat elke bron van het huis vindt: de 3D-kaart, de
 * plattegrond of zonder kaart, met de hoogte. Een andere bron kiezen geldt ook
 * bij Daken en panelen; een buitenmuur rechttrekken blijft in de tekening. De
 * kaarten vraagt hij pas na de melding van Daken en panelen (besluit 256).
 *
 * Ricardo keurde Je huis goed op 17 november 2026 (kwaliteitsronde, stap 3).
 * Sinds 0.191.0 kan hier ook wat eerst alleen bij Kamers en indeling kon: de
 * etage, de soort en naam van een kamer, buiten en verbergen (zie "de
 * indeling" hieronder). Kamers en indeling gaat weg in dezelfde versie als het
 * blad Klimaat per kamer, waar Verwarmen en koelen heen gaat.
 */
'use strict';

const { haal, deur, esc } = app;
const $ = (s, r = document) => r.querySelector(s);
const WIJS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';

let tekenaar = null;
/** Het antwoord van de dienst bij het openen van de pagina. */
let laatste = null;
/** De standen: Huis is het huis in 3D uit de tekening (stap 5). */
const STANDEN = ['vorm', 'dak', 'kamers', 'apparaten', 'huis'];
/** Wat de dienst als bron en als hoek van het hoofdhuis gaf; een andere bron gaat alleen mee als je hem koos. */
const dienst = { bron: null, nul: null, kaarten: null };
/** De kaarten vragen: bezig, of wat er misging. */
const kijk = { bezig: false, fout: null };

const { opsomming, HUIS_OP_ERF, BUITEN_ETAGE, zonderLosBuiten } = huisVoor;
/** Het huis voor de motor (src/huisvoor.js), met de kaarten die hij hier kan vragen. */
const huisVoorMotor = (d) => huisVoor.huisVoorMotor(metLaadpalen(d), kijk);
/**
 * De laadpaal als plek in de tekening (besluit 366): elke paal van een auto die SunArc kent, en die nog niet bewaard
 * of verborgen is, staat erbij als `laadpaal:<apparaat>`. Hij begint op de oprit (of in de garage als hij daar staat);
 * waar je hem neerzet, tekent Thuis hem.
 */
function metLaadpalen(d) {
  const autos = (huisData?.opslag?.autos ?? []).filter((a) => a.laadpaal && a.paalNaam != null);
  if (!autos.length) return d;
  const er = new Set([...(d.apparaten ?? []).map((a) => a.id), ...(d.verborgenLijst ?? []).map((a) => a.id)]);
  const kamers = d.kamers ?? [];
  const buiten = kamers.filter((k) => k.etage === BUITEN_ETAGE);
  const met = (lijst, woord) => lijst.find((k) => k.id === woord || k.soort === woord || new RegExp(woord, 'i').test(k.naam ?? ''));
  const extra = [];
  for (const a of autos) {
    const id = `laadpaal:${a.laadpaal}`;
    if (er.has(id) || extra.some((x) => x.id === id)) continue;
    const kamer = (a.paalPlek === 'garage' ? met(kamers, 'garage') : a.paalPlek === 'carport' ? met(buiten, 'carport') : null) ?? met(buiten, 'oprit') ?? buiten[0] ?? null;
    if (kamer) extra.push({ id, naam: a.paalNaam, soort: 'laadpaal', kamer: kamer.id });
  }
  return extra.length ? { ...d, apparaten: [...(d.apparaten ?? []), ...extra] } : d;
}
/* ------------------------------------------------------------ de indeling */

/*
 * Stap 3 van de kwaliteitsronde (schets Wand-Huis-Aanvulling):
 * wat eerst alleen bij Kamers en indeling kon, staat in de bladen van Je huis.
 * De etage (naam, onder het dak, volgorde, erbij of weg), de soort en de naam
 * van een kamer, wat er rond het huis is en waar de thuisaccu staat, en een
 * apparaat verbergen of terughalen. Het bewaart in dezelfde indeling als
 * Kamers en indeling, met dezelfde regels (`api/indeling`).
 */
let info = null;
let huisData = null;

/*
 * Huis: het huis zoals getekend, met kit/huis-maat.js en dezelfde opties als op Thuis
 * (src/huisthuis-opties.js), zonder wat nu gebeurt. Open: de gekozen etage los met meubels; dicht: het hele huis met
 * het erf, een heel diepe tuin korter. Slepen draait het (de hoek van de tekenaar).
 */
function huisTekening(tk, B, H) {
  if (!globalThis.huisMaat || !globalThis.huisOpties) return '';
  const ho = globalThis.huisOpties;
  try {
    const o = ho.opties(tk, {}, huisData);
    Object.assign(o, { hoek: tk.st.hoek, rand: 16, boven: 0, stroom: [], dakLabel: null, aan: [], avond: false, hemel: { tijd: 'dag', wolken: 0 } });
    // Smal (de telefoon): zonder namen in de tekening, zoals op Thuis; de kamers staan in het blad.
    if (B < 600) o.stil = true;
    if (tk.st.dicht) ho.tuinKorter(o, o.huisDoos);
    else {
      const beneden = tk.huis.beneden ?? 'bg';
      Object.assign(o, { etage: tk.st.etage, meubels: true, passend: 'huis', buiten: {}, bomen: [], geenEiland: tk.st.etage !== beneden });
    }
    return globalThis.huisMaat.teken(tk, B, H, o).svg;
  } catch (e) {
    console.warn('Het huis zoals getekend lukte niet.', e);
    return '';
  }
}
async function laadIndeling() {
  const [i, h] = await Promise.allSettled([haal('api/indeling'), haal('api/huis')]);
  if (i.status === 'fulfilled') info = i.value;
  if (h.status === 'fulfilled') huisData = h.value;
}
function concept() {
  const basis = info?.indeling ?? info?.voorstel;
  return basis ? JSON.parse(JSON.stringify(basis)) : null;
}
/**
 * De etages van boven naar beneden. Zonder eigen volgorde alleen wat het huis heeft: de dienst noemt er ook een zonder
 * kamers, en die kon je dan niet toevoegen (besluit 362).
 */
const volgordeVan = (d) => {
  if (d.volgorde?.length) return [...d.volgorde];
  const heeft = (id) => !tekenaar || tekenaar.huis.etages.some((e) => e.id === id) || d.dak === id || d.etages?.[id] || (d.kamers ?? []).some((k) => k.etage === id);
  return (info?.etages ?? []).map((e) => e.id).filter((id) => id !== 'buiten' && heeft(id));
};
/** De bovenste etage van het huis, zoals het getekend is. */
const topEtage = () => tekenaar.huis.etages.find((e) => !e.buiten) ?? null;
// Een lijstje van vóór 6 november 2026 kent de border niet: die stond er toen altijd.
const rondVan = (d) => (d?.rond ? { border: true, allebei: false, ...d.rond } : huismodel.rondNu(huisData));

/*
 * De plekken buiten voor een apparaat (besluit 269; sinds besluit 317 hier, eerst
 * bij Kamers en indeling): de voordeur altijd, en elk deel rond het huis;
 * wat nog niet aan staat, gaat aan als je het kiest (18-11). Een plek zonder ruimte krijgt er een als je er een apparaat zet.
 */
const binnenEtage = (k) => k.etage !== 'buiten' && !huismodel.isBuiten({ id: k.etage }, k);
const ruimteVanId = (id) => (huisData?.etages ?? []).flatMap((e) => e.ruimtes ?? []).find((r) => r.id === id) ?? null;
const buitenSoort = (k) => (k.buiten ?? ruimteVanId(k.id)?.buiten ?? huismodel.soortBuiten(k)).soort;
function plekNaam(soort, rond, kamers = []) {
  if (soort === 'voordeur') return t('huis.buiten.voordeur');
  // Met een voortuin heet de tuin Achtertuin; zonder voortuin gewoon Tuin.
  if (soort === 'tuin') return t(rond?.voortuin || kamers.some((k) => !binnenEtage(k) && buitenSoort(k) === 'voortuin') ? 'soort.buiten.tuin' : 'huis.buiten.tuin');
  if (soort === 'tuinhuis') return t(huismodel.huisjeNaam(rond));
  if (soort === 'carport') return t('soort.buiten.carport');
  return t(`huis.buiten.${soort}`);
}
/** [{ waarde: kamer-id of `plek:soort`, naam }] */
function plekkenBuiten(d) {
  const rond = rondVan(d);
  const kamers = (d?.kamers ?? []).filter((k) => !binnenEtage(k));
  // Ook wat nog niet aan staat (18-11), na wat aan staat: kiezen zet het aan (plekErbij).
  const delen = huismodel.rondom().filter(([, , s]) => s);
  const soorten = ['voordeur', ...delen.filter(([w]) => huismodel.rondAan(rond, w)).map(([, , s]) => s), ...delen.filter(([w]) => !huismodel.rondAan(rond, w)).map(([, , s]) => s)];
  // Een deel dat al een zone is van een ruimte buiten (het terras in de tuin), staat niet nog eens los.
  const alsZone = new Set(kamers.flatMap((k) => (k.zones ?? []).flatMap((z) => [z.id, z.naam.toLowerCase()])));
  const vast = soorten.filter((soort) => kamers.some((x) => buitenSoort(x) === soort) || !alsZone.has(soort)).map((soort) => {
    const k = kamers.find((x) => buitenSoort(x) === soort);
    return { waarde: k ? k.id : `plek:${soort}`, naam: k?.naam ?? plekNaam(soort, rond, kamers) };
  });
  const rest = kamers.filter((k) => !vast.some((p) => p.waarde === k.id)).map((k) => ({ waarde: k.id, naam: k.naam }));
  // De delen van een ruimte buiten, zoals het terras en de border in de tuin, elk achter zijn ruimte.
  return [...vast, ...rest].flatMap((p) => {
    const k = kamers.find((x) => x.id === p.waarde);
    // Een ruimte met delen krijgt een eigen kopje: Achtertuin met Tuinhuis, Border en Terras.
    return k?.zones?.length ? [{ ...p, groep: k.naam }, ...k.zones.map((z) => ({ waarde: `${k.id}~${z.id}`, naam: z.naam, groep: k.naam }))] : [p];
  });
}
/** De ruimte van een plek in een indeling, of een nieuwe als hij er nog niet is. Geeft het id. */
function plekErbij(next, soort, nogEen = false) {
  const bestaat = next.kamers.filter((k) => !binnenEtage(k) && buitenSoort(k) === soort);
  // Nog een (een tweede overkapping): een eigen ruimte, met een nummer achter de naam.
  if (bestaat.length && !nogEen) return bestaat[0].id;
  let rond = rondVan(next);
  // Een deel dat nog niet aan stond, gaat aan, met waar het aan hangt (de carport aan de oprit).
  const deel = huismodel.rondom().find(([, , s]) => s === soort)?.[0];
  if (deel && !huismodel.rondAan(rond, deel)) {
    const aan = huismodel.hangtAan(deel);
    if (aan && !rond[aan]) rond = huismodel.rondWissel(rond, aan);
    if (!rond[deel]) rond = huismodel.rondWissel(rond, deel);
    next.rond = rond;
  }
  const naam = bestaat.length ? `${plekNaam(soort, rond, next.kamers)} ${bestaat.length + 1}` : plekNaam(soort, rond, next.kamers);
  let id = naam.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'buiten';
  for (let i = 2, basis = id; next.kamers.some((k) => k.id === id); i++) id = `${basis}-${i}`;
  next.kamers.push({ id, naam, etage: 'buiten', buiten: { soort, auto: (soort === 'oprit' || soort === 'carport') && !!rond.auto, tuinhuis: false }, zones: [], regelzone: null, haGebied: null });
  return id;
}
/** Een vaste etage op zijn plek: de kelder onderaan, de derde verdieping bovenaan. */
function opZijnPlek(volgorde, id) {
  const plek = (x) => (info?.standaard ?? []).findIndex((s) => s.id === x);
  const mijn = plek(id);
  const voor = volgorde.findIndex((x) => plek(x) > mijn && plek(x) !== -1);
  const uit = [...volgorde];
  uit.splice(voor === -1 ? uit.length : voor, 0, id);
  return uit;
}

const indeling = {
  /** Wat de bladen tonen. */
  gegevens() {
    const d = concept();
    if (!d || !tekenaar) return null;
    const v = volgordeVan(d);
    const e = tekenaar.st.etage;
    const i = v.indexOf(e);
    const rond = rondVan(d);
    const accu = huisData?.opslag?.batterij ?? null;
    const accuNu = d.accu?.plek === 'binnen' ? `binnen:${d.accu.kamer}` : d.accu?.plek === 'garage' && rond.garage ? 'garage' : 'gevel';
    const binnen = (d.kamers ?? []).filter((k) => k.etage !== 'buiten' && !huismodel.isBuiten({ id: k.etage }, k));
    return {
      etage: { kanHoger: i > 0, kanLager: i >= 0 && i < v.length - 1, kanWeg: e !== 'bg' && !(d.kamers ?? []).some((k) => k.etage === e) },
      nieuweEtages: (info?.standaard ?? []).filter((s) => s.id !== 'buiten' && !v.includes(s.id)).map((s) => [s.id, s.naam]),
      // Wat aan iets anders hangt (de auto aan de oprit, de border aan de tuin), alleen als dat er is.
      // Het tuinhuis en het schuurtje als twee losse knoppen: je kunt ze allebei hebben.
      rond: huismodel.rondom()
        .filter(([w]) => !huismodel.hangtAan(w) || huismodel.rondAan(rond, huismodel.hangtAan(w)))
        .flatMap(([w, naam, , icoon]) => (w === 'tuinhuis'
          ? ['tuinhuis', 'schuurtje'].map((x) => ({ w: `huisje:${x}`, naam: t(x === 'tuinhuis' ? 'inr.tuinhuis' : 'inr.schuurtje'), icoon: x === 'tuinhuis' ? 'tuinhuis' : 'schuur', aan: huismodel.huisjesVan(rond)[x] }))
          : [{ w, naam, icoon, aan: huismodel.rondAan(rond, w) }])),
      huisje: null,
      accu: accu
        ? { naam: accu.naam, nu: accuNu, opties: [['gevel', t('indeling.accu.gevel')], ...(rond.garage ? [['garage', t('indeling.accu.garage')]] : []), ...binnen.map((k) => [`binnen:${k.id}`, k.naam])] }
        : null,
      soorten: huismodel.KAMER_SOORTEN,
      buitenSoorten: huismodel.BUITEN_SOORTEN,
      // Waar een kamer kan staan: de etages van dit huis, en buiten (besluit 362).
      // Een zolder erbij kan als de bovenste etage nog geen zolder heet (besluit 362).
      zolderErbij: v.length < 10 && !/zolder|attic|loft/i.test(topEtage()?.naam ?? ''),
      etages: (info.etages ?? []).map((x) => [x.id, d.etages?.[x.id] ?? x.standaardNaam]),
      plekken: plekkenBuiten(d),
      // Wat buiten nog geen ruimte is (de voortuin, de achtertuin, de oprit…), om een vak meteen zo te noemen.
      // Is er al een overkapping, dan kan er nog een bij: `overkapping+`.
      nieuwBuiten: [...plekkenBuiten(d), (d.kamers ?? []).some((k) => !binnenEtage(k) && buitenSoort(k) === 'overkapping') ? { waarde: 'plek:overkapping+', naam: t('ht.buiten.nogEenKap') } : { waarde: 'plek:overkapping', naam: plekNaam('overkapping', rond, d.kamers ?? []) }]
        .filter((p) => p.waarde.startsWith('plek:') && !['voordeur', 'garage', 'tuinhuis', 'schuur'].includes(p.waarde.slice(5)))
        .map((p) => ({ soort: p.waarde.slice(5), naam: p.naam, icoon: ['oprit', 'overkapping'].includes(p.waarde.slice(5).replace('+', '')) ? p.waarde.slice(5).replace('+', '') : 'tuin' })),
    };
  },

  /** Een tik of een veld: de indeling aanpassen en bewaren, daarna het blad en de tekening opnieuw. */
  async doe(actie, w) {
    if (actie === 'klimaat') {
      // Verwarmen en koelen staat bij Klimaat, in het blad van de kamer (besluit 317).
      location.href = `comfort.html#${encodeURIComponent(w)}`;
      return;
    }
    if (actie === 'erf') return kamerActie({ erf: w }, 'api/huistekening');
    if (actie === 'erf-kamer') return erfKamer(String(w));
    if (actie === 'kamer-etage') return kamerActie({ actie: 'etage', kamer: w?.kamer, etage: w?.w });
    if (actie === 'kamer-toevoegen') return kamerActie({ actie: 'toevoegen', gebied: w });
    if (actie === 'kamers-toevoegen') return kamerActie({ actie: 'toevoegen', gebieden: String(w).split('|') });
    if (actie === 'vak-gebied') return vakKamer({ actie: 'toevoegen', gebied: w });
    if (actie === 'vak-verhuis') return vakKamer({ actie: 'etage', kamer: w });
    if (['kamer-verbergen', 'kamer-terughalen', 'kamer-weghalen', 'kamer-houden'].includes(actie)) return kamerActie({ actie: actie.slice(6), kamer: w });
    if (!tekenaar) return;
    /*
     * Eerst bewaren wat je net tekende, en dan de indeling van nu (besluit 362): met die van het openen van de pagina
     * ging de tekening van daarna weg.
     */
    for (let i = 0; i < 40 && !tekenaar.st.bewaard && !tekenaar.st.fout; i++) await wacht(100);
    info = (await haal('api/indeling').catch(() => null)) ?? info;
    const next = concept();
    if (!next) return;
    const etage = tekenaar.st.etage;
    /** @type {string | boolean} Een etage erbij of weg: naar welke etage daarna; verschoven: true. */
    let structuur = false;
    if (actie === 'etage-naam') {
      const standaard = info.etages.find((x) => x.id === etage)?.standaardNaam;
      if (!w || w === standaard) delete next.etages[etage];
      else next.etages[etage] = w;
    } else if (actie === 'onderdak') {
      // Onder het dak (besluit 362): een zolder is de bovenste etage.
      const top = topEtage();
      if (!top) return;
      next.dak = w === 'zolder' ? top.id : w;
    } else if (actie === 'onderdak-etage') {
      // Een zolder erbij, boven de bovenste etage: daar zet je daarna kamers in.
      const top = topEtage();
      if (w !== '+' || !top) return;
      const v = volgordeVan(next);
      const n = top.id === 'bg' ? 0 : Number(/^e(\d+)$/.exec(top.id)?.[1] ?? NaN);
      const id = Number.isFinite(n) && !v.includes(`e${n + 1}`) ? `e${n + 1}` : 'zolder';
      if (v.includes(id)) return;
      next.volgorde = [id, ...v];
      next.etages = { ...next.etages, [id]: t('ht.od.zolder') };
      next.dak = id;
      structuur = id;
    } else if (actie === 'buiten-soort') {
      // Wat voor plek buiten het is (besluit 362); dat deel staat dan ook aan bij wat er rond het huis is.
      const k = (next.kamers ?? []).find((x) => x.id === w?.kamer);
      if (!k || !w.w) return;
      k.buiten = { auto: false, tuinhuis: false, ...(k.buiten ?? {}), soort: w.w };
      next.rond = huismodel.rondMet(next.rond ?? null, w.w) ?? undefined;
    } else if (actie === 'kap') {
      // Hoe een overkapping eruitziet (besluit 362).
      const [id, veld, waarde] = String(w).split('|');
      const k = (next.kamers ?? []).find((x) => x.id === id);
      const nu = tekenaar.kamers[id]?.kap;
      if (!k || !nu) return;
      const kap = { ...nu };
      if (veld === 'los') kap.los = waarde === '1' ? true : undefined;
      else if (veld === 'hoogteM') kap.hoogteM = Math.min(4, Math.max(2, Math.round((nu.hoogteM + Number(waarde)) * 10) / 10));
      else if (veld === 'vorm' || veld === 'dak') kap[veld] = waarde;
      else return;
      k.buiten = { auto: false, tuinhuis: false, ...(k.buiten ?? {}), soort: 'overkapping', kap };
    } else if (actie === 'vliering-hoogte') {
      const hoogteM = Math.round((tekenaar.huis.onderDak.hoogteM + Number(w)) * 10) / 10;
      next.vliering = { ...next.vliering, hoogteM: Math.min(3, Math.max(0.5, hoogteM)) };
    } else if (actie === 'vliering-luik') {
      next.vliering = { ...next.vliering, luik: w || undefined };
    } else if (actie === 'app-vliering') {
      // Een apparaat op de vliering hoort bij de kamer met het luik; het staat niet in de tekening.
      const top = topEtage();
      const onder = tekenaar.huis.kamers.filter((k) => k.etage === top?.id);
      const kamer = tekenaar.huis.onderDak?.luik ?? (onder.find((k) => k.soort === 'hal') ?? onder[0])?.id;
      if (!kamer) return;
      const bij = tekenaar.st.apparaten.find((x) => x.id === w)?.bij ?? [];
      for (const id of new Set([w, ...bij.map((b) => b.id)])) {
        const { plek: _p, raam: _r, ...oud } = next.apparaten[id] ?? {};
        next.apparaten[id] = { ...oud, kamer, zone: null, ...(id === w ? { vliering: true } : {}) };
      }
      tekenaar.st.wapen = null;
    } else if (actie === 'schuif') {
      const v = volgordeVan(next);
      const i = v.indexOf(etage);
      const j = i + Number(w);
      if (i < 0 || j < 0 || j >= v.length) return;
      [v[i], v[j]] = [v[j], v[i]];
      next.volgorde = v;
      structuur = true;
    } else if (actie === 'etage-erbij') {
      next.volgorde = opZijnPlek(volgordeVan(next), w);
      structuur = w;
    } else if (actie === 'etage-weg') {
      next.volgorde = volgordeVan(next).filter((x) => x !== etage);
      delete next.etages[etage];
      if (next.dak === etage) delete next.dak;
      structuur = 'bg';
    } else if (actie === 'etage-hoogte') {
      // Besluit 372: een eigen hoogte per etage, 2,2 tot 4 m, op 10 cm.
      const nu = tekenaar.huis.etages.find((x) => x.id === etage)?.hoogte ?? 2.7;
      next.etageHoogte = { ...(next.etageHoogte ?? {}), [etage]: Math.min(4, Math.max(2.2, Math.round((nu + Number(w)) * 10) / 10)) };
    } else if (actie === 'zone-maak') {
      // Stap 6 (besluit 372): een kamer krijgt twee zones, de kamer zelf en de nieuwe. Besluit 373: het gekozen vak wordt
      // daarna die zone, met een stippellijn naar de kamer ernaast.
      const [kamerId, naamIn] = typeof w === 'string' ? w.split('|') : [w?.kamer, w?.w];
      const k = (next.kamers ?? []).find((x) => x.id === kamerId);
      const naam = String(naamIn ?? '').trim().slice(0, 40);
      if (!k || !naam || (k.zones ?? []).length >= 2) return;
      const slug = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'zone';
      const zones = (k.zones ?? []).length ? [...k.zones] : [{ id: 'kamer', naam: k.naam }];
      let id = slug(naam);
      for (let n = 2; zones.some((z) => z.id === id); n++) id = `${slug(naam)}-${n}`;
      k.zones = [...zones, { id, naam }];
      const vak = tekenaar.st.kies?.soort === 'ruimte' ? tekenaar.st.kies.id : null;
      if (vak != null) naNoem = { vak, kamer: `${kamerId}~${id}`, open: true };
      // Een gebied uit Home Assistant: zijn apparaten zonder kamer gaan mee in de nieuwe zone.
      if (typeof w === 'string') {
        for (const a of tekenaar.huis.apparaten ?? []) {
          if (a.kamer || a.gebied?.trim().toLowerCase() !== naam.toLowerCase()) continue;
          next.apparaten[a.id] = { ...(next.apparaten[a.id] ?? {}), kamer: kamerId, zone: id };
        }
      }
    } else if (actie === 'kamer-als-zone') {
      // Een bekende kamer als zone van de kamer ernaast (punt B van Lent): zijn naam en apparaten gaan mee, de kamer zelf
      // gaat weg. Niet een kamer van de verwarming: die blijft altijd een kamer.
      const [kamerId, wie] = String(w).split('|');
      const k = (next.kamers ?? []).find((x) => x.id === kamerId);
      const was = (next.kamers ?? []).find((x) => x.id === wie);
      const warm = new Set(tekenaar.huis.kamersHa?.verwarming ?? []);
      if (!k || !was || k === was || (k.zones ?? []).length >= 2 || (was.zones ?? []).length || was.regelzone || was.meedoenMet || warm.has(was.id)) return;
      const slug = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'zone';
      const zones = (k.zones ?? []).length ? [...k.zones] : [{ id: 'kamer', naam: k.naam }];
      let id = slug(was.naam);
      for (let n = 2; zones.some((z) => z.id === id); n++) id = `${slug(was.naam)}-${n}`;
      k.zones = [...zones, { id, naam: was.naam, ...(was.soort ? { soort: was.soort } : {}) }];
      for (const [a, p] of Object.entries(next.apparaten ?? {})) if (p?.kamer === was.id) next.apparaten[a] = { ...p, kamer: k.id, zone: id };
      next.kamers = next.kamers.filter((x) => x !== was);
      if (next.kamersVerborgen) next.kamersVerborgen = next.kamersVerborgen.filter((x) => x !== was.id);
      // Het gebied blijft bekend, zodat het niet als nieuwe kamer terugkomt.
      if (was.haGebied) next.haBekend = [...new Set([...(next.haBekend ?? []), was.haGebied])].sort();
      next.haMelders = true;
      const vak = tekenaar.st.kies?.soort === 'ruimte' ? tekenaar.st.kies.id : null;
      if (vak != null) naNoem = { vak, kamer: `${kamerId}~${id}`, open: true };
    } else if (actie === 'zone-weg') {
      // Een zelf gemaakte zone weer weg (besluit 372): de laatste gaat, met de stippellijn; zijn apparaten blijven in de kamer.
      const k = (next.kamers ?? []).find((x) => x.id === w);
      if (!k || k.zones?.[0]?.id !== 'kamer' || k.zones.length < 2) return;
      const weg = k.zones.at(-1).id;
      k.zones = k.zones.length > 2 ? k.zones.slice(0, -1) : [];
      if (k.zones.length < 2) delete k.zoneLijn;
      for (const [id, a] of Object.entries(next.apparaten ?? {})) if (a?.kamer === k.id && (a.zone === weg || !k.zones.length)) next.apparaten[id] = { ...a, zone: null };
      // Het vak van die zone (besluit 373) wordt weer een vak zonder naam.
      const vak = tekenaar.st.kies?.soort === 'ruimte' ? tekenaar.st.kies.id : null;
      if (vak != null && tekenaar.vloer().ruimtes[vak]?.kamer === `${k.id}~${weg}`) naNoem = { vak, leeg: true };
    } else if (actie === 'kamer-soort' || actie === 'kamer-naam') {
      const k = (next.kamers ?? []).find((x) => x.id === w?.kamer);
      if (!k) return;
      if (actie === 'kamer-naam') {
        if (!w.w || w.w === k.naam) return;
        k.naam = w.w;
      } else if (w.w) k.soort = w.w;
      else delete k.soort;
    } else if (actie === 'woning' || actie === 'buur' || actie === 'woning-ja' || actie === 'woning-gezien' || actie === 'garage' || actie === 'flat') {
      // Wat voor huis: de soort en de muren tegen de buren, samen bewaard.
      const w0 = tekenaar.huis.woning ?? {};
      // Wie hier kiest, zag het voorstel: dan komt het niet opnieuw (besluit 362), met een bekende voorkant ook niet na besluit 365.
      next.woningGezien = true;
      if (tekenaar.huis.straat?.bekend !== false) next.woningGezienStraat = true;
      const g = actie === 'garage' ? woningDeel.metGarage(w0.kaart, w) : null;
      if (actie === 'garage' && !g) return;
      if (g) {
        next.woning = g.soort;
        next.buren = g.buren;
      } else if (actie === 'flat') {
        // Een appartement: de verdieping of erboven een hoger of lager.
        const f = woningDeel.stap({ verdieping: next.verdieping ?? w0.verdieping, erboven: next.erboven ?? w0.erboven }, w.wat, w.d);
        next.verdieping = f.verdieping;
        next.erboven = f.erboven;
      } else if (actie === 'woning-ja' && w0.kaart) {
        next.woning = w0.kaart.soort;
        next.buren = w0.kaart.buren;
      } else if (actie === 'woning') {
        next.woning = w;
        next.buren = woningDeel.burenBij(w, w0.kaart, next.buren ?? w0.buren);
      } else if (actie === 'buur') {
        next.buren = woningDeel.wissel(next.buren ?? w0.buren, w);
        const soort = next.woning ?? w0.soort;
        // Een muur erbij bij een vrijstaand huis maakt het een twee-onder-een-kap; geen enkele meer: vrijstaand.
        if (next.buren.length && (!soort || soort === 'vrijstaand')) next.woning = next.buren.filter((k) => k !== 'achter').length > 1 ? 'rij' : 'tweekap';
        else if (!next.buren.length && soort !== 'appartement') next.woning = 'vrijstaand';
        else next.woning = soort;
      }
    } else if (actie === 'buur-zet' || actie === 'buur-deel') {
      // Stap 2: een muur van het huis tegen de buren, of niet; de hele muur of een deel ervan (in meters vanaf het begin).
      const [kant, wat, a, b] = String(w).split(':');
      const w0 = tekenaar.huis.woning ?? {};
      next.woningGezien = true;
      if (tekenaar.huis.straat?.bekend !== false) next.woningGezienStraat = true;
      next.buren = next.buren ?? w0.buren ?? [];
      if (actie === 'buur-zet') {
        const nu = new Set(next.buren);
        // Gedeeld en warm, gedeeld en koud (een garage of berging van de buren, besluit 371), of alleen van jou.
        const koud = new Set(next.burenKoud ?? w0.koud ?? []);
        if (wat === 'ja' || wat === 'koud') nu.add(kant);
        else {
          nu.delete(kant);
          if (next.burenDeel) delete next.burenDeel[kant];
        }
        if (wat === 'koud') koud.add(kant);
        else koud.delete(kant);
        next.buren = woningDeel.KANTEN.filter((k) => nu.has(k));
        const koudLijst = next.buren.filter((k) => koud.has(k));
        next.burenKoud = koudLijst.length ? koudLijst : undefined;
        const soort = next.woning ?? w0.soort;
        if (next.buren.length && (!soort || soort === 'vrijstaand')) next.woning = next.buren.length > 1 ? 'rij' : 'tweekap';
        else if (!next.buren.length && soort !== 'appartement') next.woning = 'vrijstaand';
        else next.woning = soort;
      } else {
        const deel = { ...(next.burenDeel ?? w0.deel ?? {}) };
        if (wat === 'heel') delete deel[kant];
        // Het begin: de eerste 40% (niet het midden: daar zit het knopje om de muur te schuiven).
        else if (wat === 'deel') deel[kant] = [0, Math.max(0.5, Math.round(Number(a) * 4) / 10)];
        else deel[kant] = [Number(wat), Number(a)];
        next.burenDeel = Object.keys(deel).length ? deel : undefined;
      }
      void b;
    } else if (actie === 'rond') next.rond = String(w).startsWith('huisje:') ? huismodel.huisjeWissel(rondVan(next), w.slice(7)) : huismodel.rondWissel(rondVan(next), w);
    else if (actie === 'huisje') next.rond = { ...rondVan(next), schuur: w === 'schuur', allebei: w === 'beide' };
    else if (actie === 'accu') {
      if (w === 'gevel') delete next.accu;
      else next.accu = w === 'garage' ? { plek: 'garage', kamer: null } : { plek: 'binnen', kamer: w.slice(7) };
    } else if (actie === 'verberg') {
      // De kamer blijft bewaard: Terughalen zet hem weer waar hij stond.
      next.verborgen = [...new Set([...(next.verborgen ?? []), w])];
      tekenaar.st.wapen = null;
      tekenaar.st.kies = null;
    } else if (actie === 'terug') next.verborgen = (next.verborgen ?? []).filter((x) => x !== w);
    else if (actie === 'samenvoegen') {
      // Een gebouw dat ook als deel van de tuin stond: wat in dat deel stond, gaat naar het gebouw; het deel is weg.
      const van = next.kamers.find((k) => k.id === w.van);
      if (!van || !next.kamers.some((k) => k.id === w.kamer)) return;
      for (const a of Object.values(next.apparaten)) {
        if (a.kamer === w.van && a.zone === w.zone) {
          a.kamer = w.kamer;
          a.zone = null;
          delete a.plek;
        }
      }
      van.zones = (van.zones ?? []).filter((z) => z.id !== w.zone);
    } else if (actie === 'vak-buiten') {
      // Een vak buiten wordt een plek die er nog niet was: eerst de ruimte in de indeling, daarna noemt de tekening het vak zo.
      const vak = tekenaar.st.kies?.soort === 'ruimte' ? tekenaar.st.kies.id : null;
      naNoem = { vak, kamer: plekErbij(next, String(w).replace(/\+$/, ''), String(w).endsWith('+')) };
    } else if (actie === 'app-buiten') {
      // Een apparaat buiten (besluit 269 en 317): bij de voordeur, in de garage; een plek zonder ruimte komt er nu bij.
      // Ook in een deel van een ruimte buiten, zoals het terras of de border in de tuin: `kamer~zone`.
      const [app, plek] = String(w).split('|');
      const [ruimte, zone = null] = plek.split('~');
      const kamer = ruimte.startsWith('plek:') ? plekErbij(next, ruimte.slice(5)) : ruimte;
      next.apparaten[app] = { ...(next.apparaten[app] ?? {}), kamer, zone };
      // Eén apparaat, één bolletje: wat erin zit, zoals de schijnwerper van een camera, gaat mee.
      for (const b of tekenaar.st.apparaten.find((x) => x.id === app)?.bij ?? []) {
        if (b.id === app) continue;
        const { plek: _plek, ...oud } = next.apparaten[b.id] ?? {};
        next.apparaten[b.id] = { ...oud, kamer, zone };
      }
      next.verborgen = (next.verborgen ?? []).filter((x) => x !== app);
      tekenaar.st.wapen = null;
      tekenaar.st.kies = null;
    } else return;
    const res = await deur('api/indeling', next);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      tekenaar.st.fout = res?.status === 403 ? t('indeling.beheerder') : (body.fout ?? t('jehuis.nietBewaard'));
      tekenaar.ververs();
      return;
    }
    tekenaar.st.fout = null;
    info = { ...info, indeling: body };
    // Een etage erbij, weg of verschoven: het huis opzij verandert, dus de pagina opnieuw, op de goede etage.
    if (structuur) {
      if (typeof structuur === 'string') location.hash = `#${encodeURIComponent(structuur)}`;
      location.reload();
      return;
    }
    await vernieuw();
    if (naNoem?.vak != null) tekenaar.noem(naNoem.vak, naNoem.leeg ? {} : { kamer: naNoem.kamer, ...(naNoem.open ? { open: true } : {}) });
    naNoem = null;
  },
};
/**
 * Een kamer verbergen, weghalen of verplaatsen (besluit 362): de dienst doet het
 * op de indeling van nu. Eerst bewaren wat je tekende, daarna opnieuw laden: een
 * kamer die weg is, staat anders nog in de tekening van deze pagina. Net zo voor een ander erf.
 */
async function kamerActie(verzoek, waar = 'api/indeling') {
  const tk = tekenaar;
  for (let i = 0; i < 40 && !tk.st.bewaard && !tk.st.fout; i++) await wacht(100);
  const res = await Promise.resolve(deur(waar, verzoek)).catch(() => null);
  if (res?.ok) {
    location.reload();
    return;
  }
  tk.st.fout = res?.status === 403 ? t('indeling.beheerder') : t('jehuis.nietBewaard');
  tk.st.zeker = null;
  tk.ververs();
}
/**
 * Het gekozen vak is een gebied uit Home Assistant dat nog geen kamer was, of een kamer die nu op een andere etage staat.
 * De dienst maakt of verhuist hem, naar de etage van het vak; daarna krijgt het vak zijn naam, zonder opnieuw te laden.
 */
async function vakKamer(verzoek) {
  const tk = tekenaar;
  const etage = tk.st.etage;
  const vak = tk.st.kies?.soort === 'ruimte' ? tk.st.kies.id : null;
  if (vak == null) return;
  for (let i = 0; i < 40 && !tk.st.bewaard && !tk.st.fout; i++) await wacht(100);
  const hier = tk.huis.kamers.find((k) => k.id === verzoek.kamer)?.etage === etage;
  const res = hier ? null : await Promise.resolve(deur('api/indeling', { ...verzoek, etage })).catch(() => null);
  const na = await res?.json().catch(() => null);
  if (!hier && !res?.ok) {
    tk.st.fout = res?.status === 403 ? t('indeling.beheerder') : t('jehuis.nietBewaard');
    tk.ververs();
    return;
  }
  const kamer = verzoek.kamer ?? na?.kamers?.find((k) => k.haGebied === verzoek.gebied)?.id;
  if (!hier) await vernieuw();
  if (!kamer || !tk.kamers[kamer] || tk.st.etage !== etage || !tk.vloer().ruimtes[vak]) return;
  if (!hier) tk.losVanKamer(kamer);
  tk.noem(vak, { kamer });
}
/** Een los gebouw op het erf is een ruimte uit Home Assistant (`gebouw|kamer:id` of `gebouw|gebied:id`): van een gebied maakt de dienst eerst een ruimte. */
async function erfKamer(w) {
  const tk = tekenaar;
  const [blok, sleutel] = w.split('|');
  const x = htBlad.erfNamen(tk).find((q) => q.sleutel === sleutel);
  if (!x || tk.st.gebouwBezig) return;
  tk.st.gebouwBezig = true;
  tk.ververs();
  const [wat, id] = [sleutel.slice(0, sleutel.indexOf(':')), sleutel.slice(sleutel.indexOf(':') + 1)];
  let kamer = id;
  if (wat === 'gebied') {
    for (let i = 0; i < 40 && !tk.st.bewaard && !tk.st.fout; i++) await wacht(100);
    const res = await Promise.resolve(deur('api/indeling', { actie: 'toevoegen', gebied: id, etage: BUITEN_ETAGE })).catch(() => null);
    const na = res?.ok ? await res.json().catch(() => null) : null;
    kamer = na?.kamers?.find((k) => k.haGebied === id)?.id;
  }
  if (kamer) await gebouw({ anders: [blok], wordt: x.wordt, bij: 'buiten', kamer });
  else tk.st.gebouwFout = t('w.datLukteNiet');
  tk.st.gebouwBezig = false;
  tk.ververs();
}
/** Na een nieuwe plek buiten: welk vak en welke ruimte (actie vak-buiten). */
let naNoem = null;

/*
 * Een vraag boven de tekening van buiten (schets
 * Wand-Huis-Buiten): de kaart vond gebouwen en koppelde ze aan je ruimtes
 * (Klopt dit?), of een gebouw staat twee keer: als deel van de tuin en als
 * eigen ruimte (samenvoegen). Zo laten onthoudt de browser.
 */
const VRAAG_WEG = 'sc-jehuis-vraag-weg';
const vraagWeg = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(VRAAG_WEG) ?? '[]'));
  } catch {
    return new Set();
  }
};
let koppelGezien = false;
/* Het huis draaien (besluit 362): de kant die de bewoner zelf koos in het blad met zijn voorbeeld, en welke keuze er nu aan staat. */
/** @type {{ kant: string, voorbeeld: any } | null} */
let draaiKant = null;
let draaiKamers = 'blijven';
/** De begane grond na het draaien, met de straat onderaan: het huis, wat eraan zit, en de kamers. */
function draaiPlaatje(v) {
  const bij = v.blokken.filter((b) => b.soort === 'hoofdhuis' || b.soort === 'uitbouw' || b.soort === 'garage');
  const [u0, v0] = [Math.min(...bij.map((b) => b.u)), Math.min(...bij.map((b) => b.v))];
  const [u1, v1] = [Math.max(...bij.map((b) => b.u + b.b)), Math.max(...bij.map((b) => b.v + b.d))];
  const r = (n) => Math.round(n * 100) / 100;
  // v loopt van de straat naar achter, en de straat staat onder.
  const vak = (x, y, b, d, stijl) => `<rect x="${r(x - u0)}" y="${r(v1 - y - d)}" width="${r(b)}" height="${r(d)}" ${stijl}/>`;
  const tekst = ([x, y, b, d], naam) => {
    // Zo groot als past: plat, of rechtop in een smal vak. Anders geen naam.
    const past = (lang, smal) => Math.min(0.9, (lang * 1.5) / naam.length, smal * 0.8);
    const rechtop = past(b, d) < 0.55 && past(d, b) > past(b, d);
    const groot = rechtop ? past(d, b) : past(b, d);
    const [cx, cy] = [r(x - u0 + b / 2), r(v1 - y - d / 2)];
    return groot < 0.45 ? '' : `<text x="${cx}" y="${cy}" dy="0.35em" font-size="${r(groot)}" text-anchor="middle"${rechtop ? ` transform="rotate(-90 ${cx} ${cy})"` : ''}>${esc(naam)}</text>`;
  };
  const midden = (lijst) => [...lijst].sort((a, b) => b[2] * b[3] - a[2] * a[3])[0];
  const kamers = v.ruimtes.map((k) => k.vakken.map(([x, y, b, d]) => vak(x, y, b, d, `class="${k.naam ? 'kamer' : 'leeg'}"`)).join('')).join('');
  const namen = v.ruimtes.filter((k) => k.naam && k.vakken.length).map((k) => tekst(midden(k.vakken), k.naam)).join('');
  const garage = t('ht.bron.blok.garage');
  const muren = bij.map((b) => vak(b.u, b.v, b.b, b.d, `class="${b.soort === 'hoofdhuis' ? 'huis' : 'bij'}"`)).join('');
  const garages = bij.filter((b) => b.soort === 'garage').map((b) => tekst([b.u, b.v, b.b, b.d], garage.charAt(0).toUpperCase() + garage.slice(1))).join('');
  return `<svg viewBox="-0.3 -0.3 ${r(u1 - u0 + 0.6)} ${r(v1 - v0 + 2)}" aria-hidden="true">${kamers}${muren}${namen}${garages}<rect class="straat" x="0" y="${r(v1 - v0 + 0.5)}" width="${r(u1 - u0)}" height="0.9" rx="0.25"/></svg>`;
}
/** De vraag of het huis moet draaien, met beide keuzes voor de kamers als voorbeeld. */
function draaiVraag(tk, { kant, voorbeeld }) {
  const { blijven, mee } = voorbeeld;
  // Nog geen kamer met een naam: de vakken draaien mee, zonder vraag over de kamers.
  const metKamers = Object.values(tk.st.vloeren).some((v) => Object.values(v.ruimtes ?? {}).some((r) => r.kamer || r.naam));
  if (!metKamers) {
    draaiKamers = 'mee';
    const zinLeeg = draaiKant ? 'jehuis.draai.zinLeegZelf' : 'jehuis.draai.zinLeeg';
    return `<span class="jh-vraag-ik">${iconen.svg('oprit')}</span><div class="jh-vraag-tekst"><b>${esc(t(draaiKant ? 'jehuis.draai.kopZelf' : 'jehuis.draai.kop'))}</b><span>${esc(t(zinLeeg, { kant: t(`jehuis.straat.kant.${kant}`) }))}</span></div>${tk.st.gebouwFout ? `<p class="jh-draai-fout" role="alert">${esc(tk.st.gebouwFout)}</p>` : ''}<div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="draai-niet">${esc(t(draaiKant ? 'daken.kk.annuleren' : 'jehuis.straat.laat'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="draai-ja">${esc(t('jehuis.draai.ja'))}</button></div>`;
  }
  const zin = draaiKant ? 'jehuis.draai.zinZelf' : 'jehuis.draai.zin';
  const keuze = (id, v) => `<button type="button" class="jh-draai-keus" data-vraag-doe="draai-${id}" aria-pressed="${draaiKamers === id}">${draaiPlaatje(v)}<b>${esc(t(`jehuis.draai.${id}`))}</b><small>${esc(t(`jehuis.draai.${id}Zin`))}</small></button>`;
  return `<span class="jh-vraag-ik">${iconen.svg('oprit')}</span><div class="jh-vraag-tekst"><b>${esc(t(draaiKant ? 'jehuis.draai.kopZelf' : 'jehuis.draai.kop'))}</b><span>${esc(t(zin, { kant: t(`jehuis.straat.kant.${kant}`) }))}</span></div><div class="jh-draai">${keuze('blijven', blijven)}${keuze('mee', mee)}</div>${tk.st.gebouwFout ? `<p class="jh-draai-fout" role="alert">${esc(tk.st.gebouwFout)}</p>` : ''}<div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="draai-niet">${esc(t(draaiKant ? 'daken.kk.annuleren' : 'jehuis.straat.laat'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="draai-ja">${esc(t('jehuis.draai.ja'))}</button></div>`;
}
/** De kant waar het huis naartoe kan draaien: die de bewoner koos, of waar de straat ligt als het huis gedraaid staat. */
const draaiNaar = (tk) => {
  const d = tk.huis.draai;
  return info ? (draaiKant ?? (d?.vraag && d.voorbeeld ? { kant: d.vraag, voorbeeld: d.voorbeeld } : null)) : null;
};
/** De ruimte buiten die ook als deel van een andere ruimte buiten staat (het tuinhuis in de tuin). */
function dubbel(d) {
  const buiten = d.kamers.filter((k) => k.etage === BUITEN_ETAGE);
  for (const k of buiten) {
    for (const p of buiten) {
      if (p.id === k.id) continue;
      const z = (p.delen ?? []).find((x) => x.id === k.id || x.naam.toLowerCase() === k.naam.toLowerCase());
      if (z) return { kamer: k, van: p, zone: z };
    }
  }
  return null;
}
/**
 * Het overstek (besluit 400): de eerste kant waar de getekende buitenmuur van de begane grond minstens 15 cm binnen
 * de rand van de kaart ligt, buiten wat de bewoner al zei. Niet waar een afdak of uitbouw zit. Null als er niets te vragen is.
 */
function overstekVraag(tk) {
  const o = tk.overstek?.();
  const h = tk.hoofdBlok?.();
  if (!o || !h) return null;
  for (const kant of ['voor', 'achter', 'links', 'rechts']) {
    const m = Math.round((o[kant] - (h.dakRand?.[kant] ?? 0)) * 10) / 10;
    if (m < 0.15 || m > 3 || h.afdak?.kant === kant) continue;
    if (h.overstek?.[kant] != null && Math.abs(h.overstek[kant] - m) < 0.1) continue;
    return { kant, m };
  }
  return null;
}

function vraag(tk, d) {
  const el = $('#vraag');
  if (!el) return;
  const opErf = tk.huis.etages.find((e) => e.id === tk.st.etage)?.buiten && tk.st.stand !== 'huis';
  const gekoppeld = tk.huis.erfGekoppeld ?? [];
  const twee = dubbel(d);
  const weg = vraagWeg();
  let html = '';
  const erven = tk.huis.erven;
  const ha = tk.st.stand === 'kamers' && info ? tk.huis.kamersHa?.weg?.[0] : null;
  const binnen = tk.st.stand === 'kamers' && info ? hoortBinnen(tk) : null;
  const kantNu = draaiNaar(tk);
  // Stap voor stap staat de vraag in het blad; alleen het draaien, met zijn voorbeelden, komt hier.
  const stappen = jehuisStappen.aan();
  el.classList.toggle('jh-vraag-groot', !!kantNu);
  // Stap 5 (besluit 370): wie bij Weergave het poppenhuis koos terwijl het huis getekend is, kiest één keer hier.
  const opMaat = (() => {
    try {
      return localStorage.getItem('sc-tekenaar') === 'maat';
    } catch {
      return false;
    }
  })();
  // Niet op een scherm dat al op het getekende huis stond (`?tekenaar=maat`).
  const oudPoppenhuis = !tk.huis.manierGekozen && tk.huis.manier !== 'standaard' && !opMaat && app.weergave?.()?.getekend === false && !!tk.huis.straat?.getekend;
  const opnieuw = tk.huis.opnieuw;
  if (stappen && !kantNu) html = '';
  else if (tk.huis.opKaartVraag && info && !stappen) {
    // Een tekening van vroeger, die scheef op de kaart kwam te liggen: de bewoner kiest, er gaat niets vanzelf weg.
    html = `<span class="jh-vraag-ik">${iconen.svg('kaarten')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.opKaart.kop'))}</b><span>${esc(t('jehuis.opKaart.zin'))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="opkaart-nee">${esc(t('jehuis.straat.laat'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="opkaart-ja">${esc(t('jehuis.opKaart.ja'))}</button></div>`;
  } else if (kantNu) {
    // Eerst het huis: al het andere hangt van de voorkant af.
    html = draaiVraag(tk, kantNu);
  } else if (opnieuw && (opnieuw.namen.length || opnieuw.schuren || opnieuw.kaart)) {
    // Vorm en kamers gescheiden (besluit 374): wat bij Vorm een naam kreeg, noem je opnieuw bij Etages en kamers.
    // Alleen namen van de kaart (besluit 375): dan is Vorm al opgeruimd, en hoeft dat niet opnieuw.
    const zinnen = [...(opnieuw.namen.length || opnieuw.schuren ? [t('ht.opnieuw.zin')] : []), ...(opnieuw.namen.length ? [t(opnieuw.namen.length === 1 ? 'ht.opnieuw.naam' : 'ht.opnieuw.namen', { namen: opsomming(opnieuw.namen) })] : []), ...(opnieuw.schuren ? [t('ht.opnieuw.schuur')] : []), ...(opnieuw.kaart ? [t('ht.opnieuw.kaart')] : []), t('ht.opnieuw.maten')];
    html = `<span class="jh-vraag-ik">${iconen.svg('kamers')}</span><div class="jh-vraag-tekst"><b>${esc(t('ht.opnieuw.kop'))}</b><span>${esc(zinnen.join(' '))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-hoofd" data-vraag-doe="opruimen">${esc(t('ht.opnieuw.knop'))}</button></div>`;
  } else if (oudPoppenhuis && !weg.has('manier')) {
    html = `<span class="jh-vraag-ik">${iconen.svg('thuis')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.manier.kop'))}</b><span>${esc(t('jehuis.manier.zin'))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="manier-standaard">${esc(t('jehuis.manier.standaard'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="manier-getekend">${esc(t('jehuis.manier.getekend'))}</button></div>`;
  } else if (ha) {
    // Weg in Home Assistant, maar niet leeg (besluit 362): de bewoner kiest. Zonder kamer zou de verwarming doorgaan, dus die kun je alleen houden.
    const zin = ha.verwarming ? t('jehuis.weg.verwarming') : ha.apparaten ? t('jehuis.weg.zin', { n: ha.apparaten }) : t('jehuis.weg.leeg');
    html = `<span class="jh-vraag-ik">${iconen.svg('kamers')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.weg.kop', { naam: ha.naam }))}</b><span>${esc(zin)}</span></div><div class="jh-vraag-knoppen"><button type="button" class="${ha.verwarming ? 'jh-hoofd' : 'jh-zacht'}" data-vraag-doe="ha-houden">${esc(t('jehuis.weg.houden'))}</button>${ha.verwarming ? '' : `<button type="button" class="jh-hoofd" data-vraag-doe="ha-weghalen">${esc(t('w.weghalen'))}</button>`}</div>`;
  } else if (binnen) {
    // Staat in Home Assistant bij Buiten, maar er hangt verwarming: hoort hij bij het huis? Nee maakt er een gebouw buiten van.
    html = `<span class="jh-vraag-ik">${iconen.svg('kamers')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.binnen.kop', { naam: binnen.naam }))}</b><span>${esc(t('jehuis.binnen.zin'))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="binnen-nee">${esc(t('jehuis.binnen.nee'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="binnen-ja">${esc(t('jehuis.binnen.ja'))}</button></div>`;
  } else if (opErf && info && erven?.kadaster && erven.schatting && erven.nu === 'schatting' && !erven.gekozen) {
    // Het erf volgens het kadaster (besluit 362): één keer vragen aan wie Buiten al tekende. Ook Laat zo blijft bewaard.
    const maat = (e) => ({ breed: huisVoor.komma(e.b), diep: huisVoor.komma(e.d) });
    html = `<span class="jh-vraag-ik">${iconen.svg('tuin')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.erf.kop', maat(erven.kadaster)))}</b><span>${esc(`${t('jehuis.erf.zin', maat(erven.schatting))} ${t('ht.erf.blijft')}`)}</span><small>${esc(`${t('ht.erf.bron')} · ${t('ht.erf.geenMeting')}`)}</small></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="erf-schatting">${esc(t('jehuis.straat.laat'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="erf-kadaster">${esc(t('jehuis.erf.ja'))}</button></div>`;
  } else if (opErf && tk.st.erfMis) {
    // Stap 1: het huis op het erf past niet meer bij de vorm. Er verandert niets vanzelf; de bewoner kiest. Na de eenmalige vraag over het kadaster.
    html = `<span class="jh-vraag-ik">${iconen.svg('tuin')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.erfPast.kop'))}</b><span>${esc(t('jehuis.erfPast.zin'))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="erfpast-laat">${esc(t('jehuis.straat.laat'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="erfpast-aan">${esc(t('jehuis.erfPast.aan'))}</button></div>`;
  } else if (opErf && !koppelGezien && gekoppeld.length && !(d.tekening?.[BUITEN_ETAGE] ?? []).length) {
    const namen = opsomming(gekoppeld.map((g) => g.naam.toLowerCase()));
    html = `<span class="jh-vraag-ik">${iconen.svg('garage')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.koppel.kop', { namen }))}</b><span>${esc(t('jehuis.koppel.zin'))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="koppel-anders">${esc(t('jehuis.koppel.anders'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="koppel-ja">${esc(t('w.ja'))}</button></div>`;
  } else if (tk.st.stand === 'dak' && tk.hoofdBlok()?.kapelVraag && tk.st.kapellen.length) {
    // Een dakkapel op de 3D-kaart (stap 4 punt 3): klopt hij? Ja houdt hem, nee haalt hem weg.
    const k = tk.st.kapellen[0];
    const m = tk.dakMaat();
    const kant = m?.langs ? t(k.kant === 0 ? 'ht.dakkapel.links' : 'ht.dakkapel.rechts') : t(k.kant === 0 ? 'ht.dakkapel.voor' : 'ht.dakkapel.achter');
    const etage = tk.huis.etages.find((e) => e.id === (k.etage ?? tk.dakEtage()));
    html = `<span class="jh-vraag-ik">${iconen.svg('dak')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.kapel.kop'))}</b><span>${esc(t('jehuis.kapel.zin', { kant: kant.toLowerCase(), etage: (etage?.kort ?? etage?.naam ?? '').toLowerCase(), breed: (Math.round((k.tot - k.van) * 10) / 10).toLocaleString(taal.locale ?? 'nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="kapel-nee">${esc(t('jehuis.kapel.nee'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="kapel-ja">${esc(t('w.ja'))}</button></div>`;
  } else if (tk.st.stand === 'vorm' && !opErf && !tk.st.straatOpen && tk.huis.straat && !tk.huis.straat.lijst.length && (!tk.huis.straat.bekend || (!tk.huis.straat.bevestigd && tk.huis.woning?.kaart && !tk.huis.woning.gekozen && !weg.has('straat')))) {
    // Eerst de straat: pas als de voorkant klopt, kloppen links, rechts en achter bij de buren.
    // Stap 2: de voorkant is niet bekend en de kaart vond geen straat. SunArc gokt niet: de bewoner kiest, of probeert het opnieuw.
    // Ook als SunArc wel een voorkant heeft maar geen straat vond, en er buren zijn (Lent): eerst de kant van de voordeur.
    const fout = tk.huis.straat.osmFout;
    const gok = tk.huis.straat.bekend;
    html = `<span class="jh-vraag-ik">${iconen.svg(fout ? 'kaarten' : 'oprit')}</span><div class="jh-vraag-tekst"><b>${esc(t(fout ? 'jehuis.straat.osmKop' : 'ht.straat.kop'))}</b><span>${esc(t(gok ? 'jehuis.straat.onderZin' : fout ? 'jehuis.straat.osmZin' : 'jehuis.straat.onbekendZin'))}</span></div><div class="jh-vraag-knoppen">${fout ? `<button type="button" class="jh-zacht" data-vraag-doe="straat-opnieuw">${esc(t('ht.straat.opnieuw'))}</button>` : ''}${gok ? `<button type="button" class="jh-zacht" data-vraag-doe="straat-voor">${esc(t('jehuis.straat.klopt'))}</button>` : ''}<button type="button" class="jh-hoofd" data-vraag-doe="straat-zelf">${esc(t('jehuis.straat.kies'))}</button></div>`;
  } else if (tk.st.stand === 'vorm' && !opErf && !tk.st.straatOpen && straatVraag(tk) && !weg.has('straat')) {
    // De straat van het adres onder (ronde 2 versie 2, keuze Ricardo 20 november 2026: met Klopt dit?).
    const v = straatVraag(tk);
    const knop = (doe, tekst, hoofd) => `<button type="button" class="${hoofd ? 'jh-hoofd' : 'jh-zacht'}" data-vraag-doe="${doe}">${esc(t(tekst))}</button>`;
    const knoppen = v.ja ? `${knop('straat-zelf', 'jehuis.straat.nee')}${knop(v.ja, 'w.ja', true)}` : `${knop('straat-voor', 'jehuis.straat.laat')}${knop('straat-zelf', 'jehuis.straat.nee', true)}`;
    html = `<span class="jh-vraag-ik">${iconen.svg('oprit')}</span><div class="jh-vraag-tekst"><b>${esc(v.kop)}</b><span>${esc(v.zin)}</span></div><div class="jh-vraag-knoppen">${knoppen}</div>`;
  } else if (tk.st.stand === 'vorm' && !opErf && tk.huis.woning?.kaart && (tk.huis.woning.opnieuw || (!tk.huis.woning.gekozen && !weg.has('woning')))) {
    // Wat voor huis volgens de kaart: ja houdt het, nee laat de bewoner zelf kiezen in het blad. Koos hij al iets anders, dan één keer opnieuw.
    const { kaart: k, opnieuw, soort: eerder } = tk.huis.woning;
    const namen = (lijst) => opsomming(lijst.map((x) => t(`wn.kantKlein.${x}`)));
    const kanten = namen(k.buren);
    const laag = namen(k.laag ?? []);
    const zin = k.buren.length > 1 ? 'jehuis.wn.zinMeer' : k.buren.length ? (laag ? 'jehuis.wn.zinEenLaag' : 'jehuis.wn.zinEen') : laag ? 'jehuis.wn.zinGeenLaag' : 'jehuis.wn.zinGeen';
    const vooraf = opnieuw && eerder !== k.soort ? `${t('jehuis.wn.eerder', { soort: t(`wn.soort.${eerder}`).toLowerCase() })} ` : '';
    html = `<span class="jh-vraag-ik">${iconen.svg('thuis')}</span><div class="jh-vraag-tekst"><b>${esc(t(k.met === 'hoogtes' ? 'jehuis.wn.kop3d' : 'jehuis.wn.kop', { soort: t(`wn.soort.${k.soort}`) }))}</b><span>${esc(vooraf + t(zin, { kanten, laag }))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="woning-nee">${esc(t('jehuis.wn.nee'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="woning-ja">${esc(t('w.ja'))}</button></div>`;
  } else if (tk.st.stand === 'vorm' && !opErf && overstekVraag(tk)) {
    // Het overstek (besluit 400): een buitenmuur ligt binnen de rand van de kaart. Steekt het dak daar uit, of is het huis kleiner?
    const o = overstekVraag(tk);
    const knop = (dak, tekst, hoofd) => `<button type="button" class="${hoofd ? 'jh-hoofd' : 'jh-zacht'}" data-vraag-doe="overstek-${dak}">${esc(t(tekst))}</button>`;
    html = `<span class="jh-vraag-ik">${iconen.svg('thuis')}</span><div class="jh-vraag-tekst"><b>${esc(t('ht.overstek.kop'))}</b><span>${esc(t('ht.overstek.zin', { kant: t(`wn.kantKlein.${o.kant}`), maat: huisVoor.komma(o.m) }))}</span></div><div class="jh-vraag-knoppen">${knop('korter', 'ht.overstek.nee')}${knop('blijft', 'ht.overstek.ja', true)}</div>`;
  } else if (opErf && info && twee && !weg.has(`dubbel:${twee.kamer.id}`)) {
    html = `<span class="jh-vraag-ik">${iconen.svg('tuinhuis')}</span><div class="jh-vraag-tekst"><b>${esc(t('jehuis.dubbel.kop', { naam: twee.kamer.naam }))}</b><span>${esc(t('jehuis.dubbel.zin', { ruimte: twee.van.naam }))}</span></div><div class="jh-vraag-knoppen"><button type="button" class="jh-zacht" data-vraag-doe="dubbel-nee">${esc(t('jehuis.straat.laat'))}</button><button type="button" class="jh-hoofd" data-vraag-doe="dubbel-ja">${esc(t('bewoners.samenvoegen'))}</button></div>`;
  } else if (jehuisPlattegrond.vraagHem() && !weg.has('plattegrond')) {
    // Nog geen kamer getekend: met een plattegrond eronder trek je ze over.
    html = `<span class="jh-vraag-ik">${jehuisPlattegrond.IK.plan}</span><div class="jh-vraag-tekst"><b>${esc(t('pg.vraag.kop'))}</b><span>${esc(t('pg.vraag.zin'))}</span></div><div class="jh-vraag-knoppen"><button type="button" data-vraag-doe="plattegrond-weg">${esc(t('daken.kk.nee'))}</button><button type="button" class="jh-hoofd" data-pg="kiezen">${esc(t('pg.vraag.kies'))}</button></div>`;
  }
  el.hidden = !html;
  if (el.innerHTML !== html) el.innerHTML = html;
  jehuisStappen.teken();
  // Op het erf ligt het beeld onder de kaart: anders lag hij over de schuren achterin, juist waar de vraag over gaat.
  const r = html && opErf ? el.getBoundingClientRect() : null;
  tk.zetBoven?.(r && getComputedStyle(el).position === 'absolute' ? Math.max(0, r.bottom - $('#tekening').getBoundingClientRect().top + 6) : 0);
}
/**
 * De vraag over de straat (ronde 2 versie 2): alleen als de bewoner hem nog
 * niet bevestigde. Ligt de straat van het adres al onder, dan Klopt dit?; ligt
 * hij aan een andere kant, dan Zet hem onder (zolang er nog niets getekend is).
 */
function straatVraag(tk) {
  const s = tk.huis.straat;
  if (!s || s.bevestigd || !s.lijst.length) return null;
  const adres = s.lijst.find((x) => x.adres);
  const twee = s.lijst.length > 1;
  const kant = (x) => t(`jehuis.straat.kant.${x.kant}`);
  if (adres && adres.kant === 'voor') return { kop: t(twee ? 'jehuis.straat.twee' : 'ht.straat.adres'), zin: t('jehuis.straat.adresVoor'), ja: 'straat-voor' };
  // Is er al getekend, dan kan een huis van de kaart met de tekening draaien (besluit 362); een ander huis niet.
  const vast = s.getekend && !s.draaibaar?.includes(adres?.kant);
  if (adres) return { kop: t('jehuis.straat.adresKant', { kant: kant(adres) }), zin: t(vast ? 'jehuis.straat.getekend' : 'jehuis.straat.onder'), ja: vast ? null : `straat-${adres.kant}` };
  if (!twee) return null;
  return { kop: t('jehuis.straat.twee'), zin: t('jehuis.straat.welke'), ja: s.lijst.some((x) => x.kant === 'voor') ? 'straat-voor' : null };
}

/** Iets aan het huis veranderen via de dienst, en dan opnieuw laden. Wacht eerst tot de tekening bewaard is. */
async function stuurHuis(body) {
  for (let i = 0; i < 40 && !tekenaar.st.bewaard && !tekenaar.st.fout; i++) await wacht(100);
  let res;
  try {
    res = await deur('api/huistekening', body);
  } catch {
    res = null;
  }
  if (res?.ok) {
    location.reload();
    return;
  }
  tekenaar.st.gebouwFout = t('w.datLukteNiet');
  tekenaar.ververs();
}

/** De straat aan een kant zetten. Is er al getekend, dan eerst kiezen wat er met de kamers gebeurt (besluit 362). */
async function straat(kant) {
  const huis = tekenaar.huis;
  if (kant === 'voor' || !huis.straat?.getekend || !huis.draai?.kanten.includes(kant)) return stuurHuis({ straat: { kant } });
  // Wat net getekend is, hoort ook in het voorbeeld.
  for (let i = 0; i < 40 && !tekenaar.st.bewaard && !tekenaar.st.fout; i++) await wacht(100);
  const voorbeeld = await haal(`api/huistekening?draai=${kant}`).catch(() => null);
  if (voorbeeld) {
    draaiKant = { kant, voorbeeld };
    tekenaar.st.straatOpen = false;
    tekenaar.st.gebouwFout = '';
  } else tekenaar.st.gebouwFout = t('w.datLukteNiet');
  tekenaar.ververs();
}

/**
 * Een kamer die in Home Assistant bij Buiten staat, aan zijn naam geen tuin of oprit is, nog nergens getekend is en
 * verwarmd wordt: die hoort meestal bij het huis, zoals een salon met een eigen buitendeur.
 */
function hoortBinnen(tk) {
  const getekend = new Set(Object.values(tk.st.vloeren).flatMap((v) => Object.values(v.ruimtes).map((r) => r.kamer?.split('~')[0])));
  const warm = new Set(tk.st.apparaten.filter((a) => ['thermostaat', 'radiator', 'airco'].includes(a.soort)).map((a) => a.kamer ?? a.ha));
  return tk.huis.kamers.find((k) => k.overal && !k.deelVan && warm.has(k.id) && !getekend.has(k.id)) ?? null;
}

async function vraagDoe(tk, d, wat) {
  if (wat === 'overstek-blijft' || wat === 'overstek-korter') {
    const o = overstekVraag(tk);
    if (!o) return vraag(tk, d);
    document.querySelectorAll('#vraag button').forEach((k) => k.setAttribute('disabled', ''));
    return gebouw({ rand: { kant: o.kant, m: o.m, dak: wat.slice(9) } });
  }
  if (wat === 'plattegrond-weg') {
    const weg = vraagWeg().add('plattegrond');
    try {
      localStorage.setItem(VRAAG_WEG, JSON.stringify([...weg]));
    } catch {
      // Dan komt de vraag de volgende keer terug.
    }
    return vraag(tk, d);
  }
  if (wat === 'manier-standaard' || wat === 'manier-getekend') {
    vraagWeg().add('manier');
    await kiesManier(wat === 'manier-standaard' ? 'standaard' : tk.st.bron === 'zelf' ? 'zelf' : 'kaart');
    return vraag(tk, d);
  }
  if (wat === 'draai-blijven' || wat === 'draai-mee') {
    draaiKamers = wat.slice(6);
    vraag(tk, d);
    // Het gekozen voorbeeld houdt de aandacht, ook met het toetsenbord.
    /** @type {HTMLElement | null} */ (document.querySelector(`[data-vraag-doe="${wat}"]`))?.focus();
    return;
  }
  if (wat === 'draai-niet') {
    // Zelf gekozen: gewoon terug. Anders ligt de voorkant zo vast, en komt de vraag niet terug.
    if (!draaiKant) return stuurHuis({ straat: { kant: 'voor' } });
    draaiKant = null;
    return vraag(tk, d);
  }
  if (wat === 'draai-ja') {
    const kant = draaiNaar(tk)?.kant;
    const knoppen = document.querySelectorAll('#vraag button');
    knoppen.forEach((k) => k.setAttribute('disabled', ''));
    await stuurHuis({ draai: { kant, kamers: draaiKamers } });
    // Lukte het, dan laadt de pagina opnieuw; anders kan de bewoner het nog eens proberen.
    knoppen.forEach((k) => k.removeAttribute('disabled'));
    return;
  }
  if (wat === 'opkaart-ja' || wat === 'opkaart-nee') return stuurHuis({ opKaart: wat.slice(8) });
  if (wat === 'erf-kadaster' || wat === 'erf-schatting') return indeling.doe('erf', wat.slice(4));
  if (wat === 'erfpast-aan') return tk.pasErfAan();
  if (wat === 'opruimen') {
    // Daarna Etages en kamers op de begane grond: daar staan de lege delen.
    history.replaceState(null, '', `#${tk.huis.beneden ?? 'bg'}/kamers`);
    document.querySelectorAll('#vraag button').forEach((k) => k.setAttribute('disabled', ''));
    try {
      sessionStorage.setItem(NA_LADEN_DEEL, '@leeg');
    } catch {
      // Dan tik je het lege deel zelf aan.
    }
    return stuurHuis({ opruimen: true });
  }
  if (wat === 'straat-opnieuw') return haalKaarten({ alleen: 'osm' });
  if (wat === 'erfpast-laat') return tk.laatErf();
  if (wat === 'ha-houden' || wat === 'ha-weghalen') {
    const k = tk.huis.kamersHa?.weg?.[0];
    return k ? indeling.doe(wat === 'ha-houden' ? 'kamer-houden' : 'kamer-weghalen', k.id) : undefined;
  }
  if (wat === 'binnen-ja' || wat === 'binnen-nee') {
    const k = hoortBinnen(tk);
    if (!k) return;
    if (wat === 'binnen-ja') return indeling.doe('kamer-etage', { kamer: k.id, w: tk.huis.beneden ?? 'bg' });
    await indeling.doe('buiten-soort', { kamer: k.id, w: 'tuinhuis' });
    return vraag(tk, d);
  }
  if (wat === 'straat-zelf') {
    // Zelf kiezen: het blad Waar is de straat open.
    tk.st.straatOpen = true;
    tk.ververs();
    return vraag(tk, d);
  }
  if (wat.startsWith('straat-')) return straat(wat.slice(7));
  if (wat === 'kapel-ja' || wat === 'kapel-nee') {
    // De dakkapel van de 3D-kaart: ja houdt hem (de vraag gaat weg), nee haalt hem weg; de pagina laadt opnieuw.
    return gebouw({ dak: 'hoofd', kaartKapel: wat === 'kapel-ja' ? 'ja' : 'nee' });
  }
  if (wat === 'woning-ja') {
    await indeling.doe('woning-ja');
    return vraag(tk, d);
  }
  if (wat === 'woning-nee') {
    // Vroeg Je huis het opnieuw, dan blijft de keuze van de bewoner en komt de vraag niet terug, op geen enkel scherm.
    if (tk.huis.woning?.opnieuw) {
      await indeling.doe('woning-gezien');
      tk.st.wnOpen = true;
      tk.ververs();
      return vraag(tk, d);
    }
    const weg = vraagWeg();
    weg.add('woning');
    // Zelf kiezen: het blad Wat voor huis open.
    tk.st.wnOpen = true;
    tk.ververs();
    try {
      localStorage.setItem(VRAAG_WEG, JSON.stringify([...weg]));
    } catch {
      // Dan komt de vraag de volgende keer terug.
    }
    return vraag(tk, d);
  }
  if (wat === 'koppel-ja') {
    koppelGezien = true;
    tk.bewaarNu();
  } else if (wat === 'koppel-anders') {
    koppelGezien = true;
    // Het eerste gebouw open: wat is dit?
    const g = tk.huis.erfGekoppeld?.[0];
    const v = tk.vloer();
    const id = g ? Number(Object.entries(v.ruimtes).find(([, r]) => r.kamer === g.kamer)?.[0]) : NaN;
    if (Number.isFinite(id)) tk.kies({ soort: 'ruimte', id });
  } else if (wat === 'dubbel-nee') {
    const twee = dubbel(d);
    const weg = vraagWeg();
    if (twee) weg.add(`dubbel:${twee.kamer.id}`);
    try {
      localStorage.setItem(VRAAG_WEG, JSON.stringify([...weg]));
    } catch {
      // Dan komt de vraag de volgende keer terug.
    }
  } else if (wat === 'dubbel-ja') {
    const twee = dubbel(d);
    if (twee) await indeling.doe('samenvoegen', { kamer: twee.kamer.id, van: twee.van.id, zone: twee.zone.id });
    return location.reload();
  }
  vraag(tk, d);
}

/**
 * Stap 5 (besluit 370): hoe je begint. De keuze wordt bewaard; een andere bron kies je daarna zoals altijd (met eerst
 * wat er bewaard blijft). Het Standaardhuis laat de tekening staan; Thuis toont dan het standaardhuis.
 */
async function kiesManier(m) {
  const tk = tekenaar;
  if (!tk || (m === tk.huis.manier && tk.huis.manierGekozen)) return;
  const res = await deur('api/huistekening', { manier: m });
  if (!res?.ok) return;
  tk.huis.manier = m;
  tk.huis.manierGekozen = true;
  // Opnieuw tekenen roept ook de vraag balk opnieuw aan (tk.op in start).
  tk.ververs();
}

/**
 * Besluit 373: hoe je begint, als er nog niets is (de eerste keer, of na Definitief verwijderen). Van de kaart zoekt
 * meteen en gebruikt wat hij vindt; Standaardhuis en Zelf tekenen beginnen bij Vorm.
 */
function openBegin(tk) {
  jehuisManier.begin({
    tel: !!document.documentElement.classList.contains('tel-stand'),
    kies: async (m) => {
      // Van de kaart: eerst de melding (wat er gebeurt, je privacy); Niet nu laat de keuze staan.
      if (m === 'kaart' && !(await kaartMelding())) throw Object.assign(new Error(''), { stil: true });
      const res = await deur('api/huistekening', { manier: m });
      if (!res?.ok) throw new Error(t('jh.v.mislukt'));
      tk.huis.manier = m;
      tk.huis.manierGekozen = true;
      tk.huis.nogNiets = false;
      if (tk.st.stand !== 'vorm') tk.zetStand('vorm');
      if (m === 'kaart') return void haalKaarten({ gebruik: true });
      if (m === 'zelf' && tk.st.bron !== 'zelf') tk.kiesBron('zelf', { leeg: true });
      else tk.ververs();
      stapVoorStap(tk, m === 'zelf' ? 'buiten' : 'kamers', true);
    },
  });
}

/** Je huis stap voor stap (src/jehuis-stappen.js): een nieuw huis, vanaf deze stap. `begin`: net gekozen, dus meteen door. */
function stapVoorStap(tk, stap, begin = false) {
  if (!info) return;
  // Een zin tegelijk naar de dienst, en pas als de tekening bewaard is.
  let rij = Promise.resolve();
  jehuisStappen.start({
    tk,
    komma: huisVoor.komma,
    doe: (actie, w) => indeling.doe(actie, w),
    gebouw,
    straatKlopt: () => deur('api/huistekening', { straat: { kant: 'voor' } }).then((res) => res?.ok && Object.assign(tk.huis.straat, { bevestigd: true })).catch(() => null),
    bewaar: (naar) => (rij = rij.then(async () => {
      for (let i = 0; i < 40 && !tk.st.bewaard && !tk.st.fout; i++) await wacht(100);
      await deur('api/huistekening', { stap: naar });
    }).catch(() => undefined)),
    naWeg: () => {
      bij();
      vraag(tk, laatste);
    },
  }, stap, begin);
  if (begin) void jehuisStappen.bewaarNu();
}
/** Staat er nog geen enkele kamer in de tekening, en vond geen kaart het huis al? Dan begint de kaart zo meteen vanaf het begin. */
const nogLeeg = (tk) => tk.huis.manier === 'kaart' && !['bag3d', 'osm'].some((k) => dienst.kaarten?.[k] === 'huis') && !Object.values(tk.st.vloeren).some((v) => Object.values(v.ruimtes ?? {}).some((r) => (r.kamer && !tk.vast?.includes(r.kamer)) || r.naam));

/** De knop bovenaan (besluit 373): het menu met Zoek opnieuw op de kaart en Definitief verwijderen; of Hoe wil je beginnen. */
function openMenu(tk, knop) {
  if (tk.huis.nogNiets) return openBegin(tk);
  jehuisManier.menu(knop, {
    manier: tk.huis.manier,
    zoek: () => {
      if (tk.st.stand !== 'vorm') tk.zetStand('vorm');
      void haalKaarten({ vormOpnieuw: true });
    },
    verwijder: async () => {
      // Eerst wat nog bewaard moest worden; daarna is alles weg en laadt de pagina opnieuw.
      for (let i = 0; i < 40 && !tk.st.bewaard && !tk.st.fout; i++) await wacht(100);
      const res = await deur('api/huistekening', { verwijder: true });
      if (!res?.ok) throw new Error((await res?.json().catch(() => null))?.fout || t('jh.v.mislukt'));
      location.hash = `${tk.huis.beneden ?? 'bg'}/vorm`;
      location.reload();
    },
  });
}

/** Na bewaren: de namen, de soorten en de apparaten opnieuw van de dienst, in de tekenaar die er staat. */
async function vernieuw() {
  const [d] = await Promise.all([haal('api/huistekening'), laadIndeling()]);
  const nieuw = huisVoorMotor(d);
  const tk = tekenaar;
  if (nieuw.etages.map((e) => e.id).join() !== tk.huis.etages.map((e) => e.id).join()) return location.reload();
  for (const e of tk.huis.etages) Object.assign(e, nieuw.etages.find((x) => x.id === e.id));
  tk.huis.kamers.splice(0, tk.huis.kamers.length, ...nieuw.kamers);
  for (const k of nieuw.kamers) {
    const was = tk.kamers[k.id] ?? {};
    // Wat er niet meer bij hoort: een plek die geen overkapping meer is, of een kamer die niet nieuw meer is (besluit 362).
    delete was.kap;
    delete was.nieuw;
    tk.kamers[k.id] = Object.assign(was, k);
  }
  tk.huis.verborgen = nieuw.verborgen;
  tk.huis.verborgenLijst = nieuw.verborgenLijst;
  tk.huis.kamersHa = nieuw.kamersHa;
  tk.huis.onderDak = nieuw.onderDak;
  // Een andere hoogte van de vliering: de nok verandert mee.
  for (const [id, b] of Object.entries(nieuw.bronnen ?? {})) if (tk.huis.bronnen?.[id]) Object.assign(tk.huis.bronnen[id], b);
  for (const a of tk.st.apparaten) {
    const b = nieuw.apparaten.find((x) => x.id === a.id);
    if (!b?.vliering) delete a.vliering;
    else {
      Object.assign(a, { kamer: b.kamer, vliering: true });
      delete a.plek;
      delete a.raam;
    }
  }
  tk.huis.woning = nieuw.woning;
  // Wat verborgen is, gaat uit de tekening; wat terug is, komt erbij (in de strook als het geen kamer heeft).
  const ids = new Set(nieuw.apparaten.map((a) => a.id));
  tk.st.apparaten = [...tk.st.apparaten.filter((a) => ids.has(a.id)), ...nieuw.apparaten.filter((a) => !tk.st.apparaten.some((b) => b.id === a.id))];
  etageBalk();
  tk.teken();
  tk.ververs();
}

/** Een apparaat openen; de verborgen apparaten staan in een eigen blad (zonder indeling: bij Apparaten). */
function naar(wat, a) {
  if (wat === 'verborgen') {
    if (tekenaar?.indeling) tekenaar.toonBlad('verborgen');
    else location.href = 'apparaten.html';
    return;
  }
  location.href = `kamer.html#${encodeURIComponent(a.kamer)}/${encodeURIComponent(a.id)}`;
}

const wacht = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Stap 2: zolang de voorkant onbekend is, op elke kant van de tekening Straat hier?; een tik kiest die kant. */
function straatHier(aan) {
  const tafel = $('#tafel');
  if (!tafel) return;
  const er = tafel.querySelectorAll('.jh-straat-hier');
  if (!aan) {
    er.forEach((el) => el.remove());
    return;
  }
  if (er.length) return;
  for (const kant of ['achter', 'rechts', 'voor', 'links']) tafel.insertAdjacentHTML('beforeend', `<button type="button" class="jh-straat-hier jh-sh-${kant}" data-straat-hier="${kant}" aria-label="${esc(t(`ht.straat.kompas.${kant}`))}">${esc(t('ht.straat.hier'))}</button>`);
}
/** De bron van vóór een wissel die de pagina opnieuw liet laden (stap 1): Stap terug kiest die weer. */
const TERUG_BRON = 'sc-jehuis-terug-bron';
/** De stappen van vóór het laden, als het huis zelf door je tekening veranderde. */
const STAPPEN = 'sc-jehuis-stappen';
const terugBron = () => {
  try {
    const b = sessionStorage.getItem(TERUG_BRON);
    return b && tekenaar?.huis.bronnen?.[b] && b !== tekenaar.st.bron ? b : null;
  } catch {
    return null;
  }
};
/** Naar de dienst; bij even te veel achter elkaar nog een paar keer, daarna zegt het label het. */
async function opslaan(x) {
  for (let poging = 0; ; poging++) {
    // De bron alleen als je een andere koos (ook met stap terug): die geldt dan ook bij Daken en panelen.
    const bron = x.bron && x.bron !== dienst.bron ? { bron: x.bron, ...(x.kopie ? { kopie: true } : {}), ...(x.leeg ? { leeg: true } : {}) } : {};
    const res = await deur('api/huistekening', { tekening: x.tekening, ...(x.begin ? { begin: true } : {}), zones: x.zones, plekken: x.plekken, apparaten: x.apparaten, ...(x.lampen ? { lampen: x.lampen } : {}), vliering: x.vliering, apart: x.apart, nul: dienst.nul, ...(x.openingen ? { openingen: x.openingen, ramen: x.ramen } : {}), ...(x.erfGrens ? { erfGrens: x.erfGrens } : {}), ...bron });
    if (res?.ok) {
      const vorigeBron = dienst.bron;
      if (bron.bron) dienst.bron = bron.bron;
      // Stap 1: terug naar een bron die bewaard was. De dienst zette die tekening terug; de pagina laadt hem.
      // Stap terug onthoudt de bron waar je vandaan kwam, ook na het opnieuw laden.
      // Een kopie van de kaartvorm: de bronnen en het ruitjespapier opnieuw van de dienst.
      const herladen = (await res.clone().json().catch(() => null))?.herladen;
      // Besluit 374: een ruimte heet nu Garage (of niet meer), en het deel waar hij in ligt veranderde mee. Stap terug blijft.
      if (herladen && !bron.bron) {
        try {
          sessionStorage.setItem(STAPPEN, JSON.stringify(tekenaar.stappen()));
        } catch {
          // Te groot, of geen sessionStorage: dan begint Stap terug opnieuw.
        }
        return location.reload();
      }
      if (bron.bron && (bron.kopie || herladen)) {
        try {
          sessionStorage.setItem(TERUG_BRON, vorigeBron ?? '');
        } catch {
          // Dan kan Stap terug na het laden niet; terugkiezen in het blad kan altijd.
        }
        location.reload();
      }
      return;
    }
    if (res?.status === 429 && poging < 3) {
      await wacht(5000);
      continue;
    }
    const fout = await res?.json().catch(() => null);
    throw new Error(fout?.fout ?? String(res?.status ?? ''));
  }
}

/**
 * De kaarten vragen (stap 4): eerst de melding van Daken en panelen
 * (experimenteel, je privacy, altijd terug), dan dezelfde zoekactie. Daarna
 * opnieuw laden: de bronnen en het ruitjespapier komen dan van de dienst.
 */
function vraagKaarten(opties = {}) {
  // Opnieuw proberen na een fout (stap 2): de melding is al gezien, dus meteen die ene kaart.
  if (opties.alleen) return haalKaarten(opties);
  return kaartMelding().then((ja) => (ja ? haalKaarten(opties) : undefined));
}

/** De melding zelf; geeft true bij Gebruik de kaart, false bij Niet nu of Escape. */
function kaartMelding() {
  return new Promise((klaar) => {
    const scherm = document.createElement('div');
    scherm.className = 'kk-scherm';
    scherm.innerHTML = dakvlakken.kaartVenster();
    const dicht = (ja) => {
      scherm.remove();
      removeEventListener('keydown', toets);
      klaar(ja);
    };
    const toets = (e) => e.key === 'Escape' && dicht(false);
    scherm.addEventListener('click', (e) => {
      const el = e.target.closest('[data-kk-dicht], [data-kk-kaart]');
      if (el) dicht(el.hasAttribute('data-kk-kaart'));
    });
    document.body.append(scherm);
    addEventListener('keydown', toets);
    scherm.querySelector('[data-kk-kaart]')?.focus();
  });
}

/**
 * Tijdens het zoeken (ronde 2, wens Ricardo 20 november 2026): de keuzes erboven
 * grijs, een pil met een draaiend icoon boven de tekening, en de etages even
 * niet. Eerst de 3D-kaart (in Nederland), dan de plattegrond: elk krijgt zijn vinkje.
 */
function zoekBeeld(aan) {
  document.querySelectorAll('#stapel, [data-etages], [data-stand]').forEach((el) => el.classList.toggle('kv-stil', aan));
  $('#kv-pil')?.remove();
  if (aan) $('#tafel').insertAdjacentHTML('afterbegin', `<div class="kv-pil" id="kv-pil" role="status"><svg class="kv-draai" viewBox="0 0 24 24" fill="none" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="rgb(111 211 255 / 0.2)"/><path d="M12 3a9 9 0 0 1 9 9" stroke="#6fd3ff"/></svg><span>${esc(t('ht.vorm.kijkt'))}</span></div>`);
}

async function haalKaarten(gevraagd = {}) {
  // Lukte het zoeken de eerste keer niet, dan is dit alsnog het begin.
  const opties = !gevraagd.alleen && nogLeeg(tekenaar) ? { ...gevraagd, gebruik: true } : gevraagd;
  kijk.bezig = true;
  kijk.fout = null;
  // Opnieuw proberen (stap 2): alleen OpenStreetMap, waar de straat vandaan komt.
  const metBag = !opties.alleen && (tekenaar.huis.bronnen?.bag3d || dienst.kaarten?.bag3d !== 'buiten');
  const stap = (id, stand, zin) => ({ id, naam: t(`ht.bron.${id}`), stand, zin });
  kijk.stappen = [...(metBag ? [stap('bag3d', 'bezig', t('ht.zoek.bezig'))] : []), stap('osm', metBag ? 'nog' : 'bezig', t(metBag ? 'ht.zoek.nog' : 'ht.zoek.bezig')), ...(metBag ? [stap('kadaster', 'nog', t('ht.zoek.nog'))] : [])];
  zoekBeeld(true);
  tekenaar.teken();
  tekenaar.ververs();
  // Eerst wat je net tekende bewaren, dan pas de kaart: andersom kon de tekening op een ander papier vallen.
  for (let i = 0; i < 40 && !tekenaar.st.bewaard && !tekenaar.st.fout; i++) await wacht(100);
  const vraag = async (extra) => {
    try {
      return await deur('api/huistekening', { kijk: true, ...extra });
    } catch {
      return null;
    }
  };
  const vink = async (id, res) => {
    const s = kijk.stappen.find((x) => x.id === id);
    const stand = res?.ok ? ((await res.clone().json().catch(() => null))?.kaarten?.[id] ?? 'fout') : 'fout';
    const gevonden = id === 'kadaster' ? 'ht.zoek.perceel' : 'ht.zoek.huis';
    const niet = id === 'kadaster' && stand === 'niets' ? 'ht.zoek.geenPerceel' : `ht.bron.niet.${stand}`;
    if (s) Object.assign(s, { stand: 'klaar', zin: t(stand === 'huis' ? gevonden : niet) });
  };
  let res = null;
  if (metBag) {
    res = await vraag({ kaart: 'bag3d' });
    if (res?.ok) {
      await vink('bag3d', res);
      // OpenStreetMap en het kadaster samen in één vraag.
      for (const x of kijk.stappen) if (x.id !== 'bag3d') Object.assign(x, { stand: 'bezig', zin: t('ht.zoek.bezig') });
      tekenaar.ververs();
    }
  }
  if (!metBag || res?.ok) {
    res = await vraag(opties.alleen ? { kaart: opties.alleen } : opties.gebruik ? { gebruik: true } : {});
    if (res?.ok) {
      await vink('osm', res);
      await vink('kadaster', res);
      tekenaar.ververs();
    }
  }
  if (!res?.ok) {
    // De dienst zegt het in het Nederlands; de pagina zegt het in de taal van de app.
    kijk.bezig = false;
    kijk.fout = t(res?.status === 503 ? 'ht.vorm.geenPlek' : 'ht.vorm.geenAntwoord');
    zoekBeeld(false);
    tekenaar.teken();
    tekenaar.ververs();
    return;
  }
  // Bij het begin koos de dienst de gevonden kaart al (`gebruik`). Zoek opnieuw zet de vorm en het dak van de kaart terug.
  if (opties.vormOpnieuw && !opties.gebruik) await deur('api/huistekening', { opnieuw: 'vorm' }).catch(() => null);
  // Daarna één vraag tegelijk, te beginnen met de straat.
  if (opties.gebruik && info) {
    await deur('api/huistekening', { stap: 'straat' }).catch(() => null);
    jehuisStappen.onthoud();
  }
  // Even laten zien dat alles een vinkje heeft.
  await wacht(500);
  // Eerst wat nog bewaard moest worden, dan opnieuw: dezelfde etage en stand.
  for (let i = 0; i < 40 && !tekenaar.st.bewaard && !tekenaar.st.fout; i++) await wacht(100);
  location.reload();
}

/**
 * Een gebouw van de kaart erbij of weg (0.185.0), zoals bij Daken en panelen:
 * eerst wat nog bewaard moest worden, dan de dienst, dan opnieuw laden (de vorm
 * en het ruitjespapier komen van de dienst).
 */
/** De dakkapellen van het huis (stap 4 punt 3, Je huis › Dak): bewaren zonder de pagina opnieuw te laden; de tekening heeft ze al. */
let kapelBezig = Promise.resolve();
function kapel(lijst) {
  kapelBezig = kapelBezig.then(() => deur('api/huistekening', { gebouw: { dak: 'hoofd', dakkapellen: lijst } }).catch(() => null));
}

/** Na het laden één keer bewaren (besluit 374): zonder kaart rekent de dienst dan het huis uit zonder het nieuwe deel. */
const NA_LADEN_BEWAREN = 'sc-jehuis-bewaar';
/** Na het laden hetzelfde deel bij Dak weer gekozen (besluit 374): je kiest zijn dak en dan zijn hoogte, zonder opnieuw tikken. */
const NA_LADEN_DEEL = 'sc-jehuis-deel';
async function gebouw(wat) {
  for (let i = 0; i < 60 && !tekenaar.st.bewaard && !tekenaar.st.fout; i++) await wacht(100);
  const k = tekenaar.st.kies;
  if (tekenaar.st.stand === 'dak' && k?.soort === 'blok' && k.id !== 'hoofd' && !wat.nieuw && wat.erbij == null && !wat.weg) {
    try {
      sessionStorage.setItem(NA_LADEN_DEEL, k.id);
    } catch {
      // Dan tik je het deel opnieuw aan.
    }
  }
  // Het afdak of de uitbouw (punt 11 van Lent): na de diepte of de soort blijft zijn blad open.
  if (k?.soort === 'afdak' && 'afdak' in wat) {
    try {
      sessionStorage.setItem(NA_LADEN_DEEL, '@afdak');
    } catch {
      // Dan tik je hem opnieuw aan.
    }
  }
  // Een gebouw op het erf (besluit 377): na een ander dak blijft hij gekozen bij Erf.
  if (k?.soort === 'erfgebouw' && wat.dak && !wat.weg) {
    try {
      sessionStorage.setItem(NA_LADEN_DEEL, `@erf:${k.blok}`);
    } catch {
      // Dan tik je het gebouw opnieuw aan.
    }
  }
  if ((wat.nieuw === 'uitbouw' || wat.nieuw === 'serre') && dienst.bron === 'zelf') {
    try {
      sessionStorage.setItem(NA_LADEN_BEWAREN, '1');
    } catch {
      // Dan gebeurt het bij de volgende keer bewaren.
    }
  }
  let res;
  try {
    res = await deur('api/huistekening', { gebouw: wat });
  } catch {
    res = null;
  }
  if (res?.ok) {
    location.reload();
    return;
  }
  tekenaar.st.gebouwFout = t('w.datLukteNiet');
  tekenaar.ververs();
}

/** De tekening, de zin eronder en het blad staan één keer op de pagina: zet ze bij de wand of de telefoon. */
function plaats() {
  const kant = app.telStand() ? '#tel' : '#wand';
  const tafel = $(`${kant} [data-plek="tafel"]`);
  tafel.append($('#tafel'));
  // Op de wand staan de strook en de zin onder de tekening in het vak, op de telefoon eronder: eerst de zin, dan de strook.
  if (kant === '#wand') tafel.append($('#pg-balk'), $('#strook'), $('#uitleg'));
  else {
    $(`${kant} [data-plek="uitleg"]`).append($('#pg-balk'), $('#uitleg'), $('#strook'));
    // Op de telefoon staat de vraag van buiten boven de tekening, niet erover.
    tafel.before($('#vraag'));
  }
  $(`${kant} [data-plek="blad"]`).append($('#sv-blad'), $('#blad'), $('#pg-rij'), $('#sv-voet'));
  // De vier punten nemen op de wand de plek van de tekening in; op de telefoon het hele scherm.
  (kant === '#wand' ? $('#wand main') : document.body).append($('#pg-passen'));
  $(`${kant} [data-plek="stappen"]`).append($('#sv-stappen'));
}

/**
 * Het Standaardhuis van voren op de tab Huis (schets G): de etages op elkaar met hun kamers, het dak, de buren en wat
 * rond het huis staat. Geeft terug of het er staat; de tekentafel staat er dan onzichtbaar onder.
 */
function vooraanzicht() {
  const box = $('#voor');
  const aan = tekenaar.huis.manier === 'standaard' && tekenaar.st.stand === 'vorm';
  box.hidden = !aan;
  $('#tekening').style.visibility = aan ? 'hidden' : '';
  if (!aan) return false;
  const maat = $('#tafel').getBoundingClientRect();
  if (!maat.width || !maat.height) return true;
  const rond = rondVan(concept());
  const od = tekenaar.huis.onderDak?.soort;
  const html = huisVooraanzicht.svg({
    etages: tekenaar.huis.etages.filter((e) => !e.buiten).reverse().map((e) => ({
      id: e.id,
      naam: e.naam,
      kamers: tekenaar.huis.kamers.filter((k) => k.etage === e.id && !tekenaar.vast?.includes(k.id)).map((k) => k.naam),
    })),
    dak: od === 'plat' ? 'plat' : 'zadel',
    zolder: od === 'zolder',
    woning: tekenaar.huis.woning,
    rond: Object.fromEntries(['garage', 'carport', 'tuinhuis', 'tuin', 'voortuin'].map((w) => [w, huismodel.rondAan(rond, w)])),
    tel: app.telStand(),
  }, maat.width, maat.height);
  if (box.innerHTML !== html) box.innerHTML = html;
  return true;
}

function bij() {
  const st = tekenaar.st;
  // Een appartement met verdiepingen erboven heeft geen eigen dak: de tab Dak staat er dan niet.
  const eigenDak = woningDeel.eigenDak(tekenaar.huis.woning);
  // Stap 5 (schets G): bij het Standaardhuis alleen Huis, Etages en kamers en Apparaten.
  const standaard = tekenaar.huis.manier === 'standaard';
  if ((!eigenDak || standaard) && st.stand === 'dak') return tekenaar.zetStand('vorm');
  if (standaard && st.stand === 'erf') return tekenaar.zetStand('vorm');
  /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-stand="dak"]')).forEach((b) => (b.hidden = !eigenDak || standaard));
  document.querySelectorAll('[data-stand="vorm"] span').forEach((el) => (el.textContent = t(standaard ? 'jehuis.huisTab' : 'jehuis.vorm')));
  const manierKnop = jehuisManier.knop(tekenaar.huis.manier ?? 'kaart', !!tekenaar.huis.nogNiets);
  document.querySelectorAll('[data-manier-open]').forEach((b) => {
    if (b.innerHTML !== manierKnop) b.innerHTML = manierKnop;
    // De naam begint met wat er op de knop staat (WCAG 2.5.3), daarna de vraag erachter.
    const zichtbaar = b.textContent.replace(/[▾›]/g, '').trim();
    b.setAttribute('aria-label', zichtbaar ? `${zichtbaar}. ${t('ht.manier.kop')}` : t('ht.manier.kop'));
  });
  const tab = tabVan(tekenaar);
  document.querySelectorAll('[data-stand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stand === tab)));
  // Zonder Buiten als etage (een oude indeling) is er geen tab Erf.
  /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-stand="erf"]')).forEach((b) => (b.hidden = standaard || !tekenaar.huis.etages.some((e) => e.buiten)));
  etageBalk();
  document.querySelectorAll('[data-etage-kies]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.etageKies === st.etage)));
  document.querySelectorAll('[data-stap-terug]').forEach((b) => (b.disabled = !st.terug.length && !terugBron()));
  document.querySelectorAll('[data-stap-vooruit]').forEach((b) => (b.disabled = !st.vooruit.length));
  document.querySelectorAll('[data-bewaard]').forEach((el) => {
    el.textContent = st.fout ? t('jehuis.nietBewaard') : st.bewaard ? t('jehuis.bewaard') : t('jehuis.bewaren');
    el.classList.toggle('bezig', !st.bewaard && !st.fout);
    el.classList.toggle('fout', !!st.fout);
    el.title = st.fout ?? '';
  });
  const voor = vooraanzicht();
  $('#uitleg').innerHTML = `${WIJS}<span>${esc(voor ? t('jehuis.voor.uitleg') : (jehuisPlattegrond.uitleg() ?? huistekenen.uitleg(tekenaar)))}</span>`;
  // Het huis van opzij heeft geen straat eronder.
  const onbekend = st.stand === 'vorm' && tekenaar.huis.straat && !tekenaar.huis.straat.bekend && st.etage === tekenaar.huis.beneden;
  document.querySelectorAll('.hm-straat').forEach((el) => el.classList.toggle('kv-weg', voor || htBlad.metDoorsnede(tekenaar) || !!tekenaar.huis.straat && !tekenaar.huis.straat.bekend));
  // Ook bij Nee, een andere kant: dan tik je de kant van je voordeur aan in de tekening.
  const kiesKant = st.stand === 'vorm' && !!st.straatOpen && !!tekenaar.huis.straat && st.etage === tekenaar.huis.beneden;
  // Stap voor stap heeft zijn eigen knoppen op de kanten.
  straatHier((!!onbekend || kiesKant) && !jehuisStappen.aan());
  // Het adres onthoudt de etage en de stand, zodat je na vernieuwen op dezelfde plek staat.
  const adres = `#${encodeURIComponent(st.etage)}${st.stand === 'kamers' ? '' : `/${st.stand}`}`;
  if (location.hash !== adres) history.replaceState(null, '', adres);
}

/**
 * Vanuit Inrichten › Aanpassen (stap 4, zoals de schets Wand-Inrichten-Aanpassen):
 * de terugknop wordt Terug naar Inrichten, met de stap eronder, en rechtsboven
 * Klaar, terug naar Inrichten. Je huis bewaart zelf; Klaar gaat naar de volgende stap.
 */
function vanInrichten() {
  if (new URLSearchParams(location.search).get('van') !== 'inrichten') return;
  document.body.classList.add('van-inrichten');
  // Je huis is stap 1 van de zeven van Inrichten.
  const waar = `${t('inr.k.van', { i: 2, n: 8 })} · ${t('inr.k.jehuis')}`;
  document.querySelectorAll('.terugje').forEach((a) => {
    a.removeAttribute('data-t');
    a.setAttribute('href', 'inrichten.html#jehuis');
    a.classList.add('jh-terug');
    a.innerHTML = `<span>${esc(t('jehuis.terugInrichten'))}</span><small>${esc(waar)}</small>`;
  });
  document.querySelectorAll('.hm-rechts').forEach((el) => el.insertAdjacentHTML('beforeend', `<a class="knop knop-licht jh-klaar" href="inrichten.html?nagelopen=jehuis#meter">${esc(t('jehuis.klaarInrichten'))}</a>`));
}

/**
 * Op de telefoon de etages als balk, naast elkaar van beneden naar boven zoals op de kamerpagina (Ricardo), met de
 * vliering erboven (besluit 362) en buiten als laatste: een etage zoals de andere.
 */
/**
 * De tab die je ziet (stap 4, besluit 369): Erf is Kamers op de etage Buiten; Bekijken is de stand `huis`.
 */
function tabVan(tk) {
  const erf = tk.huis.etages.find((e) => e.buiten);
  return tk.st.stand === 'kamers' && erf && tk.st.etage === erf.id ? 'erf' : tk.st.stand;
}
/** Een tab kiezen: Erf gaat naar de etage Buiten, Etages en kamers er weer vanaf (naar de begane grond). */
function kiesTab(tk, tab) {
  const erf = tk.huis.etages.find((e) => e.buiten);
  const beneden = tk.huis.beneden ?? tk.huis.etages.filter((e) => !e.buiten).at(-1)?.id;
  if (tab === 'erf') {
    if (!erf) return;
    // Nog eens op Erf: het blad van wat er rond het huis is, zoals eerder een tweede tik op Buiten.
    if (tabVan(tk) === 'erf' && !tk.st.blad && info) return void tk.toonBlad('buiten');
    tk.st.blad = null;
    if (tk.st.stand !== 'kamers') tk.zetStand('kamers');
    tk.zetEtage(erf.id);
    return;
  }
  if (tab === 'kamers' && tabVan(tk) === 'erf') {
    tk.st.blad = null;
    tk.zetEtage(beneden);
  }
  if (tab !== tk.st.stand) tk.zetStand(tab);
}

/**
 * De etages op de telefoon, per tab (stap 4): bij Erf geen balk, Buiten alleen bij Apparaten, de vliering alleen bij
 * Dak (als naam, niet om naar een andere tab te gaan).
 */
function etageBalk() {
  const tab = tabVan(tekenaar);
  const balk = $('[data-etages]');
  balk.hidden = tab === 'erf';
  if (tab === 'erf') return void (balk.innerHTML = '');
  const erfEtage = tekenaar.huis.etages.find((e) => e.buiten);
  const vliering = tab === 'dak' && tekenaar.huis.onderDak?.soort === 'vliering' && woningDeel.eigenDak(tekenaar.huis.woning) ? `<span class="tk-vliering">${esc(t('ht.od.vliering'))}</span>` : '';
  const buiten = tab !== 'apparaten' ? '' : erfEtage ? `<button type="button" class="tk-buiten" data-etage-kies="${esc(erfEtage.id)}" aria-label="${esc(erfEtage.naam)}" title="${esc(erfEtage.naam)}">${iconen.svg('buiten')}</button>` : '';
  const html = `${tekenaar.huis.etages.filter((e) => !e.buiten).reverse().map((e) => `<button type="button" data-etage-kies="${esc(e.id)}">${esc(e.kort ?? e.naam)}</button>`).join('')}${vliering}${buiten}`;
  if (balk.innerHTML !== html) balk.innerHTML = html;
}

async function start() {
  plaats();
  vanInrichten();
  let d;
  try {
    [d] = await Promise.all([haal('api/huistekening'), laadIndeling()]);
  } catch {
    $('#blad').innerHTML = `<p class="jh-leeg">${esc(t('jehuis.geenHuis'))}</p>`;
    return;
  }
  dienst.bron = d.bron ?? null;
  dienst.nul = d.nul ?? null;
  dienst.kaarten = d.kaarten ?? null;
  const huis = huisVoorMotor(d);
  if (!huis.etages.length) {
    $('#blad').innerHTML = `<p class="jh-leeg">${esc(t('jehuis.geenEtages'))}</p>`;
    return;
  }
  // Het adres: de etage, en bij Apparaten ook de stand (#bg/apparaten).
  const [gevraagd, gevraagdeStand] = decodeURIComponent(location.hash.slice(1)).split('/');
  const etage = huis.etages.some((e) => e.id === gevraagd) ? gevraagd : (huis.etages.find((e) => e.id === 'bg') ?? huis.etages.at(-1)).id;
  const stand = STANDEN.includes(gevraagdeStand) ? gevraagdeStand : 'kamers';
  const tk = huistekenen.maak($('#tekening'), huis, { stand, etage, tekening: zonderLosBuiten(d, huis), nul: d.nul, opslaan, wacht: 900, naar, kijk: vraagKaarten, manier: kiesManier, gebouw, kapel, straat, openingen: true, vast: huis.vast ?? [HUIS_OP_ERF], huisTekening, ...(info ? { indeling } : {}) });
  tekenaar = tk;
  window.tekenaar = tk;
  huistekenen.paneel($('#blad'), tk);
  huistekenen.stapel($('#stapel'), tk);
  huistekenen.strook($('#strook'), tk);
  const erfEtage = huis.etages.find((e) => e.buiten);
  etageBalk();
  document.querySelectorAll('[data-ik]').forEach((el) => el.insertAdjacentHTML('afterbegin', iconen.svg(el.dataset.ik)));
  tk.op(bij);
  // Besluit 373: nog niets, dan eerst Hoe wil je beginnen.
  if (huis.nogNiets) openBegin(tk);
  try {
    const stappen = sessionStorage.getItem(STAPPEN);
    sessionStorage.removeItem(STAPPEN);
    if (stappen) tk.zetStappen(JSON.parse(stappen));
  } catch {
    // Dan begint Stap terug opnieuw.
  }
  try {
    const deel = sessionStorage.getItem(NA_LADEN_DEEL);
    sessionStorage.removeItem(NA_LADEN_DEEL);
    const delen = (tk.huis.bronnen?.[tk.st.bron]?.blokken ?? []).filter((b) => b.soort !== 'hoofdhuis');
    // Na Noem ze nu: het eerste deel met een leeg vak, gekozen bij Etages en kamers.
    const leeg = deel === '@leeg' ? delen.find((b) => tk.inDeel(b.id).leeg != null) : null;
    const erf = deel?.startsWith('@erf:') ? deel.slice(5) : null;
    const erfVloer = erf && tk.erfEtage() ? tk.st.vloeren[tk.erfEtage()] : null;
    const erfRuimte = erfVloer ? Object.entries(erfVloer.ruimtes).find(([, r]) => r.kamer === `@gebouw:${erf}`) : null;
    if (leeg) tk.naarKamers(leeg.id);
    else if (deel === '@afdak' && tk.afdakVak?.() && tk.st.stand === 'vorm') {
      tk.st.kies = { soort: 'afdak' };
      tk.ververs();
    } else if (erfRuimte && tk.st.etage === tk.erfEtage()) {
      tk.st.kies = { soort: 'erfgebouw', id: Number(erfRuimte[0]), blok: erf };
      tk.ververs();
    } else if (deel && delen.some((b) => b.id === deel)) tk.naarDak(deel);
  } catch {
    // Zonder sessionStorage blijft Dak zonder gekozen deel.
  }
  try {
    if (sessionStorage.getItem(NA_LADEN_BEWAREN)) {
      sessionStorage.removeItem(NA_LADEN_BEWAREN);
      // Bewaard: de vorm van het huis is nu anders, dus nog één keer laden.
      let gedaan = false;
      tk.op(() => {
        if (gedaan || !tk.st.bewaard || tk.st.fout) return;
        gedaan = true;
        location.reload();
      });
      tk.bewaarNu();
    }
  } catch {
    // Zonder sessionStorage bewaart de volgende verandering het.
  }
  // Op de telefoon staat het blad onder de tekening: een blad dat opengaat (Buiten, een etage), in beeld schuiven (18-11).
  let vorigBlad = null;
  // Een nieuw vak of een grijs gebouw bij Vorm vraagt een keuze (besluit 376): die schuift ook in beeld, anders
  // staat hij onder de tekening en haalt de volgende veeg over de tekening het vak weer weg.
  let vorigeVraag = null;
  tk.op(() => {
    const nu = tk.st.blad?.naam ?? null;
    if (nu && nu !== vorigBlad && app.telStand()) requestAnimationFrame(() => $('#blad').scrollIntoView({ block: 'start', behavior: 'smooth' }));
    vorigBlad = nu;
    const k = tk.st.kies;
    const vraag = tk.st.stand === 'vorm' && (k?.soort === 'nieuw' || k?.soort === 'omgeving') ? k : null;
    if (vraag && vraag !== vorigeVraag && app.telStand()) requestAnimationFrame(() => $('#blad').scrollIntoView({ block: 'center', behavior: 'smooth' }));
    vorigeVraag = vraag;
  });
  bij();
  // Een oude link naar Kamers en indeling (`#buiten`, `#verborgen`): dat blad meteen open (besluit 317); buiten is nu een etage.
  if (info && (gevraagd === 'verborgen' || (gevraagd === 'buiten' && !erfEtage))) tk.toonBlad(gevraagd);
  // `#buiten/rond`: buiten, met het blad van wat er rond het huis is (de plek van de thuisaccu).
  if (info && erfEtage && gevraagd === 'buiten' && gevraagdeStand === 'rond') tk.toonBlad('buiten');
  // Buiten: de kaart vraagt Klopt dit?, en een ruimte die twee keer staat, kan samen.
  laatste = d;
  tk.op(() => vraag(tk, d));
  void jehuisPlattegrond.start(tk);
  if (d.stap && !huis.nogNiets) stapVoorStap(tk, d.stap);
  vraag(tk, d);

  addEventListener('resize', () => void vooraanzicht());
  // Een etage van het Standaardhuis kies je ook met Enter of de spatie.
  document.addEventListener('keydown', (e) => {
    const ve = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('[data-voor-etage]'));
    if (ve && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      ve.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  document.addEventListener('click', (e) => {
    const doel = /** @type {HTMLElement} */ (e.target);
    const et = /** @type {HTMLElement | null} */ (doel.closest('[data-etage-kies]'));
    // Op de telefoon: de etage die al gekozen is nog eens, dan zijn blad; Buiten als laatste knop.
    if (et && info && et.dataset.etageKies === tk.st.etage && !tk.st.blad) tk.toonBlad(tk.huis.etages.find((x) => x.id === et.dataset.etageKies)?.buiten ? 'buiten' : 'etage');
    else if (et) {
      tk.st.blad = null;
      tk.zetEtage(et.dataset.etageKies);
    }
    if (doel.closest('[data-buiten-kies]')) tk.toonBlad('buiten');
    // Het Standaardhuis van voren: een tik op een etage opent die etage bij Etages en kamers.
    const ve = /** @type {HTMLElement | null} */ (doel.closest('[data-voor-etage]'));
    if (ve) {
      tk.st.blad = null;
      kiesTab(tk, 'kamers');
      tk.zetEtage(ve.dataset.voorEtage ?? tk.st.etage);
    }
    const sh = /** @type {HTMLElement | null} */ (doel.closest('[data-straat-hier]'));
    if (sh) void straat(sh.dataset.straatHier);
    const v = /** @type {HTMLElement | null} */ (doel.closest('[data-vraag-doe]'));
    if (v) void vraagDoe(tk, d, v.dataset.vraagDoe ?? '');
    const s = /** @type {HTMLButtonElement | null} */ (doel.closest('[data-stand]'));
    if (s && !s.disabled) kiesTab(tk, s.dataset.stand ?? 'kamers');
    const mk = /** @type {HTMLElement | null} */ (doel.closest('[data-manier-open]'));
    if (mk) openMenu(tk, mk);
    if (doel.closest('[data-stap-terug]')) {
      // Na een wissel die opnieuw laadde, is de vorige bron de stap terug; die is bewaard.
      const b = !tk.st.terug.length ? terugBron() : null;
      if (b) {
        try {
          sessionStorage.removeItem(TERUG_BRON);
        } catch {
          // Niets aan de hand: de knop gaat zo weer uit.
        }
        tk.kiesBron(b);
      } else tk.terug();
    }
    if (doel.closest('[data-stap-vooruit]')) tk.vooruit();
  });
  // Een ander adres op dezelfde pagina (een link, terug in de browser): naar die etage en stand.
  addEventListener('hashchange', () => {
    const [e, s] = decodeURIComponent(location.hash.slice(1)).split('/');
    if (huis.etages.some((x) => x.id === e) && e !== tk.st.etage) tk.zetEtage(e);
    const stand = STANDEN.includes(s) ? s : 'kamers';
    if (stand !== tk.st.stand) tk.zetStand(stand);
  });
  addEventListener('standwissel', () => {
    plaats();
    tk.pasAan();
  });
}

app.start('instellingen');
void start();
