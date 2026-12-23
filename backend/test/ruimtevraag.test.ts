/**
 * De ruimte niet verstaan (besluit 434): de graden en de tijd staan goed in de
 * zin, dus vraagt de assistent alleen welke ruimte het is.
 */
import { describe, expect, it } from 'vitest';

import { ruimteVraag, type VraagRuimte } from '../src/web/ruimtevraag.js';

const TZ = 'Europe/Amsterdam';
const NU = Date.parse('2026-12-23T14:00:00+01:00');
const tuinhuis: VraagRuimte = { naam: 'Tuinhuis', opTijd: true };
const serre: VraagRuimte = { naam: 'Serre', opTijd: true };
const kamer: VraagRuimte = { naam: 'Woonkamer', opTijd: false };
const vraag = (zin: string, ruimtes = [tuinhuis, kamer], namen: string[] = ['Badkamer'], taal: 'nl' | 'en' = 'nl') => ruimteVraag(zin, ruimtes, namen, NU, TZ, taal);

describe('welke ruimte bedoel je', () => {
  it('stelt de enige ruimte voor die op een tijd klaar kan staan, met de hele zin achter Ja', () => {
    const v = vraag('Verwarm vanavond om 8 uur het thuinhoist tot 20 graden')!;
    expect(v.antwoord).toContain('Tuinhuis'.toLowerCase());
    expect(v.keuze).toHaveLength(2);
    expect(v.keuze[0]!.tekst).toMatch(/tuinhuis/i);
    expect(v.keuze[0]!.tekst).toContain('20');
    expect(v.keuze[0]!.tekst).toContain('20:00');
  });

  it('laat kiezen als het er meer zijn, en hooguit vier', () => {
    const v = vraag('Zorg dat het om 20 uur in de seren 21 graden is', [tuinhuis, serre, kamer])!;
    expect(v.keuze.map((k) => k.label)).toEqual(['Tuinhuis', 'Serre']);
    const veel = Array.from({ length: 7 }, (_, i) => ({ naam: `Ruimte ${i}`, opTijd: true }));
    expect(vraag('Verwarm het duinhuis om 20 uur tot 21 graden', veel)!.keuze).toHaveLength(4);
  });

  it('vraagt niets als de ruimte er gewoon staat, of als het ergens anders over gaat', () => {
    expect(vraag('Verwarm het tuinhuis om 20 uur tot 21 graden')).toBeNull();
    expect(vraag('Zet de badkamer op 21 graden')).toBeNull();
    expect(vraag('Het is buiten 18 graden')).toBeNull();
    expect(vraag('Zet de boiler op 21 graden')).toBeNull();
    expect(vraag('Zet de lamp aan')).toBeNull();
    expect(vraag('Verwarm het duinhuis tot 60 graden')).toBeNull();
  });

  it('werkt ook in het Engels', () => {
    const v = vraag('Heat the garden hose to 20 degrees at 8 pm', [{ naam: 'Garden house', opTijd: true }], [], 'en')!;
    expect(v.keuze[0]!.tekst).toMatch(/garden house/i);
    expect(v.keuze[0]!.tekst).toContain('20');
  });
});
