/** Bij `npm run build`: het verleden van het voorbeeldhuis naast de gebouwde code zetten (zie verleden.ts). */
import { writeFile } from 'node:fs/promises';
import { defaultStrategies } from '../index.js';
import { VERLEDEN_FILE, maakVerleden } from './verleden.js';

const begin = Date.now();
const bestand = await maakVerleden(defaultStrategies());
await writeFile(new URL(`./${VERLEDEN_FILE}`, import.meta.url), bestand);
console.log(`Voorbeeldhuis: het verleden gemaakt in ${((Date.now() - begin) / 1000).toFixed(1)} s, ${Math.round(bestand.length / 1024)} kB`);
