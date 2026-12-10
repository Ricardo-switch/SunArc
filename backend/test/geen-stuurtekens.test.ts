/*
 * Geen onzichtbare stuurtekens in de code (10 december 2026). Een `\b` in een
 * reguliere expressie werd twee keer een backspace (0x08) bij het bewerken,
 * waarna de regel nooit meer paste en niemand het zag: "429" werd niet als
 * "gebruik op" herkend, en een test bewaakte niets meer. Alleen tab, nieuwe
 * regel en regelterugloop horen in een tekstbestand.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const WORTEL = join(import.meta.dirname, '..', '..');
const MAPPEN = ['backend/src', 'backend/test', 'backend/tools', 'frontend/src', 'frontend/kit', 'custom_components', 'design/app2', 'addon', 'docs'];
const SOORT = /\.(ts|js|mjs|cjs|html|css|json|py|md|yaml)$/;

function bestanden(map: string): string[] {
  let uit: string[] = [];
  let namen: string[];
  try {
    namen = readdirSync(map);
  } catch {
    return uit;
  }
  for (const naam of namen) {
    if (naam === 'node_modules' || naam.startsWith('.')) continue;
    const pad = join(map, naam);
    const s = statSync(pad);
    if (s.isDirectory()) uit = uit.concat(bestanden(pad));
    else if (SOORT.test(naam)) uit.push(pad);
  }
  return uit;
}

describe('geen onzichtbare stuurtekens in de code', () => {
  it('heeft alleen tab, nieuwe regel en regelterugloop', () => {
    const fout: string[] = [];
    const los = ['DECISIONS.md', 'README.md', 'README.nl.md', 'CLAUDE.md'].map((n) => join(WORTEL, n)).filter((p) => {
      try {
        return statSync(p).isFile();
      } catch {
        return false;
      }
    });
    for (const pad of [...MAPPEN.flatMap((map) => bestanden(join(WORTEL, map))), ...los]) {
      {
        const regels = readFileSync(pad, 'utf8').split('\n');
        regels.forEach((r, i) => {
          if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(r)) fout.push(`${relative(WORTEL, pad)}:${i + 1}`);
        });
      }
    }
    expect(fout).toEqual([]);
  });
});
