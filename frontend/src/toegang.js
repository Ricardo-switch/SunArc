/*
 * App en bewoners (besluit 130 en 147, naam sinds 407): wie hier woont en wie jij bent,
 * de sleutel voor de assistent van Home Assistant, je gegevens, en welke
 * versie er draait. Bij je gegevens een back-up, terugzetten, het logboek voor
 * de analyse en opnieuw beginnen, alleen voor de hoofdgebruiker (besluit 151).
 * Een gast ziet alleen wie hij is en de versie.
 *
 * Inloggen is geen eigen deel meer (besluit 167): wie je bent staat bovenaan
 * Bewoners, met Uitloggen als de app niet via Home Assistant draait. Dit
 * scherm (volledig scherm) staat bij Functies, onder Weergave.
 */
'use strict';

const { $$, nl, esc, haal, deur } = app;

let sessie = null;
let gegevens = null;
let health = null;
let zon = null;
let bewoners = null;
let sleutel = null;
/** Waar de assistent van Home Assistant zijn vraag stelt (besluit 177). */
let vraagAdres = null;
/** De integratie in Home Assistant (besluit 184): of hij er staat, via de add-on of HACS, en welke versie geladen is. */
let integratie = null;
let integratieZin = '';
/** Wat /api/gegevens zegt (besluit 151): of je de hoofdgebruiker bent, het logboek, de back-ups. */
let opslag = null;
/** Wat er gevraagd wordt: null, 'opnieuw', of { backup, naam } om terug te zetten. */
let bevestig = null;
/** Een melding bij je gegevens, zoals "SunArc start opnieuw". */
let melding = null;

async function laadAlles() {
  const [s, g, h, z, b, k, o, i] = await Promise.allSettled([haal('api/sessie'), haal('api/export/info'), haal('api/versie'), haal('api/zon'), haal('api/bewoners'), fetch('api/sleutel', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)), haal('api/gegevens'), fetch('api/integratie', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null))]);
  if (o.status === 'fulfilled') opslag = o.value;
  if (i.status === 'fulfilled') integratie = i.value;
  if (s.status === 'fulfilled') sessie = s.value;
  if (b.status === 'fulfilled') bewoners = b.value;
  if (k.status === 'fulfilled') {
    sleutel = k.value?.sleutel ?? null;
    vraagAdres = k.value?.adres ?? null;
  }
  if (g.status === 'fulfilled') gegevens = g.value;
  if (h.status === 'fulfilled') health = h.value;
  if (z.status === 'fulfilled') zon = z.value;
  teken();
}

const isGast = () => bewoners?.ik?.soort === 'gast';

function delen() {
  const inlog = !sessie ? '…' : sessie.toegang === 'open' ? t('instellingen.geenInlog') : sessie.ingelogd ? `${sessie.naam ?? t('toegang.ingelogd')}${sessie.rol ? `, ${t(`toegang.rol.${sessie.rol}`)}` : ''}` : t('toegang.nietIngelogd');
  const namen = bewoners ? bewoners.bewoners.map((b) => b.naam).join(', ') || t('instellingen.nogNiemand') : '…';
  const versie = { id: 'versie', titel: t('over.versieKop'), zin: health?.nummer ? t('toegang.versieNieuw', { nummer: app.versieNummer(health) }) : '…', stand: health ? 'goed' : null };
  // Over deze app (besluit 245): dezelfde pagina als een tik op het logo.
  const over = { id: 'over', href: 'over.html', titel: t('over.kop'), zin: t('toegang.overZin'), stand: 'goed' };
  // Een gast (besluit 151): alleen wie hij is, de versie en over; instellingen veranderen kan hij niet.
  if (isGast()) return [{ id: 'bewoners', titel: t('jij.kop'), zin: inlog, stand: sessie ? 'goed' : null }, versie, over];
  return [
    // Bewoners opent meteen zijn eigen pagina (besluit 227): hier stond alleen een knop erheen.
    { id: 'bewoners', href: 'bewoners.html', titel: t('instellingen.bewoners'), zin: namen, stand: bewoners ? 'goed' : null },
    // De koppeling met Home Assistant, ook als hij klopt (besluit 407, eerst alleen als er iets nodig was, 227): het adres
    // en de sleutel blijven te vinden, bijvoorbeeld om de integratie opnieuw in te stellen.
    ...(sleutel ? [{ id: 'koppeling', titel: t('kp.deel'), zin: t(`kp.deelZin.${koppelen.stand(integratie)}`), stand: 'goed' }] : []),
    { id: 'gegevens', titel: t('w.jeGegevens'), zin: gegevens?.bestanden != null ? t('toegang.dagenBewaard', { n: gegevens.bestanden }) : '…', stand: gegevens ? 'goed' : null },
    versie,
    over,
  ];
}

/** Een zin met eigen HTML uit de teksten (<b>): wat erin komt, wordt ontsnapt. */
const metHtml = (sleutel, p = {}) => t(sleutel, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, esc(v)])));

/**
 * Wie je bent (besluit 167, eerst het deel Inloggen): je naam en wat je mag.
 * Uitloggen alleen als de app zelf om de inlog vraagt; via Home Assistant log
 * je daar uit.
 */
function wieVorm() {
  const s = sessie;
  if (!s) return '';
  if (s.toegang === 'open') return `<p class="klein geen-marge">${esc(t('toegang.open'))}</p>`;
  const rol = s.rol ? `, ${s.rol}` : '';
  // In de losse app (besluit 441) log je hier uit; in Home Assistant zelf doe je dat daar.
  if (s.toegang === 'ingress') return `<p class="klein geen-marge">${metHtml('toegang.viaHA', { naam: s.naam ?? '', rol })}</p>${app.losseApp() ? `<button type="button" class="knop" data-los-uitloggen style="align-self: start">${esc(t('toegang.uitloggen'))}</button>` : ''}`;
  const terug = encodeURIComponent(location.pathname);
  return s.ingelogd
    ? `<div class="knoppenrij" style="align-items: center"><p class="klein geen-marge" style="flex: 1">${metHtml('toegang.jeBent', { naam: s.naam ?? '', rol })}</p><button type="button" class="knop" data-uitloggen>${esc(t('toegang.uitloggen'))}</button></div>`
    : `<div class="knoppenrij" style="align-items: center"><p class="klein geen-marge" style="flex: 1">${esc(t('toegang.nietIngelogdZin'))}</p><a class="knop knop-licht" href="auth/login?terug=${terug}" style="display: inline-flex; align-items: center; text-decoration: none">${esc(t('w.inloggen'))}</a></div>`;
}

/** Bewoners (besluit 147): wie jij bent, kort wie hier woont, en de weg naar de pagina. */
function bewonersVorm() {
  const b = bewoners;
  if (isGast()) return `<h2 class="kop-2">${esc(t('jij.kop'))}</h2>${wieVorm()}<p class="mini geen-marge">${esc(t('toegang.gast'))}</p>`;
  if (!b) return `<h2 class="kop-2">${esc(t('instellingen.bewoners'))}</h2><p class="klein geen-marge">${esc(t('algemeen.laden'))}…</p>`;
  const rijen = b.bewoners.map((x) => `<div class="rij-b">${esc(x.naam)}${x.ik ? esc(t('toegang.jij')) : ''}<span>${esc(t(x.hoofd ? 'w.hoofdgebruiker2' : x.comfort === 'eigen' ? 'w.eigenComfort' : 'toegang.volgt'))}${x.thuis == null ? '' : esc(t(x.thuis ? 'toegang.thuis' : 'toegang.weg'))}</span></div>`).join('');
  return `<h2 class="kop-2">${esc(t('instellingen.bewoners'))}</h2>
    ${wieVorm()}
    <p class="mini geen-marge">${esc(t('toegang.rollen'))}</p>
    <p class="klein geen-marge">${esc(t('toegang.volgorde'))}</p>
    <div>${rijen || `<p class="klein geen-marge">${esc(t('toegang.nogNiemand'))}</p>`}</div>
    <a class="knop knop-licht" href="bewoners.html" style="align-self: start; display: inline-flex; align-items: center; text-decoration: none">${esc(t('toegang.naarBewoners'))}</a>`;
}

/**
 * De sleutel voor de assistent van Home Assistant (besluit 147), alleen voor
 * een beheerder. Sinds besluit 184 gaat het via de integratie SunArc:
 * met de add-on meldt die zich vanzelf; anders vul je hier het adres en de
 * sleutel in. Geen YAML meer. Dat adres en die sleutel zijn ingeklapt (2
 * november 2026): met de add-on heb je ze niet nodig.
 */
function assistentVorm() {
  // In de add-on zegt het stuk Koppelen (blok 2c) zelf wat de koppeling doet.
  const metKnop = integratie?.aanzetten && koppelen.stand(integratie) !== 'hacs';
  return `<h2 class="kop-2">${esc(koppelen.kop(integratie))}</h2>
    ${metKnop ? '' : `<p class="klein geen-marge">${esc(t('toegang.assistUitleg'))}</p>`}
    ${integratieVorm()}
    <details class="hacs"><summary class="klein">${esc(t('toegang.geenAddon'))}</summary>
      <p class="klein geen-marge">${esc(t('toegang.zonderAddon'))}</p>
      ${vraagAdres ? `<div class="sleutel" data-vraagadres>${esc(vraagAdres.replace(/\/api\/vraag$/, ''))}</div>` : ''}
      <div class="sleutel" data-sleutel>${esc(sleutel ?? '')}</div>
      <p class="mini geen-marge">${esc(t('toegang.deelNiet'))}</p>
    </details>`;
}

/**
 * De integratie neerzetten (besluit 184): via HACS, of voor wie dat niet heeft
 * met een knop; de add-on kopieert dan alleen custom_components/sunarc.
 * Home Assistant laadt hem na een herstart, en dat doe je zelf.
 */
/** De stappen in HACS, met het adres om te kopiëren. */
const hacsStappen = () => `<ol class="klein stappen">
    <li>${t('toegang.hacs.1')}</li>
    <li>${t('toegang.hacs.2')}</li>
    <li>${t('toegang.hacs.3')}<div class="sleutel">https://github.com/Ricardo-switch/SunArc</div></li>
    <li>${t('toegang.hacs.4')}</li>
  </ol>`;
const eenmalig = () => `<p class="mini geen-marge">${esc(t('toegang.eenmalig'))}</p>`;

/**
 * Of de integratie ook is toegevoegd: met alleen de bestanden
 * kan Assist SunArc nog niet vragen.
 */
function toegevoegdZin(i) {
  if (i.toegevoegd === true) return `<p class="klein geen-marge">${t('toegang.toegevoegd')}</p>`;
  if (i.toegevoegd !== false || !i.geladen) return '';
  return `<p class="klein geen-marge" style="color: var(--zon-t)">${esc(t('toegang.nietToegevoegd'))}</p>`;
}

/*
 * Koppelen met één knop (besluit 202, blok 2c): hetzelfde stuk als bij
 * Inrichten (koppelen.js). Zolang het loopt, kijkt de pagina elke twee tellen
 * waar het is. Hierheen gaat ook de melding in de bel.
 */
function koppelVorm(i) {
  koppelen.volg(i, (nu) => {
    integratie = nu ?? integratie;
    teken();
  });
  // "Dit doe je één keer" past alleen bij het eerste koppelen, niet bij bijwerken.
  return `${koppelen.inhoud(i)}${['toevoegen', 'fout'].includes(koppelen.stand(i)) ? eenmalig() : ''}`;
}

function integratieVorm() {
  const i = integratie;
  const zin = integratieZin ? `<p class="mini geen-marge" aria-live="polite">${esc(integratieZin)}</p>` : '';
  // Met één knop, in de add-on, ook als hij via HACS alleen nog toegevoegd moet worden (besluit 443), zolang hij nog niet werkt (of het net loopt).
  if (i?.aanzetten && !koppelen.klopt(i)) return koppelVorm(i);
  if (!i?.kan) return `<p class="klein geen-marge">${esc(t('toegang.viaHACS'))}</p>${hacsStappen()}${eenmalig()}`;
  if (i.staat === 'anders') return `<p class="klein geen-marge">${i.versie ? metHtml('toegang.staatHACSVersie', { versie: i.versie }) : t('toegang.staatHACS')}</p>${toegevoegdZin(i)}${zin}`;
  if (i.staat === 'nee') {
    return `<p class="klein geen-marge">${t('toegang.zonderHACS')}</p>
      <button type="button" class="knop knop-licht" data-integratie style="align-self: start">${esc(t('toegang.zetNeer'))}</button>${zin}
      <details class="hacs"><summary class="klein">${esc(t('toegang.hebHACS'))}</summary>${hacsStappen()}</details>${eenmalig()}`;
  }
  const herstart = i.geladen !== i.versie;
  return `<p class="klein geen-marge">${metHtml('toegang.staatAddon', { versie: i.versie ?? '?' })}</p>
    ${herstart ? `<p class="klein geen-marge" style="color: var(--zon-t)">${esc(t('toegang.herstart'))}</p>` : toegevoegdZin(i)}${zin}${eenmalig()}`;
}

const linkKnop = (href, tekst, extra = '') => `<a class="knop knop-licht" href="${href}" ${extra} style="align-self: start; display: inline-flex; align-items: center; text-decoration: none">${esc(tekst)}</a>`;
/** "smart-climate-back-up-2026-10-17-08-00-00.json" wordt een datum en tijd. */
function wanneerBackup(naam) {
  const m = /(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})/.exec(naam ?? '');
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])).toLocaleString(taal.locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false });
}

function gegevensVorm() {
  const g = gegevens;
  const mb = g?.bytes != null ? nl(g.bytes / 1_000_000, 0) : null;
  const nu = g?.bestanden != null ? t(mb ? 'toegang.nuDagenMb' : 'toegang.nuDagen', { n: g.bestanden, mb }) : '';
  const logboek = `<h2 class="kop-2">${esc(t('w.jeGegevens'))}</h2>
    <p class="klein geen-marge">${esc(t('toegang.gegevensZin', { nu }))}</p>
    <p class="mini geen-marge">${esc(t('toegang.nietsNaarBuiten'))}</p>`;
  if (melding) return `${logboek}<p class="klein geen-marge" data-melding>${esc(melding)}</p>`;
  if (!opslag) return logboek;
  if (!opslag.hoofd) return `${logboek}<p class="klein geen-marge">${esc(t('toegang.alleenHoofd'))}</p>`;

  if (bevestig === 'opnieuw') {
    return `${logboek}
      <h3 class="kop-3 geen-marge boven-8">${esc(t('toegang.opnieuwVraag'))}</h3>
      <p class="klein geen-marge">${esc([t('toegang.opnieuwWeg'), t(opslag.configWeg ? 'toegang.opnieuwInrichten' : 'toegang.configBlijft'), t('toegang.eerstBackup')].join(' '))}</p>
      <span class="fout" data-fout></span>
      <div class="knoppenrij"><button type="button" class="knop" data-toch-niet>${esc(t('ht.vorm.tochNiet'))}</button><button type="button" class="knop gevaar" data-ja-opnieuw>${esc(t('toegang.jaOpnieuw'))}</button></div>
      ${g?.bestanden ? `<p class="mini geen-marge boven-8">${esc(t('toegang.ookLogboekZin'))}</p>
      <button type="button" class="knop gevaar" data-ja-opnieuw data-ook-logboek style="align-self: start">${esc(t('toegang.ookLogboek'))}</button>` : ''}`;
  }
  if (bevestig?.backup) {
    const b = bevestig.backup;
    const wanneer = b.gemaakt ? new Date(b.gemaakt).toLocaleString(taal.locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : null;
    return `${logboek}
      <h3 class="kop-3 geen-marge boven-8">${esc(t('toegang.terugVraag'))}</h3>
      <p class="klein geen-marge">${esc(`${bevestig.naam}${wanneer ? t('toegang.gemaaktOp', { wanneer }) : ''}${b.app ? t('toegang.metVersie', { versie: b.app }) : ''}. ${t('toegang.terugZin')}`)}</p>
      <span class="fout" data-fout></span>
      <div class="knoppenrij"><button type="button" class="knop" data-toch-niet>${esc(t('ht.vorm.tochNiet'))}</button><button type="button" class="knop knop-licht" data-ja-terug>${esc(t('toegang.terugzetten'))}</button></div>`;
  }
  const laatste = wanneerBackup(opslag.backups?.[0]);
  return `${logboek}
    <h3 class="kop-3 geen-marge boven-8">${esc(t('toegang.backup'))}</h3>
    <p class="klein geen-marge">${esc(t('toegang.backupZin'))}${laatste ? ` ${esc(t('toegang.laatste', { wanneer: laatste }))}` : ''}</p>
    <div class="knoppenrij">${linkKnop('api/back-up', t('toegang.downloaden'), 'download')}<button type="button" class="knop" data-kies-backup>${esc(t('toegang.kiesBackup'))}</button></div>
    <input type="file" accept=".json,application/json" data-backup-bestand hidden>
    <span class="fout" data-fout></span>
    ${g?.bestanden ? `<h3 class="kop-3 geen-marge boven-8">${esc(t('toegang.logboek'))}</h3>
    <p class="klein geen-marge">${esc(t('toegang.logboekZin'))}</p>
    ${linkKnop('api/export', t('toegang.logboekDownloaden'), 'download')}` : ''}
    <h3 class="kop-3 geen-marge boven-8">${esc(t('toegang.opnieuw'))}</h3>
    <p class="klein geen-marge">${esc(t('toegang.opnieuwZin'))}</p>
    <button type="button" class="knop gevaar" data-opnieuw style="align-self: start">${esc(t('toegang.opnieuw'))}</button>`;
}

/**
 * Wacht tot SunArc weer antwoordt na opnieuw starten, en laadt dan de
 * pagina; zonder `naar` deze pagina opnieuw. Naar dezelfde pagina met een #
 * springen laadt niets: dan bleef "start opnieuw…" staan met de oude stand.
 */
async function wachtOpHerstart(naar) {
  const begin = Date.now();
  await new Promise((ok) => setTimeout(ok, 4000));
  while (Date.now() - begin < 120_000) {
    try {
      const r = await fetch('api/health', { cache: 'no-store' });
      if (r.ok) {
        if (naar) location.href = naar;
        else location.reload();
        return;
      }
    } catch {
      // Nog niet terug.
    }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  melding = t('toegang.nogNiet');
  teken();
}

/** Een bestand op dit apparaat bewaren, zoals de downloadknop doet. */
async function bewaarOpApparaat(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(t('toegang.backupMis'));
  const naam = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? 'smart-climate-back-up.json';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await r.blob());
  a.download = naam;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

async function stuurGegevens(pad, body) {
  const r = await fetch(pad, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const uit = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(uit.fout ? uit.fout.charAt(0).toUpperCase() + uit.fout.slice(1) : t('w.datLukteNiet'));
  return uit;
}

function zegFout(tekst) {
  $$('[data-fout]').forEach((el) => (el.textContent = tekst));
}

/** De versie en wat er nieuw is (besluit 131). */
/**
 * SunArc Link onder de versie van de app (besluit 443): een eigen teken, een eigen versie en of hij werkt.
 * Alleen voor de beheerder; weet Home Assistant het niet (het voorbeeldhuis), dan staat er niets.
 */
function linkRegel() {
  const i = integratie;
  if (sessie?.rol !== 'beheerder' || !i || (i.toegevoegd == null && i.versie == null && i.geladen == null)) return '';
  const s = koppelen.stand(i);
  const goed = koppelen.klopt(i);
  const nummer = i.geladen ?? i.versie;
  const stand = s === 'bezig' ? t('kb.bezig') : goed ? t(s === 'hacs' ? 'toegang.link.hacs' : 'toegang.link.werkt') : s === 'bijwerken' && i.versie ? t('toegang.link.nieuw', { nummer: i.versie }) : t('toegang.link.niet');
  const knop = goed ? '' : `<button type="button" class="knop knop-licht" data-meld-koppel>${esc(t(s === 'bezig' ? 'toegang.link.bekijk' : s === 'bijwerken' ? 'basis.versie.bijwerken' : 'kp.voegToe'))}</button>`;
  return `<div class="linkregel"><img src="kit/link.svg" alt=""><div><b>${esc(t('toegang.link.naam'))}</b><span>${nummer && i.toegevoegd !== false ? `${esc(t('toegang.versieNummer', { nummer }))} · ` : ''}<em class="${goed ? 'goed' : ''}">${esc(stand)}</em></span><small>${esc(t('toegang.link.wat'))}</small></div>${knop}</div>`;
}
/** Het blad van SunArc Link ging dicht, of het koppelen is klaar: dan klopt de regel weer. */
addEventListener('koppelstand', (e) => {
  integratie = /** @type {CustomEvent} */ (e).detail ?? integratie;
  teken();
});

function versieVorm() {
  const v = health;
  if (!v?.nummer) return `<h2 class="kop-2">${esc(t('over.versieKop'))}</h2><p class="klein geen-marge">${esc(t('toegang.onbekend'))}</p>`;
  const gebouwd = v.gebouwd ? taal.datum(v.gebouwd, { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const dag = (d) => taal.datum(`${d}T12:00:00`, { day: 'numeric', month: 'long' });
  // De nieuwste open, de rest ingeklapt, hooguit tien terug; per versie nieuw, beter en opgelost (besluit 133).
  const SOORTEN = ['nieuw', 'beter', 'opgelost'].map((k) => [k, t(`basis.versie.${k}`)]);
  const inhoud = (n) => SOORTEN.filter(([k]) => (n[k] ?? []).length).map(([k, naam]) => `<div class="soort ${k}"><span class="label">${esc(naam)}</span><ul>${n[k].map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`).join('');
  const kort = (n) => SOORTEN.filter(([k]) => (n[k] ?? []).length).map(([k, naam]) => t('toegang.telt', { n: n[k].length, soort: naam.toLowerCase() })).join(', ');
  const nieuw = (v.nieuw ?? []).slice(0, 10).map((n, i) => `<details class="nieuw"${i === 0 ? ' open' : ''}><summary><b>${esc(t('toegang.versieNummer', { nummer: n.versie }))}</b><span class="mini">${esc(dag(n.datum))}${i === 0 || !kort(n) ? '' : ` · ${esc(kort(n))}`}</span></summary>${inhoud(n)}</details>`).join('');
  const komt = t(v.installatie === 'add-on' ? 'toegang.addon' : 'toegang.server');
  // Zoeken naar updates en opnieuw starten (testerronde, november 2026): voor de beheerder.
  const addOn = v.installatie === 'add-on';
  const knoppen = sessie?.rol === 'beheerder'
    ? `<div style="display: flex; gap: 8px; flex-wrap: wrap">${addOn ? `<button type="button" class="knop" data-zoek-update>${esc(t('basis.versie.zoek'))}</button>` : ''}<button type="button" class="knop" data-herstart>${esc(t('basis.herstart'))}</button></div>
      <p class="mini geen-marge">${esc(t(addOn ? 'toegang.zoekZin' : 'toegang.herstartZin'))}</p>`
    : '';
  return `<h2 class="kop-2">${esc(t('toegang.versieNummer', { nummer: app.versieNummer(v) }))}</h2>
    <p class="klein geen-marge">${gebouwd ? `${esc(t('toegang.gebouwd', { datum: gebouwd }))} ` : ''}${esc(komt)}</p>
    ${knoppen}
    ${linkRegel()}
    <p class="klein geen-marge">${esc(t('over.steun'))}</p>
    <div style="display: flex; gap: 8px; flex-wrap: wrap">${app.koffieKnop()}<button type="button" class="knop" data-meld-probleem>${esc(t('melden.kop'))}</button></div>
    ${app.jouwMeldingen()}
    <details class="logboek" data-logboek><summary>${esc(t('toegang.logboekBekijken'))}</summary><p class="mini geen-marge boven-8 onder-8">${esc(t('toegang.logboekBekijkenZin'))}</p><pre data-logboek-tekst></pre></details>
    ${nieuw ? `<h3 class="kop-3 geen-marge boven-8">${esc(t('toegang.watNieuw'))}</h3>${nieuw}` : ''}
    <p class="mini geen-marge">${esc(t('toegang.bouw', { commit: v.commit }))}</p>`;
}

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, 0);
  const nu = groep.tekenDelen(delen());
  const vorm = { bewoners: bewonersVorm, koppeling: assistentVorm, gegevens: gegevensVorm, versie: versieVorm }[nu]?.() ?? '';
  $$('[data-vorm]').forEach((el) => (el.innerHTML = vorm));
  // Geen opsomming meer ernaast (besluit 344): dan is er ook geen knop Hulp.
  $$('[data-naast]').forEach((el) => (el.innerHTML = ''));
}
/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);
addEventListener('hashchange', teken);

app.start('instellingen');
/* Het logboek bij Versie: pas bij openen opgehaald. */
document.addEventListener('toggle', async (e) => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.matches('[data-logboek]') || !d.open) return;
  const pre = d.querySelector('[data-logboek-tekst]');
  let regels;
  try {
    regels = (await haal('api/logboek')).regels ?? [];
  } catch {
    regels = [];
  }
  pre.textContent = regels.length ? regels.map((r) => `${taal.datum(new Date(r.ms), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}  ${r.niveau === 'fout' ? '✕' : '!'}  ${r.tekst}`).join('\n') : t('toegang.logboekLeeg');
}, true);

document.addEventListener('click', async (e) => {
  const knop = e.target.closest('button');
  if (!knop) return;
  // Koppelen met één knop (besluit 202, blok 2c): alleen na deze tik herstart Home Assistant.
  if (knop.hasAttribute('data-koppel')) {
    knop.disabled = true;
    integratie = (await koppelen.start()) ?? integratie;
    teken();
    return;
  }
  // De integratie neerzetten (besluit 184).
  if (knop.hasAttribute('data-integratie')) {
    knop.disabled = true;
    integratieZin = t('toegang.neerzetten');
    teken();
    const res = await deur('api/integratie', {}).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok) {
      integratie = body;
      integratieZin = t('toegang.neergezet');
    } else integratieZin = t('jij.meld.lukteNiet', { fout: String(body?.fout ?? t('jij.meld.geenAntwoord')).replace(/\.$/, '') });
    teken();
    return;
  }
  try {
    if (knop.hasAttribute('data-uitloggen')) {
      await fetch('auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
      sessie = await haal('api/sessie').catch(() => sessie);
    } else if (knop.hasAttribute('data-kies-backup')) {
      document.querySelector('[data-backup-bestand]')?.click();
      return;
    } else if (knop.hasAttribute('data-opnieuw')) {
      bevestig = 'opnieuw';
    } else if (knop.hasAttribute('data-toch-niet')) {
      bevestig = null;
    } else if (knop.hasAttribute('data-ja-opnieuw')) {
      knop.disabled = true;
      // Eerst een back-up op dit apparaat (besluit 151); de dienst bewaart er zelf ook een.
      await bewaarOpApparaat('api/back-up');
      await stuurGegevens('api/opnieuw', { zeker: true, ...(knop.hasAttribute('data-ook-logboek') ? { logboeken: true } : {}) });
      bevestig = null;
      melding = t('toegang.allesWeg');
      teken();
      void wachtOpHerstart('thuis.html');
      return;
    } else if (knop.hasAttribute('data-ja-terug')) {
      knop.disabled = true;
      await stuurGegevens('api/back-up', bevestig.backup);
      bevestig = null;
      melding = t('toegang.staatTerug');
      teken();
      void wachtOpHerstart();
      return;
    } else {
      return;
    }
    teken();
  } catch (err) {
    knop.disabled = false;
    zegFout(err.message);
  }
});
document.addEventListener('change', async (e) => {
  const veld = e.target.closest('[data-backup-bestand]');
  if (!veld?.files?.[0]) return;
  const bestand = veld.files[0];
  try {
    const backup = JSON.parse(await bestand.text());
    if (backup?.soort !== 'smart-climate-back-up') throw new Error(t('toegang.geenBackup'));
    bevestig = { backup, naam: bestand.name };
    teken();
  } catch (err) {
    zegFout(err instanceof SyntaxError ? t('toegang.nietTeLezen') : err.message);
  }
});
void laadAlles();
