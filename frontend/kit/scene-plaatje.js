/*
 * Een plaatje bij een scène, door SunArc getekend uit zijn eigen kleuren (besluit 389, vervangt de plaatjes van Hue
 * uit besluit 100). Geen plaatjes van Philips Hue: SunArc tekent zelf, uit de kleuren die het van de scène onthoudt
 * (scene-colors.ts in de dienst), met de naam als zaadje. Dezelfde scène krijgt dus altijd hetzelfde plaatje, en een
 * eigen scène of een nieuwe uit de galerij van Hue krijgt er vanzelf een.
 *
 * Twee stijlen, de mengvorm: een scène die alleen wit zet, is een gloed, zachte vlekken licht zoals
 * lampen in een kamer; een scène met kleur een landschap, lucht met zon of maan boven drie heuvels.
 *
 * scenePlaatje.achtergrond(kleuren, naam, wit) geeft de CSS voor een knop; .svg het plaatje zelf.
 */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------ kleur */

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
  const meng = (a, b, t) => {
    const x = rgb(a);
    const y = rgb(b);
    return hex(x.map((v, i) => v + (y[i] - v) * t));
  };
  const licht = (c) => {
    const [r, g, b] = rgb(c).map((v) => v / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const donker = (c, t) => meng(c, '#0a1020', t);
  const lichter = (c, t) => meng(c, '#ffffff', t);
  const geldig = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

  /* ------------------------------------------------- zaadje uit de naam */

  function toeval(naam) {
    let a = 2166136261;
    for (const ch of naam) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
    a >>>= 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const tussen = (r, a, b) => a + (b - a) * r();

  /** Een heuvelrug als pad: een som van twee golven, over de hele breedte. */
  function rug(r, basis, hoogte) {
    const f1 = tussen(r, 0.02, 0.05);
    const f2 = tussen(r, 0.06, 0.11);
    const p1 = tussen(r, 0, 6.3);
    const p2 = tussen(r, 0, 6.3);
    let d = `M0 100 L0 ${basis}`;
    for (let x = 0; x <= 200; x += 5) {
      const y = basis - hoogte * (0.6 * Math.sin(x * f1 + p1) + 0.4 * Math.sin(x * f2 + p2));
      d += ` L${x} ${y.toFixed(1)}`;
    }
    return `${d} L200 100 Z`;
  }

  /* ----------------------------------------------------------- stijlen */

  /** Landschap: lucht in de kleuren van de scène, een zon of bij een donkere scène een maan met sterren, drie heuvels. */
  function landschap(k, r, gem) {
    const dag = gem > 0.72;
    const nacht = gem < 0.4;
    const opLicht = [...k].sort((a, b) => licht(a) - licht(b));
    const lichtst = opLicht[opLicht.length - 1];
    const top = nacht ? donker(opLicht[0], 0.7) : dag ? lichter(opLicht[0], 0.1) : donker(opLicht[0], 0.35);
    const mid = k[Math.floor(k.length / 2)];
    const horizon = lichter(lichtst, dag ? 0.55 : 0.3);
    const zx = tussen(r, 45, 155);
    const zy = nacht ? tussen(r, 22, 34) : tussen(r, 44, 56);
    const zr = nacht ? 9 : tussen(r, 13, 19);
    const sterren = nacht ? Array.from({ length: 14 }, () => `<circle cx="${tussen(r, 4, 196).toFixed(1)}" cy="${tussen(r, 4, 48).toFixed(1)}" r="${tussen(r, 0.4, 1.1).toFixed(2)}" fill="#fff" opacity="${tussen(r, 0.4, 0.9).toFixed(2)}"/>`).join('') : '';
    const lagen = [0, 1, 2]
      .map((i) => `<path d="${rug(r, 60 + i * 13, 5 + i * 2)}" fill="${donker(k[(i + 1) % k.length], (dag ? 0.15 : 0.3) + i * (dag ? 0.22 : 0.2))}"/>`)
      .join('');
    const hemel = nacht
      ? `<circle cx="${zx}" cy="${zy}" r="${zr}" fill="${lichter(lichtst, 0.7)}"/><circle cx="${zx + 4}" cy="${zy - 3}" r="${zr}" fill="${top}"/>`
      : `<circle cx="${zx}" cy="${zy}" r="${zr * 2.6}" fill="url(#gloed)"/><circle cx="${zx}" cy="${zy}" r="${zr}" fill="${lichter(lichtst, 0.6)}"/>`;
    return `<defs><linearGradient id="lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.55" stop-color="${mid}"/><stop offset="0.8" stop-color="${horizon}"/></linearGradient><radialGradient id="gloed"><stop offset="0" stop-color="${lichter(lichtst, 0.5)}" stop-opacity="0.85"/><stop offset="1" stop-color="${lichtst}" stop-opacity="0"/></radialGradient></defs><rect width="200" height="100" fill="url(#lucht)"/>${sterren}${hemel}${lagen}`;
  }

  /** Gloed: zachte vlekken licht in de kleuren, zoals lampen in een donkere kamer. */
  function gloed(k, r, gem) {
    const basis = donker(k[0], gem > 0.72 ? 0.55 : 0.78);
    const vlekken = Array.from({ length: 6 }, (_, i) => `<circle cx="${tussen(r, 10, 190).toFixed(0)}" cy="${tussen(r, 10, 90).toFixed(0)}" r="${tussen(r, 26, 48).toFixed(0)}" fill="${k[i % k.length]}" opacity="${tussen(r, 0.6, 0.95).toFixed(2)}"/>`).join('');
    const stippen = Array.from({ length: 9 }, (_, i) => `<circle cx="${tussen(r, 6, 194).toFixed(1)}" cy="${tussen(r, 6, 94).toFixed(1)}" r="${tussen(r, 2, 6).toFixed(1)}" fill="${lichter(k[i % k.length], 0.55)}" opacity="${tussen(r, 0.25, 0.6).toFixed(2)}"/>`).join('');
    return `<defs><filter id="zacht" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13"/></filter><filter id="wat" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter></defs><rect width="200" height="100" fill="${basis}"/><g filter="url(#zacht)">${vlekken}</g><g filter="url(#wat)">${stippen}</g>`;
  }

  /** Het plaatje als SVG. Zonder kleuren een rustige blauwe avond. */
  function svg(kleuren, naam, wit) {
    const lijst = (kleuren ?? []).filter(geldig).map((c) => c.toLowerCase());
    const k = lijst.length ? lijst : ['#3a4656', '#1d2633'];
    const gem = k.reduce((s, c) => s + licht(c), 0) / k.length;
    const r = toeval(`${wit ? 'gloed' : 'landschap'}:${String(naam ?? '').toLowerCase()}`);
    const binnen = wit ? gloed(k, r, gem) : landschap(k, r, gem);
    // Onderaan wat donkerder, zodat de witte naam ook op een lichte scène leesbaar is.
    const schaduw = `<defs><linearGradient id="onder" x1="0" y1="0" x2="0" y2="1"><stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${gem > 0.6 ? 0.5 : 0.3}"/></linearGradient></defs><rect width="200" height="100" fill="url(#onder)"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice">${binnen}${schaduw}</svg>`;
  }

  /** De CSS voor de achtergrond van een knop; onthouden, want de kamer tekent vaak opnieuw. */
  const onthouden = new Map();
  function achtergrond(kleuren, naam, wit) {
    const sleutel = `${wit ? 1 : 0}|${naam}|${(kleuren ?? []).join(',')}`;
    let css = onthouden.get(sleutel);
    if (!css) {
      css = `background-image: url('data:image/svg+xml,${encodeURIComponent(svg(kleuren, naam, wit))}')`;
      if (onthouden.size > 200) onthouden.clear();
      onthouden.set(sleutel, css);
    }
    return css;
  }

  global.scenePlaatje = { svg, achtergrond };
})(window);
