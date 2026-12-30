/*
 * De handleiding (besluit 444): alle stukken uitleg op één pagina, per hoofdstuk en met een zoekveld. De stukken zelf
 * staan bij hulp.js: het vraagteken op een pagina laat er één zien, en brengt je hierheen voor de rest.
 * `handleiding.html#zones` opent dat stuk.
 */
'use strict';

const { esc, $$ } = app;
const alle = hulp.PLEKKEN.flatMap((plek) => Object.keys(hulp.STUKJES).filter((id) => hulp.STUKJES[id].plek === plek).map((id) => hulp.stukje(id)));
const uitAdres = () => decodeURIComponent(location.hash.slice(1));
let nu = alle.find((s) => s.id === uitAdres()) ?? alle[0];
let zoek = '';

const knoppen = (s) => `<div class="hl-knoppen"><a class="knop" href="${esc(s.href)}">${esc(s.naar)} ›</a><a class="knop" href="assistent.html#hulp/${encodeURIComponent(s.id)}">${esc(t('hulp.vraagHuis'))}</a></div>`;
const deelNaam = (plek) => t(`hulp.plek.${plek}`);

function teken() {
  // Zoeken gaat over alle hoofdstukken heen, het beste stuk eerst.
  const gevonden = zoek ? hulp.zoek(zoek, 12).map((s) => alle.find((x) => x.id === s.id)) : null;
  if (gevonden?.length && !gevonden.includes(nu)) nu = gevonden[0];
  const niets = gevonden && !gevonden.length ? `<p class="hl-niets">${esc(t('hulp.niets'))}</p>` : null;
  const rij = (s) => `<button type="button" data-hl="${esc(s.id)}" aria-current="${s === nu}">${esc(s.kop)}</button>`;
  $$('[data-hl-lijst]').forEach((el) => {
    el.innerHTML = niets ?? (gevonden ? gevonden.map(rij).join('') : hulp.PLEKKEN.map((plek) => `<button type="button" class="hl-deel" data-hl-deel="${plek}" aria-current="${plek === nu.plek}">${esc(deelNaam(plek))}</button>`).join(''));
  });
  // Onder het stuk de onderwerpen van dit hoofdstuk, zodat alles op de wand past.
  const rest = gevonden ? '' : `<nav class="hl-rest" aria-label="${esc(deelNaam(nu.plek))}">${alle.filter((s) => s.plek === nu.plek).map(rij).join('')}</nav>`;
  $$('[data-hl-stuk]').forEach((el) => (el.innerHTML = `<small>${esc(deelNaam(nu.plek))}</small><h2 tabindex="-1">${esc(nu.kop)}</h2><p>${esc(nu.tekst)}</p>${knoppen(nu)}${rest}`));
  const open = uitAdres();
  const vouw = (s, i) => `<details id="stuk-${esc(s.id)}" ${s.id === open || (gevonden && i === 0) ? 'open' : ''}><summary>${esc(s.kop)}</summary><p>${esc(s.tekst)}</p>${knoppen(s)}</details>`;
  $$('[data-hl-tel]').forEach((el) => {
    el.innerHTML = niets ?? (gevonden ? `<h2></h2>${gevonden.map(vouw).join('')}` : hulp.PLEKKEN.map((plek) => `<h2>${esc(deelNaam(plek))}</h2>${alle.filter((s) => s.plek === plek).map((s) => vouw(s, -1)).join('')}`).join(''));
  });
}

function kies(id) {
  const s = alle.find((x) => x.id === id);
  if (!s) return;
  nu = s;
  // Zo gaat Terug na een knop weer naar dit stuk.
  history.replaceState(null, '', `#${encodeURIComponent(id)}`);
  teken();
}

document.addEventListener('click', (e) => {
  const doel = /** @type {HTMLElement} */ (e.target);
  const stuk = /** @type {HTMLElement | null} */ (doel.closest('[data-hl]'));
  if (stuk) return kies(stuk.dataset.hl);
  const deel = /** @type {HTMLElement | null} */ (doel.closest('[data-hl-deel]'));
  if (deel) return kies(alle.find((s) => s.plek === deel.dataset.hlDeel)?.id);
  if (doel.closest('[data-hl-rond]')) rondleiding.start();
});
let wacht = 0;
document.addEventListener('input', (e) => {
  const veld = /** @type {HTMLInputElement} */ (e.target);
  if (!veld.matches('[data-hl-zoek]')) return;
  clearTimeout(wacht);
  wacht = setTimeout(() => {
    zoek = veld.value.trim();
    teken();
  }, 150);
});
addEventListener('hashchange', () => {
  nu = alle.find((s) => s.id === uitAdres()) ?? nu;
  teken();
  document.getElementById(`stuk-${uitAdres()}`)?.scrollIntoView({ block: 'start' });
});

app.start('handleiding');
teken();
if (app.telStand()) document.getElementById(`stuk-${uitAdres()}`)?.scrollIntoView({ block: 'start' });
