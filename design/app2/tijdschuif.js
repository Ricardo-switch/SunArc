/*
 * Eén schuif voor elke tijd in SunArc (schets, 22 december 2026).
 *
 * tijdschuif.maak(el, conf) tekent een balk met een of meer grepen:
 *   schaal   [[waarde, plek in %], ...] hoe ver een waarde op de balk staat;
 *            korte tijden krijgen zo meer ruimte dan lange
 *   stap     (waarde) => stap op die plek (fijn als het kort is)
 *   grepen   [waarde, ...]; afstand = hoe ver ze minstens uit elkaar blijven
 *   merken   [{ v, boven, onder }] streepjes waar je op kunt tikken
 *   achter   css-achtergrond van de hele balk; vlakken(grepen) de gekleurde delen
 *   zegt     (i, waarde) => de tekst voor een schermlezer
 *   op       (grepen, i) bij elke verandering
 *
 * Slepen kan overal op de balk: de dichtstbijzijnde greep gaat mee. Tijdens het
 * slepen blijft alles staan wat de vinger vasthoudt; alleen plekken veranderen.
 */
(() => {
  const klem = (x, a, b) => Math.max(a, Math.min(b, x));

  function naarPct(schaal, v) {
    for (let i = 1; i < schaal.length; i++) {
      const [a, pa] = schaal[i - 1];
      const [b, pb] = schaal[i];
      if (v <= b) return pa + ((klem(v, a, b) - a) / (b - a)) * (pb - pa);
    }
    return 100;
  }
  function naarWaarde(schaal, p) {
    for (let i = 1; i < schaal.length; i++) {
      const [a, pa] = schaal[i - 1];
      const [b, pb] = schaal[i];
      if (p <= pb) return a + ((klem(p, pa, pb) - pa) / (pb - pa)) * (b - a);
    }
    return schaal[schaal.length - 1][0];
  }
  const rond = (c, v) => Math.round(v / c.stap(v)) * c.stap(v);

  const vlakken = (c, g) =>
    (c.vlakken?.(g) ?? []).map((x) => {
      const a = naarPct(c.schaal, x.van);
      const b = naarPct(c.schaal, x.tot);
      // Aan de randen loopt de kleur door tot het eind van de balk.
      return `<i style="left:${a <= 0 ? 'calc(var(--rand, 0px) * -1)' : `${a}%`};right:${b >= 100 ? 'calc(var(--rand, 0px) * -1)' : `${100 - b}%`};background:${x.kleur}"></i>`;
    }).join('');

  function maak(el, c) {
    const min = c.schaal[0][0];
    const max = c.schaal[c.schaal.length - 1][0];
    const g = [...c.grepen];
    let gekozen = c.gekozen ?? 0;
    const labels = (kant) => (c.merken ?? []).filter((m) => m[kant]).map((m) => `<button type="button" tabindex="-1" data-merk="${m.v}" style="left:${naarPct(c.schaal, m.v)}%" ${m.v === min ? 'class="eerst"' : m.v === max ? 'class="laatst"' : ''}>${m[kant]}</button>`).join('');
    const boven = labels('boven');
    const onder = labels('onder');
    el.classList.add('ts');
    el.innerHTML = `${boven ? `<div class="ts-merken boven">${boven}</div>` : ''}
      <div class="ts-vlak"><div class="ts-baan" style="background:${c.achter ?? ''}"><div class="ts-binnen"><div class="ts-vlakken"></div>${c.in ?? ''}${(c.merken ?? []).map((m) => `<s style="left:${naarPct(c.schaal, m.v)}%"></s>`).join('')}</div></div>
      <div class="ts-grepen">${g.map((_, i) => `<div class="ts-greep" role="slider" tabindex="0" data-greep="${i}" aria-label="${c.namen?.[i] ?? ''}" aria-valuemin="${min}" aria-valuemax="${max}"><b></b></div>`).join('')}</div></div>
      ${onder ? `<div class="ts-merken onder">${onder}</div>` : ''}`;
    const vlak = el.querySelector('.ts-vlak');
    const strook = el.querySelector('.ts-grepen');
    const kleur = el.querySelector('.ts-vlakken');
    const greep = [...el.querySelectorAll('.ts-greep')];

    function plaats() {
      greep.forEach((x, i) => {
        x.style.left = `${naarPct(c.schaal, g[i])}%`;
        x.setAttribute('aria-valuenow', String(g[i]));
        x.setAttribute('aria-valuetext', c.zegt?.(i, g[i]) ?? String(g[i]));
        x.classList.toggle('gekozen', greep.length > 1 && i === gekozen);
      });
      kleur.innerHTML = vlakken(c, g);
    }
    function zet(i, v, stil) {
      const af = c.afstand ?? 0;
      const nieuw = klem(rond(c, v), i > 0 ? g[i - 1] + af : min, i < g.length - 1 ? g[i + 1] - af : max);
      const anders = nieuw !== g[i] || i !== gekozen;
      gekozen = i;
      g[i] = nieuw;
      plaats();
      if (anders && !stil) c.op?.([...g], i);
    }
    const stapje = (i, kant) => zet(i, g[i] + kant * c.stap(kant < 0 ? g[i] - 0.01 : g[i]));

    /** Welke greep bij deze plek hoort: de gekozen als die dichtbij is, anders de dichtstbijzijnde. */
    function welke(x, breed) {
      const ver = g.map((v) => Math.abs((naarPct(c.schaal, v) / 100) * breed - x));
      if (ver[gekozen] <= 26) return gekozen;
      return ver.indexOf(Math.min(...ver));
    }
    let sleept = null;
    vlak.addEventListener('pointerdown', (e) => {
      if (sleept) return;
      const r = strook.getBoundingClientRect();
      const x = e.clientX - r.left;
      const i = welke(x, r.width);
      const daar = (naarPct(c.schaal, g[i]) / 100) * r.width;
      // Pak je de greep zelf, dan springt hij niet; tik je ernaast, dan komt hij.
      sleept = { id: e.pointerId, i, scheef: Math.abs(daar - x) <= 26 ? daar - x : 0, r };
      vlak.setPointerCapture(e.pointerId);
      el.classList.add('sleept');
      greep[i].focus({ preventScroll: true });
      if (sleept.scheef === 0) zet(i, naarWaarde(c.schaal, (x / r.width) * 100));
      else zet(i, g[i]);
    });
    vlak.addEventListener('pointermove', (e) => {
      if (!sleept || e.pointerId !== sleept.id) return;
      zet(sleept.i, naarWaarde(c.schaal, klem(((e.clientX - sleept.r.left + sleept.scheef) / sleept.r.width) * 100, 0, 100)));
    });
    const los = (e) => {
      if (!sleept || e.pointerId !== sleept.id) return;
      sleept = null;
      el.classList.remove('sleept');
    };
    vlak.addEventListener('pointerup', los);
    vlak.addEventListener('pointercancel', los);
    el.addEventListener('click', (e) => {
      const m = e.target.closest('[data-merk]');
      if (m) zet(g.length > 1 ? gekozen : 0, Number(m.dataset.merk));
    });
    el.addEventListener('keydown', (e) => {
      const i = Number(e.target.dataset?.greep);
      if (Number.isNaN(i)) return;
      const kant = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!kant) return;
      e.preventDefault();
      stapje(i, kant);
    });
    plaats();
    return { zet, stapje, kies: (i) => { gekozen = i; plaats(); }, gekozen: () => gekozen, waarden: () => [...g] };
  }

  /** Dezelfde balk klein, zonder grepen: voor op een kaart. */
  const klein = (c, g) => `<div class="ts-klein"><div class="ts-baan" style="background:${c.achter ?? ''}">${vlakken(c, g)}${g.map((v) => `<b style="left:${naarPct(c.schaal, v)}%"></b>`).join('')}</div></div>`;

  /* De lucht van een winterdag: elke tijd zijn eigen kleur. Minuten na middernacht. */
  const LUCHT = [[0, '#141a3c'], [390, '#1c2350'], [480, '#5b4a86'], [526, '#e58f62'], [570, '#8fbede'], [720, '#63b1e3'], [900, '#7dbbe0'], [960, '#f0b469'], [989, '#ea8453'], [1030, '#6d4a86'], [1110, '#252b5e'], [1440, '#141a3c']];
  const mengsel = (a, b, f) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
  function luchtOp(min) {
    const m = ((min % 1440) + 1440) % 1440;
    const i = LUCHT.findIndex(([t]) => t >= m);
    if (i <= 0) return LUCHT[0][1];
    const [a, ka] = LUCHT[i - 1];
    const [b, kb] = LUCHT[i];
    return mengsel(ka, kb, (m - a) / (b - a));
  }
  /** De lucht van `van` tot `tot`, als achtergrond van een balk met een gelijke schaal. */
  function lucht(van, tot) {
    const n = 48;
    return `linear-gradient(90deg,${Array.from({ length: n + 1 }, (_, i) => `${luchtOp(van + ((tot - van) * i) / n)} ${((i / n) * 100).toFixed(1)}%`).join(',')})`;
  }

  globalThis.tijdschuif = { maak, klein, lucht, naarPct };
})();
