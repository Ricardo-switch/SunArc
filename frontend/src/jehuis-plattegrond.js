/*
 * Een plattegrond onder je tekening (schets Wand-Huis-Plattegrond en Tel-Huis-Plattegrond;
 * besluit 436). Je kiest een foto, zet vier punten op de hoeken van je huis, en trekt de kamers over. Omdat
 * SunArc de vorm van je huis al kent, kloppen maat, draaiing en een scheve foto dan in één keer.
 *
 * De plattegrond ligt onder de tekening en is er geen deel van: wat je tekent, blijft gewoon van de tekenmotor. Het
 * plaatje staat op de eigen SunArc (api/plattegrond) en gaat nergens anders heen. De pagina maakt hem eerst kleiner.
 */
(function (global) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const T = (k, v) => global.t(k, v);
  const esc = (s) => global.app.esc(s);
  const tel = () => global.app.telStand();
  const lijn = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IK = {
    plan: lijn('<path d="M4 4h16v16H4z"/><path d="M4 11h7V4M11 15v5M15 11h5"/>'),
    bestand: lijn('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    foto: lijn('<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>'),
    telefoon: lijn('<rect x="7" y="3" width="10" height="18" rx="2.4"/><path d="M11 18h2"/>'),
    oog: lijn('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
    slot: lijn('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  };
  /** Groter hoeft niet om over te trekken; zo is het plaatje meestal minder dan 1 MB. */
  const MAX_PX = 2000;
  /** Zoveel van de plattegrond blijft zichtbaar buiten je muren, in meters. */
  const RAND_M = 0.35;

  let tk = null;
  /** Per etage wat er bewaard is: soort, b, h, ms, punten en hoeken. */
  let lijst = {};
  /** Alleen als de dienst het toestaat: wie geen beheerder is, ziet er niets van. */
  let mag = false;
  /** kaart: null, 'kiezen', 'wacht' of 'bezig'. passen: de punten van nu, of null. */
  const st = { kaart: null, passen: null, fout: null, ...onthouden() };
  function onthouden() {
    try {
      const x = JSON.parse(localStorage.getItem('sc-plattegrond') ?? '{}');
      return { aan: x.aan !== false, zicht: x.zicht >= 15 && x.zicht <= 100 ? x.zicht : 85 };
    } catch {
      return { aan: true, zicht: 85 };
    }
  }
  function onthoud() {
    try {
      localStorage.setItem('sc-plattegrond', JSON.stringify({ aan: st.aan, zicht: st.zicht }));
    } catch {
      // Dan staat hij de volgende keer weer aan.
    }
  }

  /* ---------- van vier punten naar vier hoeken */
  /** De 3 bij 3 die `van` (vier punten) op `naar` legt; null als dat niet kan. */
  function homografie(van, naar) {
    const A = [];
    van.forEach(([x, y], i) => {
      const [X, Y] = naar[i];
      A.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X], [0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
    });
    for (let i = 0; i < 8; i++) {
      let p = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      if (Math.abs(A[i][i]) < 1e-12) return null;
      for (let r = 0; r < 8; r++) {
        if (r === i) continue;
        const f = A[r][i] / A[i][i];
        for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c];
      }
    }
    return [...A.map((r, i) => r[8] / r[i]), 1];
  }
  /** @returns {[number, number]} */
  const pas = (h, [x, y]) => {
    const w = h[6] * x + h[7] * y + h[8];
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
  };
  const alsCss = (h) => `matrix3d(${[h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, h[8]].map((n) => n.toFixed(9)).join(',')})`;
  /** Vier hoeken om en om, zonder kruising: anders past er geen huis op. */
  function bol(p) {
    const d = p.map((a, i) => {
      const b = p[(i + 1) % 4];
      const c = p[(i + 2) % 4];
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    });
    return d.every((x) => x > 1e-6) || d.every((x) => x < -1e-6);
  }

  /* ---------- het huis zoals getekend, in meters */
  /** De lijn om deze etage: het huis zoals SunArc het kent. */
  function omtrek(etage) {
    const v = tk.st.vloeren[etage];
    const { CEL, MARGE, BUITEN } = global.huistekenen;
    return global.erfGrens.omtrekVan((x, y) => v.cel[y * v.W + x] !== BUITEN, v.W, v.H, CEL, [-MARGE * CEL, -MARGE * CEL]);
  }
  /** De vier uiterste hoeken: links voor, rechts voor, rechts achter, links achter. */
  function hoekenVan(om) {
    const uiterst = (f) => om.reduce((a, b) => (f(b) > f(a) ? b : a));
    const h = [uiterst(([u, v]) => -u - v), uiterst(([u, v]) => u - v), uiterst(([u, v]) => u + v), uiterst(([u, v]) => v - u)];
    if (bol(h)) return h;
    const us = om.map((p) => p[0]);
    const vs = om.map((p) => p[1]);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  }
  /** De lijn een stukje naar buiten, langs elke muur even ver. */
  function ruimer(om, r) {
    const opp = om.reduce((s, [x, y], i) => s + x * om[(i + 1) % om.length][1] - om[(i + 1) % om.length][0] * y, 0);
    const teken = opp > 0 ? 1 : -1;
    const naarBuiten = ([ax, ay], [bx, by]) => {
      const l = Math.hypot(bx - ax, by - ay) || 1;
      return [(teken * r * (by - ay)) / l, (-teken * r * (bx - ax)) / l];
    };
    return om.map((p, i) => {
      const a = naarBuiten(om[(i + om.length - 1) % om.length], p);
      const b = naarBuiten(p, om[(i + 1) % om.length]);
      return [p[0] + a[0] + b[0], p[1] + a[1] + b[1]];
    });
  }
  /** Van het huis (meters) naar het plaatje van deze etage. */
  const naarBeeld = (p) => (p?.punten && p.hoeken ? homografie(p.hoeken, p.punten) : null);
  /** Waar de punten beginnen: zoals ze lagen, zoals bij een andere bladzijde uit dezelfde pdf, of midden op het plaatje. */
  function beginPunten(etage) {
    const p = lijst[etage];
    const hoeken = hoekenVan(omtrek(etage));
    const zelfde = p.punten ? p : Object.entries(lijst).find(([e, q]) => e !== etage && q.punten && p.soort === 'pdf' && q.soort === 'pdf' && q.b === p.b && q.h === p.h)?.[1];
    const h = naarBeeld(zelfde);
    if (h) return hoeken.map((q) => pas(h, q));
    const us = hoeken.map((q) => q[0]);
    const vs = hoeken.map((q) => q[1]);
    const [breed, diep] = [Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs)];
    const k = Math.min((p.b * 0.7) / breed, (p.h * 0.7) / diep);
    const [x0, y0] = [(p.b - breed * k) / 2, (p.h + diep * k) / 2];
    return hoeken.map(([u, v]) => [x0 + (u - Math.min(...us)) * k, y0 - (v - Math.min(...vs)) * k]);
  }

  /* ---------- de plattegrond onder de tekening */
  const adres = (etage) => `api/plattegrond?beeld=${encodeURIComponent(etage)}&v=${lijst[etage].ms}`;
  const beeld = (etage) => `<img src="${esc(adres(etage))}" width="${lijst[etage].b}" height="${lijst[etage].h}" alt="" draggable="false">`;
  function vul(veld, etage) {
    const sleutel = adres(etage);
    if (veld.dataset.wat === sleutel) return;
    veld.dataset.wat = sleutel;
    Object.assign(veld.style, { width: `${lijst[etage].b}px`, height: `${lijst[etage].h}px` });
    veld.innerHTML = beeld(etage);
  }
  /** Hoe de motor nu kijkt: een ruitje is CEL meter, en de rand van de tekentafel is MARGE ruitjes. */
  function kijk() {
    const m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)/.exec($('#tekening [data-l="vlak"] > g')?.getAttribute('transform') ?? '');
    return m ? { ox: Number(m[1]), oy: Number(m[2]), k: Number(m[3]) } : null;
  }
  const opTafel = () => !!tk && mag && tk.st.stand === 'kamers' && !!lijst[tk.st.etage]?.punten;
  function onder() {
    const laag = $('#pg-onder');
    const q = opTafel() && st.aan && !st.passen ? kijk() : null;
    laag.hidden = !q;
    document.body.classList.toggle('pg-aan', !!q);
    if (!q) return;
    const etage = tk.st.etage;
    const { CEL, MARGE } = global.huistekenen;
    const scherm = ([u, v]) => [q.ox + (u / CEL + MARGE) * q.k, q.oy - (v / CEL + MARGE) * q.k];
    // Precies over de tekening: bij stap voor stap begint die naast of onder de etages.
    const [r, o] = [$('#tekening').getBoundingClientRect(), laag.offsetParent?.getBoundingClientRect()];
    if (o) Object.assign(laag.style, { left: `${r.left - o.left}px`, top: `${r.top - o.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const p = lijst[etage];
    const veld = $('.pg-beeld', laag);
    vul(veld, etage);
    const h = homografie(p.punten, p.hoeken.map(scherm));
    if (h) veld.style.transform = alsCss(h);
    veld.parentElement.style.opacity = String(st.zicht / 100);
    // Alleen wat binnen je huis ligt: een titel, maten en de tuin van de plattegrond storen anders.
    const buiten = ruimer(omtrek(etage), RAND_M).map(scherm);
    veld.parentElement.style.clipPath = `polygon(${buiten.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
    // De kamers die al een naam hebben: daar treedt hij terug, zodat je ziet wat er nog moet.
    const g = $('#pg-klaar > g');
    g.setAttribute('transform', `translate(${q.ox} ${q.oy}) scale(${q.k} ${-q.k})`);
    g.firstElementChild.setAttribute('d', getekend());
  }
  function getekend() {
    const v = tk.vloer();
    const af = new Set(Object.entries(v.ruimtes).filter(([, x]) => tk.naamVan(x)).map(([id]) => Number(id)));
    let d = '';
    for (let y = 0; y < v.H; y++) {
      for (let x = 0, van = -1; x <= v.W; x++) {
        const in_ = x < v.W && af.has(v.cel[y * v.W + x]);
        if (in_ && van < 0) van = x;
        if (!in_ && van >= 0) {
          d += `M${van} ${y}h${x - van}v1.02H${van}Z`;
          van = -1;
        }
      }
    }
    return d;
  }

  /* ---------- de regel in het blad, en de balk onder de tekening */
  function bij() {
    if (!tk) return;
    const kamers = mag && tk.st.stand === 'kamers' && !tk.huis.etages.find((e) => e.id === tk.st.etage)?.buiten && tk.huis.manier !== 'standaard';
    const p = lijst[tk.st.etage];
    const rij = $('#pg-rij');
    rij.hidden = !kamers || !!tk.st.kies || !!tk.st.blad;
    const html = p
      ? `<button type="button" class="ht-rij" data-pg="kiezen"><span class="ik">${IK.plan}</span><span class="t"><b>${esc(T('pg.rij.is'))}</b><small>${esc(T(p.soort === 'pdf' ? 'pg.rij.pdf' : 'pg.rij.foto'))}</small></span><em>${esc(T('pg.wijzig'))} ›</em></button>`
      : `<button type="button" class="ht-rij pg-in" data-pg="kiezen"><span class="ik">${IK.plan}</span><span class="t"><b>${esc(T('pg.rij.leg'))}</b><small>${esc(T('pg.rij.zin'))}</small></span><em>+</em></button>`;
    if (rij.innerHTML !== html) rij.innerHTML = html;
    const balk = $('#pg-balk');
    balk.hidden = !kamers || !p;
    if (!balk.hidden && !balk.firstElementChild) balk.innerHTML = `<button type="button" class="pg-oog" data-pg="oog">${IK.oog}<span>${esc(T('pg.balk.naam'))}</span></button><label class="pg-schuif"><span>${esc(T('pg.balk.licht'))}</span><input type="range" min="15" max="100" aria-label="${esc(T('pg.balk.zicht'))}"><span>${esc(T('pg.balk.helder'))}</span></label><button type="button" class="pg-tekstknop" data-pg="passend"></button>`;
    if (!balk.hidden) {
      $('.pg-oog', balk).setAttribute('aria-pressed', String(st.aan));
      const i = $('input', balk);
      i.disabled = !st.aan || !p.punten;
      if (document.activeElement !== i) i.value = String(st.zicht);
      $('.pg-tekstknop', balk).textContent = T(!p.punten ? 'pg.balk.leg' : tel() ? 'pg.balk.verleg' : 'pg.balk.beter');
    }
    onder();
  }
  /** De zin onder de tekening terwijl je overtrekt; null als de motor zelf iets te zeggen heeft. */
  const uitleg = () => (opTafel() && st.aan && !tk.st.kies && !tk.st.wapen && !tk.bezig() ? T('pg.uitleg') : null);
  /** Nog nergens een plattegrond, en op deze etage nog geen kamer: dan vraagt Je huis of je er een hebt. */
  const vraagHem = () => mag && !Object.keys(lijst).length && tk.st.stand === 'kamers' && !Object.values(tk.vloer().ruimtes).some((r) => tk.naamVan(r));

  /* ---------- de dienst */
  async function haal() {
    try {
      const uit = await global.app.haal('api/plattegrond');
      lijst = uit?.etages ?? {};
      mag = true;
    } catch {
      mag = false;
    }
  }
  async function stuur(body) {
    const res = await global.app.deur('api/plattegrond', body).catch(() => null);
    const na = res?.ok ? await res.json().catch(() => null) : null;
    if (na?.etages) lijst = na.etages;
    return !!na?.etages;
  }

  /* ---------- een foto klein maken */
  /** Een plaatje als jpeg, hooguit MAX_PX groot, op wit: een doorzichtige achtergrond werd anders zwart. */
  function alsJpeg(bron, b, h) {
    const k = Math.min(1, MAX_PX / Math.max(b, h));
    const doek = document.createElement('canvas');
    doek.width = Math.max(20, Math.round(b * k));
    doek.height = Math.max(20, Math.round(h * k));
    const c = doek.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, doek.width, doek.height);
    c.drawImage(bron, 0, 0, doek.width, doek.height);
    return { beeld: doek.toDataURL('image/jpeg', 0.86).split(',')[1], b: doek.width, h: doek.height };
  }
  async function leesFoto(bestand) {
    const url = URL.createObjectURL(bestand);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return alsJpeg(img, img.naturalWidth, img.naturalHeight);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function gekozen(bestand) {
    const etage = tk.st.etage;
    toon('bezig');
    let foto = null;
    try {
      foto = await leesFoto(bestand);
    } catch {
      // Geen foto die deze browser kent.
    }
    if (!foto) return toon('kiezen', T('pg.fout.lezen'));
    if (!(await stuur({ etage, soort: 'foto', ...foto }))) return toon('kiezen', T('pg.fout.bewaren'));
    toon(null);
    if (tk.st.etage === etage) opPlek();
  }

  /* ---------- de kaart over de pagina */
  let terugNaar = null;
  function toon(kaart, fout = null) {
    if (kaart && !st.kaart) terugNaar = document.activeElement;
    st.kaart = kaart;
    st.fout = fout;
    const laag = $('#pg-kaart');
    laag.hidden = !kaart;
    if (kaart === 'wacht') wachtOpTelefoon();
    if (!kaart) {
      laag.innerHTML = '';
      terugNaar?.isConnected && terugNaar.focus();
      return bij();
    }
    const kop = { kiezen: 'pg.kies.kop', wacht: 'pg.wacht.kop', bezig: 'pg.bezig' }[kaart];
    const keus = (id, ik, w, eerst) => `<button type="button" class="pg-bron${eerst ? ' hoofd' : ''}" data-pg="${id}"><span class="ik">${IK[ik]}</span><b>${esc(T(`pg.kies.${w}`))}</b><span>${esc(T(`pg.kies.${w}Zin`))}</span></button>`;
    const kiezen = () => {
      const bestand = keus('bestand', 'bestand', 'bestand', tel());
      const camera = keus('camera', 'foto', 'maken', false);
      return `<p>${esc(T('pg.kies.zin'))}</p>${fout ? `<p class="pg-fout" role="alert">${esc(fout)}</p>` : ''}<div class="pg-bronnen${tel() ? '' : ' drie'}">${tel() ? '' : keus('telefoon', 'telefoon', 'telefoon', true)}${bestand}${camera}</div><p class="pg-slot">${IK.slot}<span>${esc(T('pg.kies.slot'))}</span></p>${lijst[tk.st.etage] ? `<button type="button" class="pg-weg" data-pg="weg">${esc(T('pg.weg'))}</button>` : ''}`;
    };
    const wacht = () => `<p>${esc(T('pg.wacht.zin'))}</p><ol class="pg-doen"><li>${esc(T('pg.wacht.een'))}</li><li>${esc(T('pg.wacht.twee'))}</li></ol><div class="pg-knoppen"><button type="button" data-pg="kiezen">${esc(T('pg.wacht.terug'))}</button></div>`;
    laag.innerHTML = `<div class="pg-venster" role="dialog" aria-modal="true" aria-labelledby="pg-kop"><button type="button" class="pg-sluit" data-pg="sluit" aria-label="${esc(T('kz.sluit'))}">×</button><h2 id="pg-kop" tabindex="-1">${esc(T(kop))}</h2>${kaart === 'kiezen' ? kiezen() : kaart === 'wacht' ? wacht() : ''}</div>`;
    $('#pg-kop').focus({ preventScroll: true });
  }
  /** De wand wacht tot de telefoon de plattegrond heeft neergelegd. */
  async function wachtOpTelefoon() {
    const stempel = () => JSON.stringify(Object.entries(lijst).filter(([, p]) => p.punten));
    const was = stempel();
    const had = lijst;
    while (st.kaart === 'wacht') {
      await new Promise((ok) => setTimeout(ok, 3000));
      if (st.kaart !== 'wacht' || document.hidden) continue;
      await haal();
      if (stempel() === was) continue;
      const nieuw = Object.keys(lijst).find((e) => lijst[e].punten && JSON.stringify(lijst[e]) !== JSON.stringify(had[e]) && tk.st.vloeren[e]);
      toon(null);
      st.aan = true;
      if (nieuw && nieuw !== tk.st.etage) tk.zetEtage(nieuw);
      else tk.ververs();
    }
  }

  /* ---------- de vier hoeken */
  let maat = { k: 1, x: 0, y: 0 };
  let gepakt = null;
  function opPlek() {
    const etage = tk.st.etage;
    if (!lijst[etage]) return;
    st.passen = { etage, punten: beginPunten(etage) };
    st.fout = null;
    const el = $('#pg-passen');
    const namen = ['pg.hoek.lv', 'pg.hoek.rv', 'pg.hoek.ra', 'pg.hoek.la'];
    el.innerHTML = `<section class="pg-foto" aria-label="${esc(T('pg.passen.foto'))}"><div class="pg-beeld"></div><svg></svg>${namen.map((n, i) => `<button type="button" class="pg-punt" data-i="${i}" aria-label="${esc(T('pg.passen.punt', { n: i + 1, hoek: T(n) }))}"><b>${i + 1}</b></button>`).join('')}<div class="pg-loep" hidden><div class="pg-beeld"></div></div></section>
      <aside class="glas pg-zij"><h2 tabindex="-1">${esc(T('pg.passen.kop'))}</h2><p>${esc(T(tel() ? 'pg.passen.zinTel' : 'pg.passen.zin'))}</p><p class="pg-fout" role="alert" hidden></p><div class="pg-klein"><div class="pg-kleinlaag"><div class="pg-beeld pg-inkt"></div></div><svg></svg></div><div class="pg-knoppen"><button type="button" class="hoofd" data-pg="past">${esc(T('pg.passen.past'))}</button><button type="button" data-pg="passen-weg">${esc(T(lijst[etage].punten ? 'daken.kk.annuleren' : 'w.later'))}</button></div></aside>`;
    el.hidden = false;
    document.body.classList.add('pg-passend');
    slepen($('.pg-foto', el));
    bij();
    requestAnimationFrame(() => {
      teken();
      $('.pg-zij h2', el).focus({ preventScroll: true });
    });
  }
  function passenDicht() {
    st.passen = null;
    gepakt = null;
    const el = $('#pg-passen');
    el.hidden = true;
    el.innerHTML = '';
    document.body.classList.remove('pg-passend');
    tk.pasAan();
    tk.ververs();
  }
  const pad = (punten) => `M${punten.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;
  const cijfer = (x, y, i, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0b78b8" stroke="#fff" stroke-width="1.5"/><text x="${x}" y="${y + r * 0.42}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${r * 1.25}" font-weight="700" fill="#fff">${i + 1}</text>`;
  function teken() {
    if (!st.passen) return;
    const { etage, punten } = st.passen;
    const B = lijst[etage];
    const el = $('#pg-passen .pg-foto');
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const onderrand = tel() ? 22 : 0;
    const k = Math.min(r.width / B.b, (r.height - onderrand) / B.h);
    maat = { k, x: (r.width - B.b * k) / 2, y: (r.height - onderrand - B.h * k) / 2 };
    const op = ([x, y]) => [maat.x + x * k, maat.y + y * k];
    const p = punten.map(op);
    const veld = $('.pg-beeld', el);
    vul(veld, etage);
    veld.style.transform = `translate(${maat.x}px, ${maat.y}px) scale(${k})`;
    // Je huis zoals SunArc het kent, over de plattegrond: vallen de muren samen, dan past het.
    const om = omtrek(etage);
    const hoeken = hoekenVan(om);
    const goed = bol(punten);
    const h = goed ? homografie(hoeken, punten) : null;
    const d = pad(h ? om.map((q) => op(pas(h, q))) : p);
    $('svg', el).innerHTML = `<path d="${d}" fill="rgb(11 120 184 / 0.1)" stroke="#fff" stroke-width="5"/><path d="${d}" fill="none" stroke="#0b78b8" stroke-width="2.5"/>`;
    $('[data-pg="past"]').disabled = !goed;
    el.querySelectorAll('.pg-punt').forEach((b, i) => {
      b.style.left = `${p[i][0]}px`;
      b.style.top = `${p[i][1]}px`;
      // Het cijfer staat aan de buitenkant van de hoek, zodat het de hoek vrij laat.
      const [links, boven] = [i === 0 || i === 3, i >= 2];
      Object.assign(b.firstElementChild.style, { left: links ? '-8px' : '42px', top: boven ? '-8px' : '42px' });
    });
    // De loep: wat onder je vinger ligt, groter en ernaast.
    const loep = $('.pg-loep', el);
    loep.hidden = gepakt == null;
    if (gepakt != null) {
      const Z = Math.max(k * 2.4, 0.6);
      const [x, y] = p[gepakt.i];
      const L = 148;
      const links = x > r.width / 2 ? x - L - 46 : x + 46;
      Object.assign(loep.style, { left: `${Math.max(8, Math.min(r.width - L - 8, links))}px`, top: `${Math.max(8, Math.min(r.height - L - 30, y - L / 2 - 36))}px` });
      const [bx, by] = punten[gepakt.i];
      vul(loep.firstElementChild, etage);
      loep.firstElementChild.style.transform = `translate(${70 - bx * Z}px, ${70 - by * Z}px) scale(${Z})`;
    }
    // Ernaast: je huis met de plattegrond eronder, zoals je straks overtrekt.
    const kl = $('#pg-passen .pg-klein');
    const kr = kl.getBoundingClientRect();
    const rand = tel() ? 18 : 34;
    const us = om.map((q) => q[0]);
    const vs = om.map((q) => q[1]);
    const [u0, v0] = [Math.min(...us), Math.min(...vs)];
    const [breed, diep] = [Math.max(...us) - u0, Math.max(...vs) - v0];
    const kk = Math.min((kr.width - 2 * rand) / breed, (kr.height - 2 * rand) / diep);
    const naar = ([u, v]) => [(kr.width - breed * kk) / 2 + (u - u0) * kk, (kr.height + diep * kk) / 2 - (v - v0) * kk];
    const inkt = $('.pg-beeld', kl);
    vul(inkt, etage);
    const hk = goed ? homografie(punten, hoeken.map(naar)) : null;
    inkt.style.visibility = hk ? '' : 'hidden';
    if (hk) inkt.style.transform = alsCss(hk);
    inkt.parentElement.style.clipPath = `polygon(${ruimer(om, 0.6).map(naar).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
    const uit = tel() ? 9 : 16;
    $('svg', kl).innerHTML = `<path d="${pad(om.map(naar))}" fill="none" stroke="#eef3f7" stroke-width="${tel() ? 2.5 : 4}"/>${hoeken.map((q, i) => {
      const [x, y] = naar(q);
      const [dx, dy] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][i];
      return cijfer(x + dx * uit * 0.7, y + dy * uit * 0.7, i, tel() ? 8 : 12);
    }).join('')}`;
  }
  function slepen(el) {
    const waar = (e) => {
      const r = el.getBoundingClientRect();
      return [(e.clientX - r.left - maat.x) / maat.k, (e.clientY - r.top - maat.y) / maat.k];
    };
    const zet = (i, [x, y]) => {
      const B = lijst[st.passen.etage];
      st.passen.punten[i] = [Math.max(0, Math.min(B.b, x)), Math.max(0, Math.min(B.h, y))];
      teken();
    };
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.pg-punt');
      if (!b || gepakt) return;
      const i = Number(b.dataset.i);
      const [x, y] = waar(e);
      // Waar je hem pakt maakt niet uit: hij springt niet naar je vinger.
      gepakt = { i, wie: e.pointerId, dx: st.passen.punten[i][0] - x, dy: st.passen.punten[i][1] - y };
      el.setPointerCapture(e.pointerId);
      b.focus({ preventScroll: true });
      teken();
      e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (gepakt?.wie !== e.pointerId) return;
      const [x, y] = waar(e);
      zet(gepakt.i, [x + gepakt.dx, y + gepakt.dy]);
    });
    const los = (e) => {
      if (gepakt?.wie !== e.pointerId) return;
      gepakt = null;
      teken();
    };
    el.addEventListener('pointerup', los);
    el.addEventListener('pointercancel', los);
    // Met de pijltjes kan het ook, een stapje per keer; met Shift een grote stap.
    el.addEventListener('keydown', (e) => {
      const b = e.target.closest('.pg-punt');
      const s = (e.shiftKey ? 20 : 2);
      const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (!b || !d) return;
      e.preventDefault();
      const i = Number(b.dataset.i);
      const [x, y] = st.passen.punten[i];
      zet(i, [x + d[0], y + d[1]]);
    });
  }
  let bezig = false;
  async function past() {
    if (bezig || !st.passen) return;
    bezig = true;
    const { etage, punten } = st.passen;
    const ok = await stuur({ etage, punten, hoeken: hoekenVan(omtrek(etage)) });
    bezig = false;
    if (!st.passen) return;
    if (!ok) {
      const p = $('#pg-passen .pg-fout');
      p.textContent = T('pg.fout.bewaren');
      p.hidden = false;
      return;
    }
    st.aan = true;
    onthoud();
    passenDicht();
    // Op de telefoon stond het blad nog in beeld: nu ga je overtrekken, dus de tekening.
    if (tel()) $('#tafel').scrollIntoView({ block: 'center' });
  }

  /* ---------- tikken */
  function tik(e) {
    const b = e.target.closest?.('[data-pg]');
    // Naast de kaart tikken sluit hem, behalve terwijl hij bezig is.
    if (!b) return void (e.target.id === 'pg-kaart' && st.kaart !== 'bezig' && toon(null));
    const w = b.dataset.pg;
    if (w === 'kiezen') toon('kiezen');
    else if (w === 'sluit') toon(null);
    else if (w === 'telefoon') toon('wacht');
    else if (w === 'bestand' || w === 'camera') $(w === 'camera' ? '#pg-camera' : '#pg-bestand').click();
    else if (w === 'weg') void stuur({ etage: tk.st.etage, weg: true }).then((ok) => (ok ? (toon(null), tk.ververs()) : toon('kiezen', T('pg.fout.bewaren'))));
    else if (w === 'passend') opPlek();
    else if (w === 'passen-weg') passenDicht();
    else if (w === 'past') void past();
    else if (w === 'oog') {
      st.aan = !st.aan;
      onthoud();
      tk.ververs();
    }
  }
  /** Eén keer bij het openen van Je huis. */
  async function start(t) {
    tk = t;
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="pg-licht" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0.6  0 0 0 0 0.86  0 0 0 0 1  -0.5 -0.9 -0.2 1.32 0"/></filter><filter id="pg-donker" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0.04  0 0 0 0 0.3  0 0 0 0 0.5  -0.5 -0.9 -0.2 1.32 0"/></filter></svg><input type="file" id="pg-bestand" accept="image/*" hidden><input type="file" id="pg-camera" accept="image/*" capture="environment" hidden>`);
    document.addEventListener('click', tik);
    for (const id of ['#pg-bestand', '#pg-camera']) {
      const veld = $(id);
      veld.addEventListener('change', () => {
        const f = veld.files?.[0];
        veld.value = '';
        if (f) void gekozen(f);
      });
    }
    $('#pg-balk').addEventListener('input', (e) => {
      st.zicht = Number(e.target.value);
      onthoud();
      onder();
    });
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !(st.kaart ?? st.passen) || st.kaart === 'bezig') return;
      if (st.kaart) toon(null);
      else passenDicht();
    });
    addEventListener('resize', () => requestAnimationFrame(() => (st.passen ? teken() : onder())));
    // De tekening schuift en zoomt: de plattegrond gaat mee.
    const vlak = $('#tekening [data-l="vlak"]');
    if (vlak) new MutationObserver(onder).observe(vlak, { childList: true });
    tk.op(bij);
    await haal();
    tk.ververs();
  }

  global.jehuisPlattegrond = { start, uitleg, vraagHem, IK, homografie, pas, hoekenVan, ruimer };
})(typeof window !== 'undefined' ? window : globalThis);
