/*
 * Meld een probleem (testerronde, november 2026): een klein blad met wat er
 * mis is, en bij een apparaat zijn gegevens (zonder namen of adressen, uit
 * `api/apparaat-gegevens`). "Verder op GitHub" opent het issueformulier
 * melding.yml, vooraf ingevuld. Elke melding krijgt een meldcode die alleen op
 * dit toestel bewaard wordt (`sc-meldingen`); staat die code na een update
 * bij een versie, dan zegt de app wat ermee gebeurde (basis.js).
 *
 * basis.js laadt dit bestand pas bij de eerste tik op een knop
 * `data-meld-probleem`, met `data-apparaat` en `data-naam` voor een apparaat.
 *
 * Je meldingen (besluit 409): het blad toont ook je eerdere meldingen, op de
 * wand naast het formulier en op de telefoon als tweede deel. Een opgeloste
 * melding vraagt of het nu werkt. Werkt nu zet een vaste zin op het klembord
 * om in het issue te plakken; een taak op GitHub sluit het issue dan. Werkt
 * nog niet heropent het op dezelfde manier. Een reactie op GitHub staat erbij.
 */
'use strict';

(function (global) {
  const { esc, haal } = global.app;
  const t = (k, p) => global.taal.t(k, p);
  const REPO = 'https://github.com/Ricardo-switch/SunArc';
  const OPSLAG = 'sc-meldingen';
  /** Langer dan dit wordt een adres te lang voor GitHub; dan gaan de gegevens via het klembord. */
  const MAX_URL = 7500;
  // Ik snap iets niet (besluit 325): met het stukje handleiding dat past, en de pagina en je huis erbij.
  const SOORTEN = ['fout', 'snap', 'apparaat', 'idee'];
  /** Zoveel tekens van de eerste regel staan hooguit in de titel; de hele tekst staat in de melding. */
  const TITEL_MAX = 60;
  /** De eerste regel kort, bij een heel woord afgebroken (besluit 419). */
  function kortTitel(tekst, max) {
    const t0 = tekst.trim();
    if (t0.length <= max) return t0;
    const stuk = t0.slice(0, max);
    const spatie = stuk.lastIndexOf(' ');
    return `${(spatie > max / 2 ? stuk.slice(0, spatie) : stuk).replace(/[\s,.;:–-]+$/, '')}…`;
  }
  /** Zoveel regels van het logboek gaan hooguit mee: de nieuwste. */
  const LOG_REGELS = 40;

  /** Het logboek als tekst: tijd, soort en wat de dienst schreef. */
  function logTekst(regels) {
    return (regels ?? []).slice(-LOG_REGELS).map((r) => `${new Date(r.ms).toISOString().slice(0, 19).replace('T', ' ')} ${r.niveau === 'fout' ? 'FOUT' : 'LET OP'} ${r.tekst}`).join('\n');
  }

  function meldingen() {
    try {
      const l = JSON.parse(global.localStorage.getItem(OPSLAG) ?? '[]');
      return Array.isArray(l) ? l : [];
    } catch {
      return [];
    }
  }
  function onthoud(m) {
    try {
      global.localStorage.setItem(OPSLAG, JSON.stringify([...meldingen(), m].slice(-50)));
    } catch {
      // Zonder opslag geen terugkoppeling; de melding zelf gaat wel.
    }
  }
  /** Een korte code zonder letters die op elkaar lijken: SA-7F3K. */
  function nieuweCode() {
    const tekens = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const r = global.crypto.getRandomValues(new Uint8Array(4));
    return `SA-${[...r].map((x) => tekens[x % tekens.length]).join('')}`;
  }

  let s = null;
  /** Of melden op pauze staat; null zolang de dienst het nog niet zei. */
  let pauze = null;

  async function open({ apparaat = null, naam = null, wat = '', soort = null, hulp = null, deel = null, werktNu = null } = {}) {
    // Is er iets te testen of een nieuwe reactie, dan opent de telefoon bij Je meldingen.
    const eerstJouw = werktNu || deel === 'jouw' || (deel == null && !apparaat && !soort && !wat && jouwTel() > 0);
    s = { deel: eerstJouw ? 'jouw' : 'nieuw', apparaat, naam, soort: SOORTEN.includes(soort) ? soort : apparaat ? 'apparaat' : 'fout', wat: wat ?? '', mee: !!apparaat, gegevens: null, log: [], metLog: true, code: nieuweCode(), klaar: false, klembord: false, hulp, huisMee: true, huis: null, past: [] };
    // De woordzoeker staat in hulp.js; die laadt erbij, net als het huis voor wat er meegaat.
    void global.app.laadHulp?.().then(() => zetPast(), () => {});
    if (s.soort === 'snap') void laadHuis().then(() => s?.soort === 'snap' && s.huisMee && teken());
    // Werkt nu meteen, zolang de tik nog vers is: het klembord vraagt erom.
    if (werktNu) await zegWerkt(werktNu);
    // Kijk bij GitHub, als dat langer dan een kwartier geleden is.
    void global.app.meldjes?.kijk(15 * 60_000);
    await laadErbij();
  }

  /** Een melding op dit toestel bijwerken. */
  function zetMelding(code, wijzig) {
    try {
      global.localStorage.setItem(OPSLAG, JSON.stringify(meldingen().map((x) => (x.code === code ? { ...x, ...wijzig } : x))));
    } catch {
      // Dan staat de vraag er de volgende keer nog.
    }
  }
  const teTesten = (m) => ['opgelost', 'instelling'].includes(m.uitkomst) && !m.bevestigd;
  const nieuweReactie = (m) => m.reactie != null && m.reactie.id !== m.reactieGezien;
  const issueAdres = (m) => (m.issue ? `${REPO}/issues/${m.issue}` : `${REPO}/issues?${new URLSearchParams({ q: `${m.code} is:issue` })}`);
  const standVan = (m) => t(`melden.stand.${global.app.meldjes?.stand(m) ?? m.bevestigd ?? m.uitkomst ?? (m.dicht ? 'geenreactie' : 'open')}`, { versie: m.versie ?? '' });

  /** Werkt nu: de zin voor het issue op het klembord; de melding is hier af. */
  async function zegWerkt(code) {
    const m = meldingen().find((x) => x.code === code);
    if (!m || !s) return;
    const zin = t('melden.plakZin', { versie: m.versie ?? s.versie?.nummer ?? '?', code });
    let klembord;
    try {
      await global.navigator.clipboard.writeText(zin);
      klembord = true;
    } catch {
      klembord = false;
    }
    zetMelding(code, { bevestigd: 'werkt', bevestigdMs: Date.now() });
    s.deel = 'jouw';
    s.plak = { code, zin, klembord };
    global.app.meldjes?.teller();
    teken();
  }

  /** Je meldingen: de laatste tien, met wat er te testen is en de reacties. */
  function jouwHtml(metKop = true) {
    const lijst = meldingen().slice(-10).reverse();
    const kop = (m) => `<span><b>${esc(m.code)}</b> ${esc(m.titel ?? '')}</span>`;
    const kaart = (m) => {
      if (s.plak?.code === m.code) {
        return `<li class="mj mj-plak">${kop(m)}<p class="klein geen-marge">${esc(t(s.plak.klembord ? 'melden.plakUitleg' : 'melden.vervolgZelf'))}</p>
          <p class="klein geen-marge mj-zin">${esc(s.plak.zin)}</p>
          <div class="knoppen"><a class="knop knop-licht" href="${esc(issueAdres(m))}" target="_blank" rel="noopener">${esc(t('melden.openIssue'))}</a></div></li>`;
      }
      if (teTesten(m)) {
        return `<li class="mj mj-testen">${kop(m)}<p class="klein geen-marge">${esc(t(`melden.uitkomst.${m.uitkomst}`, { code: m.code, versie: m.versie ?? '' }))} ${esc(t('melden.werktHet'))}</p>
          ${m.tekst ? `<p class="mini geen-marge">${esc(m.tekst)}</p>` : ''}
          <div class="knoppen"><button type="button" class="knop" data-meldnietgoed="${esc(m.code)}">${esc(t('melden.werktNiet'))}</button><button type="button" class="knop knop-licht" data-meldwerktnu="${esc(m.code)}">${esc(t('melden.werkt'))}</button></div></li>`;
      }
      const r = m.reactie;
      const nieuw = s.nieuw?.has(m.code);
      const reactie = r
        ? `<blockquote class="mj-citaat geen-marge"><span class="klein">${esc(r.tekst)}</span><span class="mini">${esc(t('melden.reactieVan', { van: r.van }))}</span></blockquote>
          <a class="knop knop-klein" href="${esc(issueAdres(m))}" target="_blank" rel="noopener">${esc(t('melden.antwoord'))}</a>`
        : '';
      return `<li class="mj${nieuw ? ' mj-reactie' : ''}">${kop(m)}<span class="mini">${nieuw ? `<i class="mj-stip" aria-hidden="true"></i>` : ''}${esc(standVan(m))}</span>${reactie}</li>`;
    };
    const aan = global.app.meldjes?.aan() ?? false;
    return `${metKop ? `<h3 class="kop-3 geen-marge">${esc(t('melden.jouw'))}</h3>` : ''}
      <ul class="mj-lijst">${lijst.map(kaart).join('')}</ul>
      <label class="mini" style="display: flex; gap: 8px; align-items: center"><input type="checkbox" data-meldreacties ${aan ? 'checked' : ''}>${esc(t('melden.reactiesKijk'))}</label>`;
  }

  /** Wat er te doen is bij Je meldingen, voor het getal op het tweede deel. */
  const jouwTel = () => meldingen().filter((m) => teTesten(m) || nieuweReactie(m)).length;

  /** Het huis zonder namen (besluit 325): per etage de soort kamers en de soort apparaten erin. */
  async function laadHuis() {
    if (!s || s.huis) return;
    const h = await haal('api/huis').catch(() => null);
    if (!s || !h) return;
    s.huis = (h.etages ?? []).map((e, i) => ({ etage: i, kamers: (e.ruimtes ?? []).map((r) => ({ soort: r.soort ?? r.buiten?.soort ?? null, apparaten: (r.apparaten ?? []).map((a) => a.soort) })) }));
  }

  /** Wat er bij Ik snap iets niet meegaat: de pagina, het stukje dat er stond, en het huis. */
  const pagina = () => `${global.location.pathname.split('/').pop() || 'thuis.html'}${global.location.hash}`;
  function snapGegevens() {
    return { pagina: pagina(), stukje: s.past[0]?.id ?? s.hulp ?? null, ...(s.huis ? { huis: s.huis } : {}) };
  }

  /**
   * Misschien bedoel je dit? (besluit 325 en 444): bij elke soort melding de stukken uit de handleiding die passen bij wat
   * je typt. Vaak kan het al, en dan hoeft de melding niet. Zonder tekst het stukje van het vraagteken.
   */
  function zetPast() {
    if (!s || s.vervolg || !global.hulp) return;
    const wat = (document.querySelector('[data-meldwat]')?.value ?? s.wat).trim();
    // Ik snap iets niet is een vraag: daar mag het stuk er eerder bij staan dan bij een fout of een idee.
    const gevonden = wat ? global.hulp.bedoel(wat, 6) : [];
    const eigen = wat || !s.hulp ? null : global.hulp.stukje(s.hulp);
    s.past = eigen ? [eigen] : gevonden.length || s.soort !== 'snap' ? gevonden : global.hulp.zoek(wat, 1);
    const vak = document.querySelector('[data-meldpast]');
    if (vak) vak.innerHTML = pastHtml();
  }
  function pastHtml() {
    const over = (s?.past ?? []).filter((x) => !s.weg?.has(x.id)).slice(0, 3);
    const p = over.find((x) => x.id === s.pastNu) ?? over[0];
    if (!p) return '';
    const ander = over.filter((x) => x !== p);
    return `<div class="meldpast" role="status"><span class="mini meldpast-kop">${esc(t('melden.pastKop'))}</span><b>${esc(p.kop)}</b><p class="klein geen-marge">${esc(p.tekst)}</p>
      <div class="meldpast-knoppen"><a class="knop" data-meldhielp href="${esc(p.href)}">${esc(p.naar)}</a><button type="button" class="knop" data-meldhielp>${esc(t('melden.hielp'))}</button><button type="button" class="knop" data-meldnietdit="${esc(p.id)}">${esc(t('melden.nietDit'))}</button></div>
      ${ander.length ? `<div class="meldpast-ander">${ander.map((x) => `<button type="button" data-meldander="${esc(x.id)}">${esc(x.kop)} ›</button>`).join('')}</div>` : ''}</div>`;
  }

  /**
   * Werkt nog niet: een melding die opgelost heette. De
   * tekst gaat naar het klembord en het issue opent, om daar te reageren;
   * GitHub kan een reactie niet vooraf invullen.
   */
  async function vervolg(code) {
    const m = meldingen().find((x) => x.code === code);
    if (!m) return;
    s = { deel: 'nieuw', vervolg: m, apparaat: m.apparaat ?? null, naam: m.naam ?? null, soort: m.soort ?? 'fout', wat: '', mee: !!m.apparaat, gegevens: null, log: [], metLog: true, code, klaar: false, klembord: false, tekst: '' };
    await laadErbij();
  }

  async function laadErbij() {
    const { apparaat } = s;
    // Een nieuwe melding wacht even op de dienst: staat melden op pauze, dan komt het blad om in te vullen niet eerst in beeld.
    if (s.vervolg || pauze != null) {
      s.pauze = !s.vervolg && pauze === true;
      teken();
    }
    const [g, v, l] = await Promise.all([apparaat ? haal(`api/apparaat-gegevens?id=${encodeURIComponent(apparaat)}`).catch(() => null) : null, haal('api/versie').catch(() => null), haal('api/logboek').catch(() => null)]);
    if (!s) return;
    s.gegevens = g;
    s.versie = v;
    pauze = v?.meldenPauze === true;
    s.pauze = !s.vervolg && pauze;
    s.log = Array.isArray(l?.regels) ? l.regels : [];
    teken();
  }

  function sluit() {
    s = null;
    document.querySelectorAll('[data-meldpop], [data-meldpop-achter]').forEach((el) => el.remove());
  }

  function teken() {
    const was = document.querySelector('[data-meldpop] textarea')?.value;
    if (was != null && s) s.wat = was;
    document.querySelectorAll('[data-meldpop], [data-meldpop-achter]').forEach((el) => el.remove());
    if (!s) return;
    const meeVak = s.apparaat ? `<label class="klein" style="display: flex; gap: 8px; align-items: center"><input type="checkbox" data-meldmee ${s.mee ? 'checked' : ''}>${esc(t('melden.mee', { naam: s.naam ?? '' }))}</label>
          ${s.mee && s.gegevens ? `<details class="klein"><summary>${esc(t('melden.bekijk'))}</summary><pre class="geen-marge boven-8" style="white-space: pre-wrap; font-size: 11.5px; max-height: 180px; overflow: auto">${esc(JSON.stringify(s.gegevens, null, 1))}</pre></details>` : ''}` : '';
    // Het logboek meesturen: wat er meegaat, staat eronder te lezen.
    // Ik snap iets niet: de pagina en het huis gaan mee, tenzij je het vinkje weghaalt (besluit 325).
    const huisVak = s.soort === 'snap' ? `<label class="klein" style="display: flex; gap: 8px; align-items: center"><input type="checkbox" data-meldhuis ${s.huisMee ? 'checked' : ''}><span><b>${esc(t('melden.meeKop'))}</b> ${esc(t('melden.meeHuis', { pagina: pagina() }))}</span></label>
          ${s.huisMee ? `<details class="klein"><summary>${esc(t('melden.bekijk'))}</summary><pre class="geen-marge boven-8" style="white-space: pre-wrap; font-size: 11.5px; max-height: 180px; overflow: auto">${esc(JSON.stringify(snapGegevens(), null, 1))}</pre></details>` : ''}` : '';
    const logVak = s.log.length ? `<label class="klein" style="display: flex; gap: 8px; align-items: center"><input type="checkbox" data-meldlog ${s.metLog ? 'checked' : ''}>${esc(t('melden.logMee', { n: Math.min(s.log.length, LOG_REGELS) }))}</label>
          ${s.metLog ? `<details class="klein"><summary>${esc(t('melden.bekijk'))}</summary><pre class="geen-marge boven-8" style="white-space: pre-wrap; font-size: 11.5px; max-height: 180px; overflow: auto">${esc(logTekst(s.log))}</pre></details>` : ''}` : '';
    // Melden op pauze: waarom, een dankwoord en wanneer het weer kan. Reageren op een eerdere melding (Werkt nog niet) blijft.
    const inhoud = s.pauze
      ? `<h2 class="kop-2 geen-marge" id="meldkop">${esc(t('melden.pauze.kop'))}</h2>
        <p class="klein geen-marge">${esc(t('melden.pauze.waarom'))}</p>
        <p class="klein geen-marge">${esc(t('melden.pauze.dank'))}</p>
        <p class="klein geen-marge">${esc(t('melden.pauze.januari'))}</p>
        <div class="knoppen"><button type="button" class="knop knop-licht" data-meldpop-dicht>${esc(t('algemeen.oke'))}</button></div>`
      : s.vervolg && s.klaar
      ? `<h2 class="kop-2 geen-marge" id="meldkop">${esc(t('melden.vervolgKlaar'))}</h2>
        <p class="klein geen-marge">${esc(t(s.klembord ? 'melden.vervolgKlembord' : 'melden.vervolgZelf'))}</p>
        ${s.klembord ? '' : `<pre class="klein geen-marge" data-meldtekst style="white-space: pre-wrap; user-select: all; max-height: 200px; overflow: auto">${esc(s.tekst)}</pre>`}
        <div class="knoppen"><button type="button" class="knop knop-licht" data-meldpop-dicht>${esc(t('algemeen.oke'))}</button></div>`
      : s.vervolg
      ? `<h2 class="kop-2 geen-marge" id="meldkop">${esc(t('melden.werktNiet'))}</h2>
        <p class="klein geen-marge">${esc(t('melden.vervolgOver', { code: s.code, titel: s.vervolg.titel ?? '' }))}</p>
        <label class="veldnaam">${esc(t('melden.vervolgWat'))}<textarea class="invoer" data-meldwat rows="4" maxlength="2000" style="height: auto; padding: 10px 12px">${esc(s.wat)}</textarea></label>
        ${meeVak}
        ${logVak}
        <p class="mini geen-marge">${esc(t('melden.vervolgGithub'))}</p>
        <div class="knoppen"><button type="button" class="knop" data-meldpop-dicht>${esc(t('basis.versie.later'))}</button><button type="button" class="knop knop-licht" data-meldpop-stuur>${esc(t('melden.verder'))}</button></div>`
      : s.klaar
      ? `<h2 class="kop-2 geen-marge" id="meldkop">${esc(t('melden.bedankt'))}</h2>
        <p class="klein geen-marge">${esc(t('melden.bedanktZin', { code: s.code }))}</p>
        ${s.klembord ? `<p class="klein geen-marge">${esc(t('melden.klembord'))}</p>` : ''}
        <div class="knoppen"><button type="button" class="knop knop-licht" data-meldpop-dicht>${esc(t('algemeen.oke'))}</button></div>`
      : `<h2 class="kop-2 geen-marge" id="meldkop">${esc(t('melden.kop'))}</h2>
        <div class="keuzes" role="group" aria-label="${esc(t('melden.soort'))}">${SOORTEN.filter((k) => k !== 'apparaat' || s.apparaat).map((k) => `<button type="button" data-meldsoort="${k}" aria-pressed="${s.soort === k}">${esc(t(`melden.soort.${k}`))}</button>`).join('')}</div>
        <label class="veldnaam">${esc(t(s.soort === 'idee' ? 'melden.watIdee' : s.soort === 'snap' ? 'melden.watSnap' : 'melden.wat'))}<textarea class="invoer" data-meldwat rows="3" maxlength="2000" style="height: auto; padding: 10px 12px">${esc(s.wat)}</textarea></label>
        <div data-meldpast>${pastHtml()}</div>
        ${meeVak}
        ${huisVak}
        ${s.soort === 'snap' ? '' : logVak}
        <p class="mini geen-marge">${esc(t('melden.github', { code: s.code }))}</p>
        <div class="knoppen"><button type="button" class="knop" data-meldpop-dicht>${esc(t('basis.versie.later'))}</button><button type="button" class="knop knop-licht" data-meldpop-stuur>${esc(t('melden.verder'))}</button></div>`;
    // Je meldingen (besluit 409): op de wand naast het formulier, op de telefoon als tweede deel.
    let html = inhoud;
    let breed = false;
    const heeft = !s.vervolg && !s.klaar && meldingen().length > 0;
    if (heeft) {
      const knip = inhoud.indexOf('</h2>') + 5;
      const kopHtml = inhoud.slice(0, knip);
      const form = inhoud.slice(knip);
      if (global.app.telStand()) {
        const n = jouwTel();
        const wissel = `<div class="keuzes meldwissel" role="group">${['nieuw', 'jouw'].map((d) => `<button type="button" data-melddeel-kies="${d}" aria-pressed="${s.deel === d}">${esc(t(d === 'nieuw' ? 'melden.deelNieuw' : 'melden.jouw'))}${d === 'jouw' && n ? `<b class="meldtel">${n}</b>` : ''}</button>`).join('')}</div>`;
        html = `${kopHtml}${wissel}${s.deel === 'jouw' ? `${jouwHtml(false)}<div class="knoppen"><button type="button" class="knop" data-meldpop-dicht>${esc(t('algemeen.oke'))}</button></div>` : form}`;
      } else {
        breed = true;
        html = `${kopHtml}<div class="meld-twee"><div class="meld-nieuw"><h3 class="kop-3 geen-marge">${esc(t('melden.deelNieuw'))}</h3>${form}</div><div class="meld-jouw">${jouwHtml()}</div></div>`;
      }
    }
    document.body.insertAdjacentHTML('beforeend', `<div class="meldachter" data-meldpop-achter></div><div class="glas nieuwpop${breed ? ' meldbreed' : ''}" role="dialog" aria-modal="true" aria-labelledby="meldkop" data-meldpop>${html}</div>`);
    // Een nieuwe reactie is gezien zodra de lijst in beeld is; deze keer houdt hij nog zijn kleur.
    if (heeft && (breed || s.deel === 'jouw')) {
      const gezien = meldingen().filter(nieuweReactie);
      if (gezien.length) {
        s.nieuw = new Set([...(s.nieuw ?? []), ...gezien.map((m) => m.code)]);
        for (const m of gezien) zetMelding(m.code, { reactieGezien: m.reactie.id });
        global.app.meldjes?.teller();
        teken();
        return;
      }
    }
    if (s.deel === 'jouw') (document.querySelector('.mj-plak .knop, .mj-testen .knop-licht') ?? document.querySelector('[data-meldpop] .meld-jouw, [data-meldpop] .mj-lijst'))?.scrollIntoView?.({ block: 'nearest' });
    else (document.querySelector('[data-meldwat]') ?? document.querySelector('[data-meldpop] .knop-licht'))?.focus();
  }

  async function stuur() {
    s.wat = document.querySelector('[data-meldwat]')?.value.trim() ?? '';
    if (!s.wat) {
      document.querySelector('[data-meldwat]')?.focus();
      return;
    }
    if (s.vervolg) return stuurVervolg();
    const v = s.versie;
    if (s.soort === 'snap' && s.huisMee) await laadHuis();
    const gegevens = s.soort === 'snap' ? (s.huisMee ? JSON.stringify(snapGegevens(), null, 1) : '') : s.mee && s.gegevens ? JSON.stringify(s.gegevens, null, 1) : '';
    const titel = `${t(`melden.soort.${s.soort}`)}${s.naam && s.soort === 'apparaat' ? ` (${s.naam.slice(0, 30)})` : ''}: ${kortTitel(s.wat.split('\n')[0], TITEL_MAX)}`;
    // Het kanaal erbij (besluit 419): wie op beta meldt, hoort het als het op beta staat, wie op main meldt pas op main.
    const versie = v?.nummer ? `${v.nummer} ${v.beta ? 'beta' : 'main'} (${v.installatie ?? ''})` : '';
    const velden = {
      template: 'melding.yml',
      // De meldcode ook in de titel en de tekst (besluit 419): de GitHub-app op de telefoon slaat het formulier over.
      title: `${titel} · ${s.code}`,
      body: `${s.wat}\n\n### SunArc version · Versie\n\n${versie}\n\n### Report code · Meldcode\n\n${s.code}`,
      soort: t(`melden.soort.${s.soort}`),
      wat: s.wat,
      versie,
      waar: `${global.location.pathname.split('/').pop() || 'thuis.html'} · ${global.app.telStand() ? t('w.telefoon') : t('w.wand')} · ${global.taal.code}`,
      meldcode: s.code,
    };
    const log = s.soort !== 'snap' && s.metLog && s.log.length ? logTekst(s.log) : '';
    const adres = (extra) => `${REPO}/issues/new?${new URLSearchParams({ ...velden, ...extra })}`;
    let url = adres({ ...(gegevens ? { gegevens } : {}), ...(log ? { logboek: log } : {}) });
    if ((gegevens || log) && url.length > MAX_URL) {
      // Te lang voor een adres: de gegevens en het logboek op het klembord, en een zin in de vakken om ze te plakken.
      const samen = [gegevens ? `${t('melden.kopGegevens')}\n${gegevens}` : '', log ? `${t('melden.kopLogboek')}\n${log}` : ''].filter(Boolean).join('\n\n');
      try {
        await global.navigator.clipboard.writeText(samen);
        s.klembord = true;
      } catch {
        s.klembord = false;
      }
      url = adres({ ...(gegevens ? { gegevens: t('melden.plakHier') } : {}), ...(log ? { logboek: t('melden.plakHier') } : {}) });
    }
    global.open(url, '_blank', 'noopener');
    // Het apparaat erbij, zodat Werkt nog niet later verse gegevens kan meegeven.
    onthoud({ code: s.code, titel: titel.slice(0, 120), soort: s.soort, ms: Date.now(), ...(s.apparaat ? { apparaat: s.apparaat, naam: (s.naam ?? '').slice(0, 60) } : {}) });
    s.klaar = true;
    teken();
  }

  async function stuurVervolg() {
    const v = s.versie;
    const gegevens = s.mee && s.gegevens ? `\n\n\`\`\`json\n${JSON.stringify(s.gegevens, null, 1)}\n\`\`\`` : '';
    const log = s.metLog && s.log.length ? `\n\n${t('melden.kopLogboek')}\n\`\`\`\n${logTekst(s.log)}\n\`\`\`` : '';
    s.tekst = `${t('melden.vervolgRegel', { versie: v?.nummer ?? '?', code: s.code })}\n\n${s.wat}${gegevens}${log}`;
    try {
      await global.navigator.clipboard.writeText(s.tekst);
      s.klembord = true;
    } catch {
      s.klembord = false;
    }
    const m = s.vervolg;
    global.open(m.issue ? `${REPO}/issues/${m.issue}` : `${REPO}/issues?${new URLSearchParams({ q: `${s.code} is:issue` })}`, '_blank', 'noopener');
    try {
      global.localStorage.setItem(OPSLAG, JSON.stringify(meldingen().map((x) => (x.code === s.code ? { ...x, bevestigd: 'nietGoed', bevestigdMs: Date.now() } : x))));
    } catch {
      // Dan staat de knop er de volgende keer nog.
    }
    s.klaar = true;
    teken();
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-meldsoort], [data-meldpop-dicht], [data-meldpop-achter], [data-meldpop-stuur], [data-meldmee], [data-meldlog], [data-meldhuis], [data-meldhielp], [data-meldnietdit], [data-meldander], [data-meldwerktnu], [data-melddeel-kies], [data-meldreacties]');
    if (!el || !s) return;
    if (el.dataset.meldwerktnu) void zegWerkt(el.dataset.meldwerktnu);
    else if (el.dataset.melddeelKies) {
      s.deel = el.dataset.melddeelKies;
      teken();
    } else if (el.matches('[data-meldreacties]')) {
      global.app.meldjes?.zetAan(el.checked);
      if (el.checked) void global.app.meldjes?.kijk(0);
    } else if (el.dataset.meldsoort) {
      s.soort = el.dataset.meldsoort;
      teken();
      zetPast();
      if (s.soort === 'snap') {
        void laadHuis().then(() => s?.soort === 'snap' && s.huisMee && teken());
      }
    } else if (el.matches('[data-meldhielp]')) {
      // Dit helpt: er gaat niets weg.
      sluit();
    } else if (el.dataset.meldnietdit) {
      (s.weg ??= new Set()).add(el.dataset.meldnietdit);
      const vak = document.querySelector('[data-meldpast]');
      if (vak) vak.innerHTML = pastHtml();
    } else if (el.dataset.meldander) {
      s.pastNu = el.dataset.meldander;
      const vak = document.querySelector('[data-meldpast]');
      if (vak) vak.innerHTML = pastHtml();
    } else if (el.matches('[data-meldhuis]')) {
      s.huisMee = el.checked;
      teken();
    } else if (el.matches('[data-meldmee]')) {
      s.mee = el.checked;
      teken();
    } else if (el.matches('[data-meldlog]')) {
      s.metLog = el.checked;
      teken();
    } else if (el.matches('[data-meldpop-stuur]')) void stuur();
    else sluit();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && s) sluit();
  });
  // De woordzoeker onder wat je typt: even wachten tot je stopt.
  let pastWacht = null;
  document.addEventListener('input', (e) => {
    if (!s || !e.target.matches?.('[data-meldwat]')) return;
    clearTimeout(pastWacht);
    pastWacht = setTimeout(zetPast, 350);
  });

  // Nieuw van GitHub terwijl het blad open is: de lijst opnieuw.
  global.addEventListener('sc-mijn-meldingen', () => s && !s.vervolg && !s.klaar && teken());

  global.melden = { open, vervolg, meldingen };
})(window);
