// Maakt de wand-achtergronden voor Wand-Stand-Kiezen (28 november 2026): de echte Thuis uit het voorbeeldhuis op een
// winterochtend (10:15) en -avond (22:40), zonder begroeting, kop en zin, met de nieuwe tekst in de stand-knop.
// Zelfde werkwijze als stand-achtergrond.mjs; de telefoon gebruikt de achtergronden daarvan (zonder knop).
// Gebruik: node design/app2/stand-kiezen-achtergrond.mjs (vanuit de repo, na npm run build in frontend).
import { fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..').replaceAll('\\', '/');
const require = createRequire(`${repo}/backend/package.json`);
const { chromium } = require('playwright');
const tsx = pathToFileURL(`${repo}/backend/node_modules/tsx/dist/esm/index.mjs`).href;
const env = { PATH: process.env.PATH, TZ: 'Europe/Amsterdam', HEMS_WEB_DIR: `${repo}/backend/web`, HEMS_VOORBEELD_TAAL: 'nl' };
// Per moment een eigen voorbeeldhuis dat meteen op die winterklok begint: de klok later verzetten haalt de
// zomer van het begin niet altijd weg.
function start(minuut) {
  const p = fork(`${repo}/backend/src/voorbeeld/start.ts`, [], { env: { ...env, HEMS_VOORBEELD_KLOK: `${minuut}:winter` }, execArgv: ['--import', tsx], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  return new Promise((ok) => p.on('message', (b) => b.klaar && ok({ p, poort: b.klaar })));
}
let poort;

/* De knop op de wand per stand; dezelfde woorden als `knop` in stand-kiezen.js. */
const PIL = {
  hand: ['ochtend', 'Dag', '2 met de hand', '#6ee7b7'],
  kies: ['avond', 'Nacht', 'tot 06:00', null],
  gekozen: ['avond', 'Dag', 'gekozen, tot 00:00', '#6fd3ff'],
  vakantie: ['avond', 'Vakantie', 'tot zo 6 dec, 18:00', '#8f86ff'],
};
const MOMENT = { ochtend: [615, '2026-11-08T10:15:00+01:00'], avond: [1360, '2026-11-08T22:40:00+01:00'] };

const browser = await chromium.launch();
const out = `${repo}/design/app2/screens`;
async function foto(moment, naam, pil) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam' });
  await ctx.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '1'));
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(MOMENT[moment][1]));
  await page.goto(`http://127.0.0.1:${poort}/thuis.html`);
  await page.waitForTimeout(3500);
  await page.evaluate((pil) => {
    for (const b of document.querySelectorAll('button')) if (b.textContent.trim() === 'Oké') b.click();
    for (const el of document.querySelectorAll('[data-groet], [data-kop], [data-zin]')) el.style.visibility = 'hidden';
    for (const el of document.querySelectorAll('[data-modus]')) {
      const [, stand, wat, kleur] = pil;
      const stip = kleur ? `<span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 9px; background: ${kleur}; box-shadow: 0 0 0 4px color-mix(in srgb, ${kleur} 22%, transparent)"></span>` : '';
      el.innerHTML = `${stip}<b>${stand}</b><span style="color: ${kleur ? `color-mix(in srgb, ${kleur} 70%, white)` : 'var(--zacht)'}; font-weight: 500">&nbsp;· ${wat}</span> <span aria-hidden="true" style="color: var(--gedempt)">▾</span>`;
    }
  }, pil);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/Stand-kiezen-achtergrond-${naam}.png`, animations: 'disabled' });
  console.log('ok', naam);
  await ctx.close();
}

for (const moment of ['ochtend', 'avond']) {
  const huis = await start(MOMENT[moment][0]);
  poort = huis.poort;
  for (const [naam, pil] of Object.entries(PIL)) if (pil[0] === moment) await foto(moment, naam, pil);
  huis.p.kill();
}
await browser.close();
process.exit(0);
