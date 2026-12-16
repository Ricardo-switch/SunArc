/**
 * De kaart is volledig: Architecture.md (en de Engelse versie) noemt elke map van het project, elke map van de dienst
 * en elke pagina van de app. Of wat er staat klopt, kan een test niet zien; wel of er iets nieuws bij kwam zonder dat
 * de kaart het weet. Zo liep de kaart eerder weken achter.
 */

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const wortel = fileURLToPath(new URL('../../', import.meta.url));
const lees = (naam: string) => readFileSync(join(wortel, naam), 'utf-8');

/** De mappen bovenaan die in git staan. */
function projectMappen(): string[] {
  try {
    return execFileSync('git', ['ls-tree', '-d', '--name-only', 'HEAD'], { cwd: wortel, encoding: 'utf-8' })
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
  } catch {
    // Zonder git (een uitgepakte kopie): wat er op de schijf staat, zonder wat nooit in git komt.
    const nooit = new Set(['node_modules', '.git', '.claude', 'config', 'logs']);
    return readdirSync(wortel).filter((n) => !nooit.has(n) && statSync(join(wortel, n)).isDirectory());
  }
}

const dienstMappen = readdirSync(join(wortel, 'backend/src')).filter((n) => statSync(join(wortel, 'backend/src', n)).isDirectory());
const paginas = readdirSync(join(wortel, 'frontend/src')).filter((n) => n.endsWith('.html'));

describe.each(['Architecture.md', 'Architecture.en.md'])('%s is een volledige kaart', (bestand) => {
  const tekst = lees(bestand);

  it('noemt elke map van het project', () => {
    expect(projectMappen().filter((m) => !tekst.includes(`${m}/`))).toEqual([]);
  });

  it('noemt elke map van de dienst', () => {
    expect(dienstMappen.filter((m) => !tekst.includes(`src/${m}/`))).toEqual([]);
  });

  it('noemt elke pagina van de app', () => {
    expect(paginas.filter((p) => !new RegExp(`\\b${p.replace('.', '\\.')}\\b`).test(tekst))).toEqual([]);
  });
});
