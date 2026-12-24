/*
 * SunArc als losse app, op het adres van Home Assistant.
 *
 * In de browser: eerst op het startscherm zetten. Daarna pas inloggen, in de
 * losse app zelf: op een iPhone heeft die een eigen geheugen, en wie in Safari
 * al inlogde moest het anders twee keer doen.
 *
 * Het inloggen is dat van Home Assistant (/auth/authorize): deze bladzijde ziet
 * nooit een wachtwoord. Met die inlog vraagt hij toegang tot SunArc, zoals het
 * paneel in de zijbalk dat doet, en houdt hij die toegang vast.
 */
'use strict';
{
  const BEWAARD = 'sunarc-inlog';
  const STAAT = 'sunarc-staat';
  const HIER = `${location.origin}/sunarc`;
  const KLANT = `${location.origin}/`;
  const NL = (navigator.language || 'nl').toLowerCase().startsWith('nl');
  const T = NL
    ? {
        zet: 'Zet SunArc op je telefoon', zetZin: 'Daarna open je hem met zijn eigen icoon.', zetKnop: 'Zet op je startscherm', hier: 'Gewoon hier openen',
        deel: 'Tik op <b>Deel</b>', begin: 'Kies <b>Zet op beginscherm</b>', open: 'Open SunArc en log in',
        menu: 'Tik op de drie puntjes van de browser', kies: 'Kies <b>Toevoegen aan startscherm</b>',
        klaar: 'SunArc staat op je startscherm', klaarZin: 'Open hem daar, en log één keer in.',
        in: 'Welkom', inZin: 'Log in met je gewone account van Home Assistant.', inKnop: 'Inloggen',
        even: 'Even verbinden…', weg: 'Geen verbinding met je huis', wegZin: 'SunArc probeert het vanzelf opnieuw.', opnieuw: 'Nu proberen',
        geen: 'SunArc is hier niet te openen', geenAddon: 'SunArc draait niet in deze Home Assistant.', geenMag: 'Je account mag SunArc niet openen.', uit: 'SunArc staat uit in Home Assistant.', ander: 'Met een ander account',
        https: 'Dit adres begint niet met https. Daarom kan SunArc hier niet als app op je telefoon.',
      }
    : {
        zet: 'Put SunArc on your phone', zetZin: 'After that, you open it with its own icon.', zetKnop: 'Add to home screen', hier: 'Just open it here',
        deel: 'Tap <b>Share</b>', begin: 'Choose <b>Add to Home Screen</b>', open: 'Open SunArc and log in',
        menu: 'Tap the browser’s three dots', kies: 'Choose <b>Add to Home screen</b>',
        klaar: 'SunArc is on your home screen', klaarZin: 'Open it there, and log in once.',
        in: 'Welcome', inZin: 'Log in with your regular Home Assistant account.', inKnop: 'Log in',
        even: 'Connecting…', weg: 'No connection to your home', wegZin: 'SunArc keeps trying.', opnieuw: 'Try now',
        geen: 'SunArc can’t be opened here', geenAddon: 'SunArc does not run in this Home Assistant.', geenMag: 'Your account may not open SunArc.', uit: 'SunArc is stopped in Home Assistant.', ander: 'With another account',
        https: 'This address does not start with https, so SunArc can’t be an app on your phone here.',
      };
  document.documentElement.lang = NL ? 'nl' : 'en';

  const $ = (id) => document.getElementById(id);
  const vak = /** @type {HTMLIFrameElement} */ ($('vak'));
  const los = () => matchMedia('(display-mode: standalone)').matches || /** @type {any} */ (navigator).standalone === true;
  const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------------------------------------------------------------- beeld */

  function toon({ kop, zin = '', stappen = null, hoofd = null, ander = null }) {
    vak.hidden = true;
    $('balk').hidden = true;
    $('start').hidden = false;
    $('kop').textContent = kop;
    $('zin').textContent = zin;
    $('stappen').hidden = !stappen;
    // Alleen onze eigen vaste zinnen, nooit iets van buiten.
    $('stappen').innerHTML = (stappen ?? []).map(([ik, z]) => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ik}</svg><span>${z}</span></li>`).join('');
    for (const [id, knop] of [['hoofd', hoofd], ['ander', ander]]) {
      const el = $(id);
      el.hidden = !knop;
      el.textContent = knop?.[0] ?? '';
      el.onclick = knop?.[1] ?? null;
    }
  }
  function balk(tekst) {
    $('balk').textContent = tekst ?? '';
    $('balk').hidden = !tekst;
  }

  /* ------------------------------------------------------------- inloggen */

  /** Alleen de sleutel om te vernieuwen wordt bewaard, zoals de app van Home Assistant in de browser dat ook doet. */
  const geheugen = {
    lees() {
      try {
        return localStorage.getItem(BEWAARD);
      } catch {
        return null;
      }
    },
    zet(v) {
      try {
        if (v) localStorage.setItem(BEWAARD, v);
        else localStorage.removeItem(BEWAARD);
      } catch {
        // Zonder opslag logt iemand de volgende keer opnieuw in.
      }
    },
  };
  let vernieuw = geheugen.lees();
  let toegang = { sleutel: '', tot: 0 };

  function naarInloggen() {
    const staat = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    // Niet sessionStorage: een losse app kan het inloggen in een ander venster openen.
    try {
      localStorage.setItem(STAAT, staat);
    } catch {
      // Dan klopt de staat straks niet, en vraagt hij het opnieuw.
    }
    location.assign(`/auth/authorize?${new URLSearchParams({ response_type: 'code', client_id: KLANT, redirect_uri: HIER, state: staat })}`);
  }
  class Uitgelogd extends Error {}
  async function vraagSleutel(velden) {
    const res = await fetch('/auth/token', { method: 'POST', body: new URLSearchParams({ client_id: KLANT, ...velden }) });
    if (res.status === 400 || res.status === 403) throw new Uitgelogd();
    if (!res.ok) throw new Error(`token ${res.status}`);
    const r = await res.json();
    toegang = { sleutel: r.access_token, tot: Date.now() + (r.expires_in - 60) * 1000 };
    if (r.refresh_token) geheugen.zet((vernieuw = r.refresh_token));
  }
  async function sleutel() {
    if (Date.now() > toegang.tot) await vraagSleutel({ grant_type: 'refresh_token', refresh_token: vernieuw ?? '' });
    return toegang.sleutel;
  }
  function uitloggen() {
    const oud = vernieuw;
    geheugen.zet((vernieuw = null));
    toegang = { sleutel: '', tot: 0 };
    lijn?.sluit();
    vak.removeAttribute('src');
    if (oud) void fetch('/auth/revoke', { method: 'POST', body: new URLSearchParams({ token: oud }) }).catch(() => {});
    welkom();
  }

  /* --------------------------------------------- de lijn met Home Assistant */

  let lijn = null;
  /** Eén verbinding. `vraag` geeft het antwoord, of de fout van Home Assistant. */
  async function verbind() {
    const s = await sleutel();
    const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/websocket`);
    const wacht = new Map();
    let nr = 0;
    return new Promise((klaar, mis) => {
      const trek = setTimeout(() => ws.close(), 15_000);
      const l = {
        open: true,
        vraag: (bericht) =>
          new Promise((ok, fout) => {
            if (ws.readyState !== 1) return fout(new Error('dicht'));
            const id = ++nr;
            const tijd = setTimeout(() => {
              wacht.delete(id);
              fout(new Error('geen antwoord'));
              ws.close();
            }, 15_000);
            wacht.set(id, { ok, fout, tijd });
            ws.send(JSON.stringify({ id, ...bericht }));
          }),
        sluit() {
          l.open = false;
          ws.close();
        },
      };
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: s }));
        else if (m.type === 'auth_invalid') {
          clearTimeout(trek);
          mis(new Uitgelogd());
        } else if (m.type === 'auth_ok') {
          clearTimeout(trek);
          klaar(l);
        } else if (m.type === 'result') {
          const w = wacht.get(m.id);
          if (!w) return;
          wacht.delete(m.id);
          clearTimeout(w.tijd);
          if (m.success) w.ok(m.result);
          else w.fout(Object.assign(new Error(m.error?.message ?? ''), { code: m.error?.code }));
        }
      };
      ws.onclose = () => {
        clearTimeout(trek);
        mis(new Error('dicht'));
        for (const w of wacht.values()) {
          clearTimeout(w.tijd);
          w.fout(new Error('dicht'));
        }
        wacht.clear();
        const was = l.open;
        l.open = false;
        if (was && lijn === l) straks();
      };
    });
  }

  /* --------------------------------------------------- de toegang tot SunArc */

  let slug = null;
  let sessie = null;
  /** De nieuwe opdracht van Home Assistant; kent hij die nog niet, dan zoals het vroeger ging. */
  async function nieuwOfOud(nieuw, oud) {
    try {
      return await lijn.vraag(nieuw);
    } catch (fout) {
      if (fout.code !== 'unknown_command') throw fout;
      return lijn.vraag({ type: 'supervisor/api', ...oud });
    }
  }
  async function nieuweSessie() {
    const r = await nieuwOfOud({ type: 'supervisor/ingress/session', slug }, { endpoint: '/ingress/session', method: 'post' });
    sessie = r.session;
    document.cookie = `ingress_session=${sessie};path=/api/hassio_ingress/;SameSite=Strict${location.protocol === 'https:' ? ';Secure' : ''}`;
    return sessie;
  }
  async function houVast() {
    if (!lijn?.open || !slug) return;
    try {
      if (!sessie) throw new Error();
      await nieuwOfOud({ type: 'supervisor/ingress/validate_session', session: sessie }, { endpoint: '/ingress/validate_session', method: 'post', data: { session: sessie } });
    } catch {
      if (lijn?.open) await nieuweSessie();
    }
  }
  /*
   * SunArc vraagt in Home Assistant zelf om nieuwe toegang als die verlopen is,
   * aan het element `home-assistant` van het venster eromheen. Dat is er hier
   * ook, en kan alleen dat ene.
   */
  const ha = document.createElement('home-assistant');
  ha.hidden = true;
  Object.assign(ha, {
    hass: {
      async callWS(b) {
        if (!/^supervisor\/(api|ingress\/(session|validate_session))$/.test(b.type)) throw new Error('dat kan de losse app niet');
        if (/validate_session$/.test(b.endpoint ?? b.type)) return houVast();
        if (/\/session$/.test(b.endpoint ?? b.type)) return { session: await nieuweSessie() };
        throw new Error('dat kan de losse app niet');
      },
    },
  });
  // De knop Uitloggen staat in SunArc zelf, bij App en bewoners.
  Object.assign(ha, { uitloggen: () => uitloggen() });
  document.body.append(ha);

  /* ------------------------------------------------------------------ gang */

  let poging = 0;
  let klok = 0;
  let bezig = false;
  function straks() {
    clearTimeout(klok);
    if (document.visibilityState !== 'visible') return;
    klok = setTimeout(() => void open(), Math.min(30_000, 1000 * 2 ** poging++));
  }
  async function open() {
    if (bezig) return;
    bezig = true;
    clearTimeout(klok);
    const eerst = !vak.src;
    if (eerst) toon({ kop: 'SunArc', zin: T.even });
    try {
      lijn = await verbind();
      ({ slug } = await lijn.vraag({ type: 'sunarc/losse_app' }));
      if (!slug) return toon({ kop: T.geen, zin: T.geenAddon });
      const info = await nieuwOfOud({ type: 'supervisor/ingress/info', slug }, { endpoint: `/addons/${slug}/info`, method: 'get' });
      if (info.state && info.state !== 'started') throw new Error('uit');
      await houVast();
      poging = 0;
      balk(null);
      if (eerst) vak.src = info.ingress_url;
      $('start').hidden = true;
      vak.hidden = false;
    } catch (fout) {
      lijn?.sluit();
      if (fout instanceof Uitgelogd) {
        geheugen.zet((vernieuw = null));
        return welkom();
      }
      if (fout.code === 'unauthorized') return toon({ kop: T.geen, zin: T.geenMag, ander: [T.ander, uitloggen] });
      const zin = fout.message === 'uit' ? T.uit : T.wegZin;
      if (eerst) toon({ kop: fout.message === 'uit' ? T.geen : T.weg, zin, hoofd: [T.opnieuw, () => void open()] });
      else balk(T.weg);
      straks();
    } finally {
      bezig = false;
    }
  }
  setInterval(() => document.visibilityState === 'visible' && void houVast().catch(() => {}), 60_000);
  function weerHier() {
    if (document.visibilityState !== 'visible' || !vernieuw || !vak.src) return;
    poging = 0;
    if (!lijn?.open) void open();
    else void houVast().catch(() => {});
  }
  document.addEventListener('visibilitychange', weerHier);
  addEventListener('online', weerHier);

  const welkom = () => toon({ kop: T.in, zin: T.inZin, hoofd: [T.inKnop, naarInloggen] });

  /* -------------------------------------------------------- op het startscherm */

  const DEEL = '<path d="M12 15V4M8.5 7L12 3.5 15.5 7"/><path d="M7 11H5.5v9h13v-9H17"/>';
  const PLUS = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>';
  const ZON = '<path d="M5 17a7 7 0 0 1 14 0M3 20h18M12 4v3M5 8l1.5 1.5M19 8l-1.5 1.5"/>';
  const PUNT = '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>';
  let aanbod = null;
  function installeren() {
    const hier = [T.hier, () => (vernieuw ? void open() : welkom())];
    if (!isSecureContext) return toon({ kop: 'SunArc', zin: T.https, hoofd: hier });
    toon({
      kop: T.zet,
      zin: T.zetZin,
      stappen: aanbod ? null : iPhone ? [[DEEL, T.deel], [PLUS, T.begin], [ZON, T.open]] : [[PUNT, T.menu], [PLUS, T.kies], [ZON, T.open]],
      hoofd: aanbod && [
        T.zetKnop,
        async () => {
          const a = aanbod;
          aanbod = null;
          a.prompt();
          if ((await a.userChoice).outcome !== 'accepted') installeren();
        },
      ],
      ander: hier,
    });
  }
  let kiest = false;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    aanbod = e;
    if (kiest) installeren();
  });
  addEventListener('appinstalled', () => toon({ kop: T.klaar, zin: T.klaarZin }));

  async function begin() {
    if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sunarc/sw.js', { scope: '/sunarc' }).catch(() => {});
    const v = new URLSearchParams(location.search);
    const code = v.get('code');
    if (code || v.has('error')) {
      let staat = null;
      try {
        staat = localStorage.getItem(STAAT);
        localStorage.removeItem(STAAT);
      } catch {
        // Zonder opslag: opnieuw.
      }
      history.replaceState(null, '', '/sunarc');
      if (!code || !staat || staat !== v.get('state')) return welkom();
      toon({ kop: 'SunArc', zin: T.even });
      try {
        await vraagSleutel({ grant_type: 'authorization_code', code });
      } catch {
        return welkom();
      }
      return open();
    }
    if (vernieuw) return open();
    if (los()) return welkom();
    kiest = true;
    installeren();
  }
  void begin();
}
