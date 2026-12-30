/** Een geplande taak aanpassen met een zin (besluit 445): wat er in de zin verandert, en zinnen die ergens anders over gaan. */
import { describe, expect, it } from 'vitest';

import { leesWelke, leesWijziging, nieuwVenster, tijdenRecht } from '../src/web/aanpaszin.js';

const TZ = 'Europe/Amsterdam';
// Woensdag 23 december 2026, twee uur 's middags in huis; klaar om 16:00.
const NU = Date.UTC(2026, 11, 23, 13, 0);
const VIER = Date.UTC(2026, 11, 23, 15, 0);
const UUR = 3_600_000;
const klok = (ms: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));

function pas(zin: string, gevraagdMs: number | null = null): string | null {
  const oud = { beginMs: VIER, eindMs: gevraagdMs == null ? VIER + 3 * UUR : Math.min(gevraagdMs, VIER + 6 * UUR), gevraagdMs };
  const w = leesWijziging(tijdenRecht(zin), { ...oud, graden: true }, ['Tuinhuis'], NU, TZ, { latDeg: 52, lonDeg: 5 });
  if (!w) return null;
  if (w.voorbij) return 'voorbij';
  if (w.hoeLaat) return 'hoe laat';
  if (w.herhaal) return `steeds ${w.herhaal.soort}`;
  const v = nieuwVenster(oud, w, 6 * UUR);
  const doel = w.doelC ?? (w.graden != null ? 20 + w.graden : null);
  return `${klok(v.beginMs)} tot ${klok(v.eindMs)}${doel != null ? ` op ${doel}` : ''}`;
}

describe('een geplande taak aanpassen (besluit 445)', () => {
  it.each([
    ['het moet tot 00:00', '23 16:00 tot 23 22:00'],
    ['het moet tot 00 00', '23 16:00 tot 23 22:00'],
    ['tot middernacht', '23 16:00 tot 23 22:00'],
    ['nee hij moet tot 21:00 aan blijven', '23 16:00 tot 23 21:00'],
    ['tot tien uur', '23 16:00 tot 23 22:00'],
    ['zet hem om 20:00 uit', '23 16:00 tot 23 20:00'],
    ['verander de tijd naar 17:00', '23 17:00 tot 23 20:00'],
    ['verander de tijd naar 17 00', '23 17:00 tot 23 20:00'],
    ['de tijd naar 17', '23 17:00 tot 23 20:00'],
    ['maak er vijf uur van', '23 17:00 tot 23 20:00'],
    ['toch liever om half zes', '23 17:30 tot 23 20:30'],
    ['doe maar 17:00', '23 17:00 tot 23 20:00'],
    ['een half uur later', '23 16:30 tot 23 19:30'],
    ['kan het een uur eerder', '23 15:00 tot 23 18:00'],
    ['een kwartier later graag', '23 16:15 tot 23 19:15'],
    ['een uur langer', '23 16:00 tot 23 20:00'],
    ['mag het van 17:00 tot 23:00', '23 17:00 tot 23 23:00'],
    ['liever morgen', '24 16:00 tot 24 19:00'],
    ['verzet het naar morgen om 10:00', '24 10:00 tot 24 13:00'],
    ['niet vandaag maar zaterdag', '26 16:00 tot 26 19:00'],
    ['maak er 21 graden van', '23 16:00 tot 23 19:00 op 21'],
    ['toch 19,5 graden', '23 16:00 tot 23 19:00 op 19.5'],
    ['een graad warmer', '23 16:00 tot 23 19:00 op 21'],
    ['twee graden lager', '23 16:00 tot 23 19:00 op 18'],
    ['het tuinhuis moet tot 21:00 op 21 graden blijven', '23 16:00 tot 23 21:00 op 21'],
    ['make it 5 pm', '23 17:00 tot 23 20:00'],
    ['change the time to 17:00', '23 17:00 tot 23 20:00'],
    ['it should stay on until 9 pm', '23 16:00 tot 23 21:00'],
    ['half an hour later please', '23 16:30 tot 23 19:30'],
    ['make it 21 degrees', '23 16:00 tot 23 19:00 op 21'],
    ['rather tomorrow', '24 16:00 tot 24 19:00'],
    ['verander de tijd', 'hoe laat'],
    ['kan het ook later', 'hoe laat'],
    ['verander de tijd naar vandaag 13:00', 'voorbij'],
    ['doe dat elke dag', 'steeds dag'],
  ])('%s', (zin, uit) => expect(pas(zin)).toBe(uit));

  it('houdt het eind dat je zelf noemde', () => {
    expect(pas('verander de tijd naar 17:00', VIER + 8 * UUR)).toBe('23 17:00 tot 23 23:00');
    expect(pas('verander de tijd naar 18:00', VIER + 6 * UUR)).toBe('23 18:00 tot 23 22:00');
  });

  it.each(['hoe warm is het nu', 'zet de zolder op 21 graden', 'verander de nachttemperatuur naar 17 graden', 'doe de lamp in de keuken om 22:00 uit', 'wat voor weer wordt het morgen', 'dank je', 'nee', 'het is te warm', 'why did the heating start at 3', 'hoeveel zon komt er morgen', 'hoe laat gaat de zon onder'])('laat met rust: %s', (zin) => expect(pas(zin)).toBeNull());

  it('hoort welke je bedoelt', () => {
    expect(leesWelke('verander die van 16:00 naar 17:00')).toEqual({ klok: ['16:00'], rest: 'verander naar 17:00' });
    expect(leesWelke('verander het tuinhuis van vier uur naar vijf uur').klok).toEqual(['04:00', '16:00']);
    expect(leesWelke('het moet van 17:00 tot 23:00').klok).toEqual([]);
  });
});
