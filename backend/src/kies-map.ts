/*
 * Voor addon/run.sh: welke map deze add-on voor zijn gegevens neemt (besluit 384).
 *
 * Los van main.js, zodat het starten er niet op wacht dat de hele dienst laadt.
 * Op stdout alleen de map; waarom staat op stderr, in het logboek van de add-on.
 */

import { GEDEELD, mapVanDezeAddOn } from './start/logmap.js';

const token = process.env['SUPERVISOR_TOKEN'] ?? '';
const keuze = token ? await mapVanDezeAddOn(token) : { map: GEDEELD, waarom: 'geen add-on' };
console.error(`Map voor de gegevens: ${keuze.map} (${keuze.waarom})`);
console.log(keuze.map);
