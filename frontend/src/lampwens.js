/**
 * De lampschakelaar, voor elke pagina dezelfde: eerst volgde de schakelaar
 * niet meteen, dus tikte je twee keer.
 *
 * Eerst had Apparaten, een kamer, Favorieten op Thuis en het blad buiten elk
 * hun eigen versie: de schakelaar ging pas om als de hele pagina opnieuw
 * getekend was, na een vaste zes tellen sprong hij terug als de lamp traag
 * meldde, en niets hield een tweede tik tegen. Nu:
 *
 * - de schakelaar gaat om op het moment dat je tikt;
 * - een tweede tik op dezelfde schakelaar binnen RUST telt niet;
 * - hij houdt de nieuwe stand vast tot Home Assistant die doorgeeft, hooguit
 *   HOOGUIT; meldt de lamp zich dan nog niet, dan staat er weer wat Home
 *   Assistant zegt.
 *
 * Eén lijst voor de hele pagina: een lamp die je op Favorieten aanzet, staat
 * ook in de tekening en in het blad buiten meteen aan.
 */
(function (global) {
  const HOOGUIT = 10_000;
  const RUST = 800;

  /** Per lamp wat je koos en tot wanneer dat geldt. */
  const wensen = new Map();
  /** Per schakelaar (een lamp, of een groep lampen) wanneer je er het laatst op tikte. */
  const getikt = new Map();

  function geldig(id) {
    const w = wensen.get(id);
    if (!w) return null;
    if (Date.now() > w.tot) {
      wensen.delete(id);
      return null;
    }
    return w;
  }

  /**
   * Aan of uit zoals de schakelaar het laat zien. Met `haAan` de stand die
   * Home Assistant net doorgaf: is die gelijk aan wat je koos, dan is het
   * klaar. Zonder `haAan` (een stand die de pagina zelf al aanpaste) alleen
   * wat je koos.
   */
  function aan(id, haAan) {
    const w = geldig(id);
    if (!w) return haAan === true;
    if (haAan === w.aan) wensen.delete(id);
    return w.aan;
  }

  /** Wacht deze lamp nog op Home Assistant? */
  const wacht = (id) => geldig(id) !== null;

  /** Wat je koos zonder schakelaar (een schuif, een kleur, alles uit). */
  function zet(ids, waarde) {
    const tot = Date.now() + HOOGUIT;
    for (const id of ids) wensen.set(id, { aan: waarde, tot });
  }

  const sel = (id) => (global.CSS?.escape ? CSS.escape(id) : String(id).replace(/["\\]/g, '\\$&'));

  /** Zet de schakelaar zelf om, en elke andere voor dezelfde lamp op de pagina. */
  function zetKnop(knop, waarde) {
    if (knop.hasAttribute('aria-checked')) knop.setAttribute('aria-checked', String(waarde));
    if (knop.hasAttribute('aria-pressed')) knop.setAttribute('aria-pressed', String(waarde));
    knop.closest('.lamp')?.classList.toggle('aan', waarde);
  }
  function zetKnoppen(id, waarde) {
    const s = sel(id);
    document.querySelectorAll(`[data-lamp="${s}"], [data-schakel="${s}"], [data-bb-lamp="${s}"], [data-tegel="${s}"][data-soort="lamp"]`).forEach((k) => zetKnop(k, waarde));
  }

  /**
   * Een tik op een schakelaar. `ids` zijn de lampen die meegaan (één, of alle
   * lampen van een zone of kamer), `stuur` stuurt het naar de dienst en
   * `opnieuw` leest de pagina opnieuw. Geeft false als het een tweede tik was.
   */
  function schakel({ knop = null, ids, aan: waarde, sleutel = ids.join('|'), stuur, opnieuw = () => {} }) {
    const nu = Date.now();
    if (nu - (getikt.get(sleutel) ?? 0) < RUST) return false;
    getikt.set(sleutel, nu);
    zet(ids, waarde);
    if (knop) zetKnop(knop, waarde);
    for (const id of ids) zetKnoppen(id, waarde);
    void Promise.resolve()
      .then(stuur)
      .catch(() => null);
    // Home Assistant geeft een lamp meestal binnen een paar tellen door; de live-verbinding zegt het vaak eerder.
    for (const ms of [800, 2500, 6000]) setTimeout(() => void opnieuw(), ms);
    // Meldde hij zich niet: dan weer de stand van Home Assistant.
    setTimeout(() => {
      if (ids.some((id) => wensen.has(id))) void opnieuw();
    }, HOOGUIT + 100);
    return true;
  }

  global.lampWens = { aan, wacht, zet, schakel, HOOGUIT, RUST };
})(window);
