/*
 * Een bestand veilig bewaren: eerst naast zijn plek schrijven, wachten tot de schijf het echt heeft, en dan omwisselen.
 *
 * Alleen omwisselen is niet genoeg. Valt de stroom van de NAS of de Pi uit vlak na het omwisselen, dan kan het
 * besturingssysteem de naam al op de nieuwe plek hebben gezet terwijl de inhoud nog niet op de schijf stond: na de
 * herstart is het bestand dan leeg. Daarom eerst de inhoud vastzetten (sync), dan omwisselen, en daarna ook de map
 * vastzetten, zodat de nieuwe naam de herstart overleeft.
 *
 * Wie bewaart, krijgt een fout als het niet lukt; het oude bestand blijft dan zoals het was.
 */

import { open, rename } from 'node:fs/promises';
import { dirname } from 'node:path';

type Inhoud = string | Uint8Array;

/** Schrijft de inhoud en wacht tot de schijf hem heeft. Nog niet omgewisseld: zie {@link bewaarVeilig}. */
export async function schrijfVast(pad: string, inhoud: Inhoud): Promise<void> {
  const bestand = await open(pad, 'w');
  try {
    await bestand.writeFile(inhoud);
    await bestand.sync();
  } finally {
    await bestand.close();
  }
}

/** Zet een map vast, zodat een nieuwe naam erin een stroomstoring overleeft. Windows kent dat niet voor mappen. */
export async function mapVast(map: string): Promise<void> {
  if (process.platform === 'win32') return;
  try {
    const m = await open(map, 'r');
    try {
      await m.sync();
    } finally {
      await m.close();
    }
  } catch {
    // Een schijf die het niet kan, bewaart het bestand gewoon; de inhoud zelf staat al vast.
  }
}

/**
 * Bewaart een bestand veilig: naast zijn plek schrijven en vastzetten, omwisselen, dan de map vastzetten.
 * `tijdelijk` is de naam naast het bestand, standaard `<pad>.nieuw`.
 */
export async function bewaarVeilig(pad: string, inhoud: Inhoud, tijdelijk = `${pad}.nieuw`): Promise<void> {
  await schrijfVast(tijdelijk, inhoud);
  await rename(tijdelijk, pad);
  await mapVast(dirname(pad));
}
