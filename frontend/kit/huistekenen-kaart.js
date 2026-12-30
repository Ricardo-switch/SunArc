/*
 * SunArc: je huis tekenen, wat de kaarten vinden en het dak (opgesplitst uit kit/huistekenen.js).
 *
 * Het afdak van de 3D-kaart, een gebouw op maat, de muren tegen de buren, en het dak met de dakkapellen: de
 * maat van het dak, wat lager is dan 1,5 m, en een dakkapel bewaren.
 *
 * global.htKaart(kern) maakt dit deel voor één tekenaar; `kern` geeft wat de tekenaar deelt (zie maak() in huistekenen.js).
 */
(function (global) {
  'use strict';
  const { CEL, MARGE, BUITEN } = global.htVloer;
  global.htKaart = function (kern) {
      /* ---------- wat de kaarten vinden (ronde 2, 20 november 2026, schets Wand-Huis-Kaarten) */
      const benedenId = () => kern.huis.beneden ?? kern.huis.etages.filter((e) => !e.buiten).at(-1)?.id;
      /** Het afdak voor of achter het hoofdhuis, in meters op het papier; alleen als de 3D-kaart het zag. */
      const afdakVak = () => {
        const b = kern.hoofdBlok();
        const a0 = b?.afdak;
        if (!a0) return null;
        // Tijdens min en plus de diepte die je net koos (de dienst bewaart even later).
        const a = kern.st.afdakDiep != null ? { ...a0, diep: kern.st.afdakDiep } : a0;
        return { a, u0: b.u, u1: b.u + b.b, v0: a.kant === 'voor' ? b.v : b.v + b.d - a.diep, v1: a.kant === 'voor' ? b.v + a.diep : b.v + b.d };
      };
      /** Het label Nieuw staat bij het afdak tot de bewoner het zag (aantikte). */
      const afdakSleutel = (a) => `${a.kant}:${a.diep}`;
      const afdakGezien = () => {
        const a = afdakVak()?.a;
        if (!a) return true;
        try {
          return localStorage.getItem('sc-afdak-gezien') === afdakSleutel(a);
        } catch {
          return false;
        }
      };
      const afdakZie = () => {
        const a = afdakVak()?.a;
        if (!a) return;
        try {
          localStorage.setItem('sc-afdak-gezien', afdakSleutel(a));
        } catch {
          // Zonder opslag staat Nieuw er de volgende keer weer.
        }
      };
      /** Een gebouw op maat: wat de vinger nu trekt, of de maat van de bron. */
      const maatVan = (b) => (b && kern.st.blokMaat?.id === b.id ? { ...b, ...kern.st.blokMaat } : b);
      /** De stippen van een gekozen gebouw bij Vorm: de hoeken, en midden op een muur als die lang genoeg is. */
      const blokGrepen = () => {
        const opErf = kern.st.kies?.soort === 'erfgebouw' && kern.etageVan(kern.st.etage)?.buiten;
        if (!kern.opties.gebouw || (!opErf && (kern.st.stand !== 'vorm' || kern.st.kies?.soort !== 'blok' || kern.huis.kijk?.bezig))) return [];
        const b0 = kern.bijBlokken().find((q) => q.id === (opErf ? kern.st.kies.blok : kern.st.kies.id));
        // Een laag deel van de kaart trek je niet op maat: eerst zeggen wat het is (besluit 374).
        if (!b0 || b0.laag) return [];
        const b = maatVan(b0);
        if (!b) return [];
        const [x0, y0, x1, y1] = [kern.X(MARGE + b.u / CEL), kern.Y(MARGE + b.v / CEL), kern.X(MARGE + (b.u + b.b) / CEL), kern.Y(MARGE + (b.v + b.d) / CEL)];
        const uit = [];
        for (const ku of [-1, 0, 1]) {
          for (const kv of [-1, 0, 1]) {
            if ((!ku && !kv) || (!ku && Math.abs(x1 - x0) < 70) || (!kv && Math.abs(y1 - y0) < 70)) continue;
            uit.push({ ku, kv, px: ku < 0 ? x0 : ku > 0 ? x1 : (x0 + x1) / 2, py: kv < 0 ? y0 : kv > 0 ? y1 : (y0 + y1) / 2 });
          }
        }
        return uit;
      };
      /** De nieuwe maat bewaren (na het loslaten meteen, na min en plus even wachten): de pagina bewaart en laadt opnieuw. */
      let maatKlok = null;
      const blokMaatBewaar = (ms) => {
        clearTimeout(maatKlok);
        maatKlok = setTimeout(() => {
          const m = kern.st.blokMaat;
          const h = kern.hoofdBlok();
          if (!m || !h || !kern.opties.gebouw) return;
          kern.st.gebouwBezig = true;
          kern.meld();
          // Verplaatst (besluit 373): het oude vak erbij, zodat wat erin getekend is meeschuift.
          const was = kern.bijBlokken().find((q) => q.id === m.id);
          const van = was && was.b === m.b && was.d === m.d ? { van: { u: kern.rond(was.u - h.u), v: kern.rond(was.v - h.v), b: was.b, d: was.d } } : {};
          // Versleept bij Erf (stap 4): dan schuift wat buiten in het oude vak lag mee, niet wat binnen ligt.
          const erf = kern.etageVan(kern.st.etage)?.buiten ? { opErf: true } : {};
          Promise.resolve(kern.opties.gebouw({ maat: m.id, vak: { u: kern.rond(m.u - h.u), v: kern.rond(m.v - h.v), b: m.b, d: m.d }, ...van, ...erf })).finally(() => {
            kern.st.gebouwBezig = false;
            kern.meld();
          });
        }, ms);
      };
      /*
       * De muren van het hoofdhuis tegen de buren (schets Wand-Huis-Woning, 20
       * november 2026), als muurlijnen in rastercellen: links, rechts, achter en
       * (stap 2) voor, van de straat af gezien, en van een muur die maar voor een
       * deel tegen het buurhuis staat alleen dat deel. Buiten en zonder hoofdhuis: geen.
       */
      const hoofdMuren = () => {
        // Het hoofdhuis zoals deze etage het heeft: boven het afdak korter.
        const h = kern.etageVan(kern.st.etage)?.blokken?.find((x) => x.soort === 'hoofdhuis') ?? kern.hoofdBlok();
        if (!h || kern.etageVan(kern.st.etage)?.buiten) return null;
        let x0 = MARGE + h.u / CEL;
        let x1 = MARGE + (h.u + h.b) / CEL;
        let y0 = MARGE + h.v / CEL;
        let y1 = MARGE + (h.v + h.d) / CEL;
        // Wat getekend is binnen het hoofdhuis: de muren liggen waar de kamers ophouden (de kaart ziet het dak, met overstek).
        const v = kern.st.vloeren?.[kern.st.etage];
        if (v?.cel) {
          let [a0, b0, a1, b1] = [Infinity, Infinity, -Infinity, -Infinity];
          for (let y = Math.max(0, Math.round(y0)); y < Math.min(v.H, Math.round(y1)); y++) {
            for (let x = Math.max(0, Math.round(x0)); x < Math.min(v.W, Math.round(x1)); x++) {
              if (v.cel[y * v.W + x] === BUITEN) continue;
              a0 = Math.min(a0, x);
              a1 = Math.max(a1, x + 1);
              b0 = Math.min(b0, y);
              b1 = Math.max(b1, y + 1);
            }
          }
          if (a1 - a0 >= 10 && b1 - b0 >= 10) [x0, y0, x1, y1] = [a0, b0, a1, b1];
        }
        return { links: { as: 'x', op: x0, van: y0, tot: y1 }, rechts: { as: 'x', op: x1, van: y0, tot: y1 }, achter: { as: 'y', op: y1, van: x0, tot: x1 }, voor: { as: 'y', op: y0, van: x0, tot: x1 } };
      };
      /**
       * Het overstek (punt 1 en 5 van Lent): hoe ver de rand van het hoofdhuis, het dak zoals de kaart het ziet,
       * per kant buiten de getekende muren van de begane grond ligt, in meters. Null zonder tekening of hoofdhuis.
       */
      const overstek = () => {
        const id = benedenId();
        const h = kern.etageVan(id)?.blokken?.find((x) => x.soort === 'hoofdhuis') ?? kern.hoofdBlok();
        const v = kern.st.vloeren?.[id];
        if (!h || !v?.cel) return null;
        const [x0, x1, y0, y1] = [MARGE + h.u / CEL, MARGE + (h.u + h.b) / CEL, MARGE + h.v / CEL, MARGE + (h.v + h.d) / CEL].map(Math.round);
        let [a0, b0, a1, b1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (let y = Math.max(0, y0); y < Math.min(v.H, y1); y++) {
          for (let x = Math.max(0, x0); x < Math.min(v.W, x1); x++) {
            if (v.cel[y * v.W + x] === BUITEN) continue;
            [a0, a1, b0, b1] = [Math.min(a0, x), Math.max(a1, x + 1), Math.min(b0, y), Math.max(b1, y + 1)];
          }
        }
        if (a1 - a0 < 10 || b1 - b0 < 10) return null;
        const m = (n) => Math.round(n * CEL * 10) / 10;
        return { voor: m(b0 - y0), achter: m(y1 - b1), links: m(a0 - x0), rechts: m(x1 - a1) };
      };
      /**
       * Het dak volgt de buitenmuren (besluit 444): hoe ver de getekende muren onder het dak binnen (of met een min
       * buiten) de rand van het hoofdhuis liggen, per kant in meters. De etages boven de begane grond dragen het dak; een
       * huis met alleen een begane grond die. Null zonder tekening. Naar buiten telt alleen een muur die voor het grootste
       * deel van zijn lengte verder staat: een erker of een stuk van een ander gebouw trekt het dak niet mee.
       */
      const muurRanden = (id) => {
        const h = kern.etageVan(id)?.blokken?.find((x) => x.soort === 'hoofdhuis') ?? kern.hoofdBlok();
        const v = kern.st.vloeren?.[id];
        if (!h || !v?.cel) return null;
        const vak = (b) => [MARGE + b.u / CEL, MARGE + (b.u + b.b) / CEL, MARGE + b.v / CEL, MARGE + (b.v + b.d) / CEL].map(Math.round);
        const [x0, x1, y0, y1] = vak(h);
        const andere = (kern.huis.bronnen?.[kern.st.bron]?.blokken ?? []).filter((b) => b.soort !== 'hoofdhuis').map(vak);
        const binnen = (x, y) => x >= 0 && y >= 0 && x < v.W && y < v.H && v.cel[y * v.W + x] !== BUITEN;
        const vanHuis = (x, y) => binnen(x, y) && !andere.some(([a, b, c, d]) => x >= a && x < b && y >= c && y < d);
        let [a0, b0, a1, b1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (binnen(x, y)) [a0, a1, b0, b1] = [Math.min(a0, x), Math.max(a1, x + 1), Math.min(b0, y), Math.max(b1, y + 1)];
        if (a1 - a0 < 10 || b1 - b0 < 10) return null;
        /** Hoeveel ruitjes de muur buiten de rand staat: rij na rij, zolang het grootste deel van zijn lengte bij het huis hoort. */
        const uit = (van, tot, opRij) => {
          for (let n = 0; ; n++) {
            let aantal = 0;
            for (let i = van; i < tot; i++) if (opRij(n, i)) aantal++;
            if (aantal < (tot - van) * 0.6) return n;
          }
        };
        const m = (n) => (Math.abs(n) * CEL < 0.15 ? 0 : Math.round(n * CEL * 10) / 10);
        return {
          links: m(a0 > x0 ? a0 - x0 : -uit(b0, b1, (n, y) => vanHuis(x0 - 1 - n, y))),
          rechts: m(a1 < x1 ? x1 - a1 : -uit(b0, b1, (n, y) => vanHuis(x1 + n, y))),
          voor: m(b0 > y0 ? b0 - y0 : -uit(a0, a1, (n, x) => vanHuis(x, y0 - 1 - n))),
          achter: m(b1 < y1 ? y1 - b1 : -uit(a0, a1, (n, x) => vanHuis(x, y1 + n))),
        };
      };
      const KANTEN = ['links', 'rechts', 'voor', 'achter'];
      /** Hoeveel meter het dak per kant korter (of met een min langer) is dan het hoofdhuis van de kaart. */
      const dakRanden = (b) => {
        const beneden = benedenId();
        const boven = kern.huis.etages.filter((e) => !e.buiten);
        const i = boven.findIndex((e) => e.id === beneden);
        const onder = muurRanden(beneden);
        const lijst = boven.slice(0, Math.max(0, i)).map((e) => muurRanden(e.id)).filter((x) => !!x);
        const muren = lijst.length ? lijst : onder ? [onder] : [];
        return Object.fromEntries(KANTEN.map((k) => {
          const gezegd = b.dakRand?.[k] ?? 0;
          if (!muren.length) return [k, gezegd];
          let r = Math.min(...muren.map((x) => x[k]));
          // De bewoner zei dat het dak hier korter is (besluit 400), terwijl alleen de muur beneden verschoven is.
          if (gezegd > r && (onder?.[k] ?? 0) >= gezegd - 0.15) r = gezegd;
          // Waar het dak uitsteekt, blijft het zo ver voor de muur.
          return [k, Math.round((r - (b.overstek?.[k] ?? 0)) * 100) / 100];
        }));
      };
      /**
       * Het hoofdhuis met zijn dak op de muren (besluit 444). De goten houden hun hoogte en de nok schuift naar
       * verhouding mee; een dakkapel blijft op zijn plek, en in het dak.
       */
      const dakBlok = (b) => {
        const r = dakRanden(b);
        if (KANTEN.every((k) => !r[k])) return b;
        const { links: l, rechts: re, voor: vo, achter: a } = r;
        const nieuw = { ...b, u: b.u + l, v: b.v + vo, b: b.b - l - re, d: b.d - vo - a };
        if (nieuw.b < 1 || nieuw.d < 1) return b;
        const haaks = b.nokLangs === 'y';
        const [oud, lang, was, langs, begin] = haaks ? [b.b, nieuw.b, b.d, nieuw.d, vo] : [b.d, nieuw.d, b.b, nieuw.b, l];
        if (b.nokVan0 != null) nieuw.nokVan0 = (b.nokVan0 * lang) / oud;
        if (b.nokVanRechts != null) nieuw.nokVanRechts = (b.nokVanRechts * lang) / oud;
        if (langs !== was || begin) {
          nieuw.dakkapellen = b.dakkapellen?.map((k) => {
            if (k.van == null) return k;
            const breed = Math.min(k.tot - k.van, langs);
            const van = Math.min(Math.max(0, k.van - begin), langs - breed);
            return { ...k, van, tot: van + breed };
          });
        }
        return nieuw;
      };
      /** Welk deel van een muur tegen de buren staat, in meters vanaf het begin; tijdens het slepen wat de vinger zegt. Null: de hele muur. */
      const buurDeel = (k) => (kern.st.buurDeel?.kant === k ? kern.st.buurDeel.deel : (kern.huis.woning?.deel?.[k] ?? null));
      const buurMuren = () => {
        const kanten = kern.huis.woning?.soort === 'vrijstaand' ? [] : (kern.huis.woning?.buren ?? []);
        const m = kanten.length ? hoofdMuren() : null;
        if (!m) return [];
        return kanten.filter((k) => m[k]).map((k) => {
          const lijn = m[k];
          const d = buurDeel(k);
          if (!d) return { ...lijn, kant: k };
          return { ...lijn, kant: k, deel: true, van: Math.min(lijn.tot, lijn.van + d[0] / CEL), tot: Math.min(lijn.tot, lijn.van + d[1] / CEL) };
        });
      };
      /** Stap 2: welke kant van het hoofdhuis een aangetikte buitenmuur is, met die hele muur en zijn lengte in meters. Null als het geen muur van het hoofdhuis is. */
      const buurKantVan = (run) => {
        const m = run ? hoofdMuren() : null;
        if (!m) return null;
        for (const [kant, lijn] of Object.entries(m)) {
          if (lijn.as !== run.as || Math.abs(lijn.op - run.op) > 1) continue;
          if (Math.min(run.tot, lijn.tot) - Math.max(run.van, lijn.van) <= 2) continue;
          return { kant, ...lijn, lengte: Math.round((lijn.tot - lijn.van) * CEL * 10) / 10 };
        }
        return null;
      };
      /** De twee stippen van een deel van een muur, in beeldpunten. */
      const buurGrepen = (kant) => {
        const b = buurMuren().find((x) => x.kant === kant && x.deel);
        if (!b) return [];
        return [b.van, b.tot].map((w, eind) => (b.as === 'x' ? { eind, px: kern.X(b.op), py: kern.Y(w) } : { eind, px: kern.X(w), py: kern.Y(b.op) }));
      };
      /** Ligt een muur op een muur tegen de buren? Dan komt er geen raam of voordeur. */
      const opBuurMuur = (run) => buurMuren().some((b) => b.as === run.as && Math.abs(b.op - run.op) <= 2 && Math.min(b.tot, run.tot) - Math.max(b.van, run.van) > 3);
      /** De etage onder het dak (de zolder), anders de bovenste. */
      const dakEtage = () => kern.huis.etages.find((e) => e.dak && !e.buiten)?.id ?? kern.huis.etages.find((e) => !e.buiten)?.id ?? null;
      /** De dakkapellen van het blok als die van de bewoner: kant, van..tot langs de nok, diep vanaf de goot, en de etage. */
      const kapelsVan = (b) => (b?.dakkapellen ?? []).map((k) => ({ kant: k.kant, van: k.van, tot: k.tot, diep: Math.max(0.5, Math.round((k.achter - k.voor) * 10) / 10), etage: k.etage ?? null }));
      kern.st.kapellen = kapelsVan(kern.hoofdBlok());
      /**
       * Het dak van het hoofdhuis in meters: `a` loopt langs de nok, `c` er
       * dwars op (kant 0 is de kant met de kleinste c: voor of links). Met de
       * goot van elke kant, de nok en hoe ver de nok van elke goot ligt; het dak loopt van `r0` tot `r1`. Null bij
       * een plat dak.
       */
      const dakMaat = () => {
        const b = kern.hoofdBlok();
        if (!b || !b.dak || b.dak === 'plat') return null;
        const langs = b.nokLangs === 'y';
        const [a0, la] = langs ? [b.v, b.d] : [b.u, b.b];
        // Het dak ligt op de muren (besluit 444); `a0` en `la` blijven van de kaart, want zo zijn de dakkapellen bewaard.
        const q = dakBlok(b);
        const [r0, rl, c0, lc] = langs ? [q.v, q.d, q.u, q.b] : [q.u, q.b, q.v, q.d];
        const naar0 = q.nokVan0 ?? lc / 2;
        return { b, langs, a0, la, r0, r1: r0 + rl, c0, lc, naar: [naar0, lc - naar0], goot: [b.goot0 ?? b.goot1 ?? 3, b.goot1 ?? b.goot0 ?? 3], nok: b.nok ?? 8 };
      };
      /** Hoe hoog de vloer van een etage ligt: de etages eronder bij elkaar. */
      const vloerHoogte = (id) => {
        const lijst = kern.huis.etages.filter((e) => !e.buiten);
        const i = lijst.findIndex((e) => e.id === id);
        return i < 0 ? 0 : lijst.slice(i + 1).reduce((t, e) => t + (e.hoogte ?? 2.6), 0);
      };
      /** Per kant hoe ver vanaf de goot het dak lager is dan 1,5 m boven de vloer van deze etage. */
      const laagStrook = (id) => {
        const m = dakMaat();
        if (!m) return [0, 0];
        const z = vloerHoogte(id) + 1.5;
        return [0, 1].map((k) => {
          const helling = (m.nok - m.goot[k]) / Math.max(0.1, m.naar[k]);
          return helling <= 0 ? 0 : Math.max(0, Math.min(m.naar[k], (z - m.goot[k]) / helling));
        });
      };
      /** De etages waar een dakkapel op kan: onder het schuine dak (een strook van minstens 20 cm). */
      const geenZolder = () => ['vliering', 'dicht'].includes(kern.huis.onderDak?.soort);
      const kapelEtages = () => (dakMaat() ? kern.huis.etages.filter((e) => !e.buiten && ((!geenZolder() && e.id === dakEtage()) || Math.max(...laagStrook(e.id)) >= 0.2)).map((e) => e.id) : []);
      /** Waar een dakkapel ligt, in meters op het papier. */
      const kapelRecht = (k, m) => {
        const a = [m.a0 + k.van, m.a0 + k.tot];
        const c = k.kant === 0 ? [m.c0 + 0.3, m.c0 + 0.3 + k.diep] : [m.c0 + m.lc - 0.3 - k.diep, m.c0 + m.lc - 0.3];
        return m.langs ? { u0: c[0], u1: c[1], v0: a[0], v1: a[1] } : { u0: a[0], u1: a[1], v0: c[0], v1: c[1] };
      };
      const opDezeEtage = () => kern.st.kapellen.map((k, i) => ({ k, i })).filter(({ k }) => (k.etage ?? dakEtage()) === kern.st.etage);
      /** Na elke verandering: het blok (voor Huis in 3D) en de dienst. */
      const kapelBewaar = () => {
        const b = kern.hoofdBlok();
        if (b) {
          b.dakkapellen = kern.st.kapellen.map((k) => ({ kant: k.kant, van: k.van, tot: k.tot, voor: 0.3, achter: Math.round((0.3 + k.diep) * 10) / 10, ...(k.etage ? { etage: k.etage } : {}) }));
          b.kapelBron = 'bewoner';
          delete b.kapelVraag;
        }
        kern.opties.kapel?.(kern.st.kapellen.map((k) => ({ kant: k.kant, van: k.van, tot: k.tot, diep: k.diep, ...(k.etage ? { etage: k.etage } : {}) })));
      };

    return { overstek, dakBlok, benedenId, afdakVak, afdakGezien, afdakZie, maatVan, blokGrepen, blokMaatBewaar, buurMuren, buurKantVan, buurGrepen, opBuurMuur, dakEtage, dakMaat, vloerHoogte, laagStrook, kapelEtages, kapelRecht, opDezeEtage, kapelBewaar };
  };
})(typeof window !== 'undefined' ? window : globalThis);
