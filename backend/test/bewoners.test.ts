/**
 * Bewoners (besluit 147): erbij door één keer in te loggen, comfort per
 * bewoner, de hoofdgebruiker wisselen, en wie wat mag.
 */

import { describe, expect, it } from 'vitest';

import type { OccupancySource } from '../src/core/model.js';
import { exampleSite } from './site.js';
import { GEEN_BEWONERS, alleenGastenThuis, alsScherm, schermBedientAlleen, bronnenVanBewoners, bewonersView, vrijeAccounts, namenVoorExport, profielenVan, trackersUit, comfortVanBewoner, gastStand, herken, hoofdVan, leesActie, personenUit, profielenVoor, roepnaam, voerUit, wisselHoofd, type Bewoners } from '../src/web/bewoners.js';
import type { Comfort } from '../src/web/comfort.js';

const NU = Date.UTC(2026, 9, 16, 17, 0, 0);
const occupancy: OccupancySource[] = [
  { id: 'ricardo', ref: { adapter: 'homeassistant', id: 'person.ricardo_cornelissen' } },
  { id: 'noor', ref: { adapter: 'homeassistant', id: 'person.noor' } },
  { id: 'saskia', ref: { adapter: 'homeassistant', id: 'binary_sensor.saskia_thuis_gestabiliseerd' } },
];
const persoon = (entity_id: string, userId: string, naam: string) => ({ entity_id, state: 'home', attributes: { user_id: userId, friendly_name: naam }, last_changed: '', last_updated: '' });
const personen = personenUit([persoon('person.ricardo_cornelissen', 'u-ricardo', 'Ricardo Cornelissen'), persoon('person.noor', 'u-noor', 'Noor Cornelissen')]);
const comfort: Comfort = { versie: 1, kamers: { woonkamer: { modi: { dag: { heat: 20, cool: 25 } } } } };

/** Ricardo en Noor, in die volgorde. */
function tweeBewoners(): Bewoners {
  const r = herken(GEEN_BEWONERS, { userId: 'u-ricardo', naam: 'Ricardo Cornelissen' }, personen, occupancy, NU);
  if (r.soort !== 'bewoner') throw new Error('Ricardo hoort bewoner te worden');
  const s = herken(r.bewoners, { userId: 'u-noor', naam: 'Noor Cornelissen' }, personen, occupancy, NU);
  if (s.soort !== 'bewoner') throw new Error('Noor hoort bewoner te worden');
  return s.bewoners;
}

describe('de eerste inlog', () => {
  it('maakt van een account met een persoon een bewoner, met zijn aanwezigheid; de eerste is hoofdgebruiker', () => {
    const b = tweeBewoners();
    expect(b.volgorde).toEqual(['ricardo', 'noor']);
    expect(hoofdVan(b)?.naam).toBe('Ricardo');
    expect(b.bewoners['noor']).toMatchObject({ naam: 'Noor', haNaam: 'Noor Cornelissen', aanwezigheid: 'noor', comfort: 'volgt' });
    // Wie al bekend is, blijft wat hij was.
    expect(herken(b, { userId: 'u-noor', naam: 'Noor' }, personen, occupancy, NU)).toMatchObject({ soort: 'bewoner', nieuw: false });
  });

  it('maakt van een account zonder persoon een gast, die zelf alleen een scherm kan worden (besluit 151)', () => {
    const b = tweeBewoners();
    const r = herken(b, { userId: 'u-wand', naam: 'Wand' }, personen, occupancy, NU);
    if (r.soort !== 'gast') throw new Error('de wand hoort eerst gast te zijn');
    expect(r.bewoners.volgorde).toEqual(['ricardo', 'noor']);
    expect(r.bewoners.bewoners['wand']).toMatchObject({ gast: true, haUser: 'u-wand', aanwezigheid: null });
    // Daarna is hij bekend: geen nieuwe gast bij elke pagina.
    expect(herken(r.bewoners, { userId: 'u-wand', naam: 'Wand' }, personen, occupancy, NU)).toMatchObject({ soort: 'bewoner', nieuw: false });
    const wand = { userId: 'u-wand', naam: 'Wand', beheerder: false };
    const scherm = voerUit(r.bewoners, comfort, { actie: 'ik', soort: 'scherm', aanwezigheid: null }, wand, occupancy, [], NU);
    expect(scherm.ok && scherm.bewoners.volgorde).toEqual(['ricardo', 'noor']);
    expect(scherm.ok && scherm.bewoners.bewoners['wand']).toBeUndefined();
    expect(scherm.ok && herken(scherm.bewoners, { userId: 'u-wand', naam: 'Wand' }, personen, occupancy, NU).soort).toBe('scherm');
    // Zelf bewoner worden kan niet meer, ook niet als beheerder in Home Assistant.
    const saskia = herken(b, { userId: 'u-saskia', naam: 'Saskia de Vries' }, personen, occupancy, NU) as { soort: 'gast'; bewoners: Bewoners };
    expect(voerUit(saskia.bewoners, comfort, { actie: 'ik', soort: 'bewoner', aanwezigheid: 'saskia' }, { userId: 'u-saskia', naam: 'Saskia de Vries', beheerder: true }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(b, comfort, { actie: 'ik', soort: 'bewoner', aanwezigheid: 'saskia' }, { userId: 'u-saskia', naam: 'Saskia de Vries', beheerder: false }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
  });

  it('alleen de hoofdgebruiker maakt een gast bewoner, ook niet een beheerder in Home Assistant (besluit 151)', () => {
    const b = (herken(tweeBewoners(), { userId: 'u-saskia', naam: 'Saskia de Vries' }, personen, occupancy, NU) as { soort: 'gast'; bewoners: Bewoners }).bewoners;
    const beheerder = { userId: 'u-noor', naam: 'Noor', beheerder: true };
    expect(voerUit(b, comfort, { actie: 'gast', id: 'saskia', gast: false }, beheerder, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    const ricardo = { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false };
    const bewoner = voerUit(b, comfort, { actie: 'gast', id: 'saskia', gast: false }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(bewoner.bewoners.volgorde).toEqual(['ricardo', 'noor', 'saskia']);
    // En daarna kiest de hoofdgebruiker wat haar volgt.
    const thuis = voerUit(bewoner.bewoners, comfort, { actie: 'aanwezigheid', id: 'saskia', bron: 'saskia' }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(thuis.bewoners.bewoners['saskia']?.aanwezigheid).toBe('saskia');
    expect(bewonersView(b, { userId: 'u-ricardo', beheerder: false }, occupancy, () => undefined, null).ik).toMatchObject({ hoofd: true, magBeheren: true });
    expect(bewonersView(b, { userId: 'u-noor', beheerder: true }, occupancy, () => undefined, null).ik).toMatchObject({ hoofd: false, magBeheren: true });
  });

  it('laat het eerste account zonder persoon zelf kiezen: er is nog geen hoofdgebruiker', () => {
    expect(herken(GEEN_BEWONERS, { userId: 'u-saskia', naam: 'Saskia de Vries' }, personen, occupancy, NU).soort).toBe('vraag');
    const saskia = voerUit(GEEN_BEWONERS, comfort, { actie: 'ik', soort: 'bewoner', aanwezigheid: 'saskia' }, { userId: 'u-saskia', naam: 'Saskia de Vries', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(saskia.bewoners.volgorde).toEqual(['saskia']);
    expect(saskia.bewoners.bewoners['saskia']).toMatchObject({ naam: 'Saskia', aanwezigheid: 'saskia', comfort: 'volgt' });
  });

  it('noemt je bij je voornaam', () => {
    expect(roepnaam('Noor Cornelissen')).toBe('Noor');
    expect(roepnaam('  ')).toBe('Bewoner');
  });
});

describe('comfort per bewoner', () => {
  it('wie volgt, heeft geen eigen doelen; een eigen comfort komt als doelen per zone, met voorverwarmen zoals de dag', () => {
    const b = tweeBewoners();
    expect(profielenVoor(b, comfort, occupancy)).toEqual([
      { id: 'ricardo', name: 'Ricardo', occupancyIds: ['ricardo'], zones: {} },
      { id: 'noor', name: 'Noor', occupancyIds: ['noor'], zones: {} },
    ]);
    const eigen = voerUit(b, comfort, { actie: 'comfort', id: 'noor', comfort: 'eigen' }, { userId: 'u-noor', naam: 'Noor', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners; comfort: Comfort };
    const metZijn = { ...eigen.comfort, profielen: { noor: { woonkamer: { modi: { dag: { heat: 21, cool: 24 } } } } } };
    expect(profielenVoor(eigen.bewoners, metZijn, occupancy)[1]!.zones).toEqual({ woonkamer: { setpoints: { dag: { heat: 21, cool: 24 }, voorverwarmen: { heat: 21 } } } });
    // Voor het eerst eigen: een kopie van de hoofdgebruiker.
    expect(eigen.comfort.profielen?.['noor']).toEqual(comfort.kamers);
  });

  it('een eigen comfort met een kamer die niet meer meedoet, past toch in de regeling (besluit 149)', () => {
    // Noor koos "Eigen" en kreeg een kopie van het huis, met de zolder, die sindsdien uit de regeling ging.
    const b = tweeBewoners();
    const huis: Comfort = { versie: 1, kamers: { ...comfort.kamers, zolder: { modi: { dag: { heat: 18, cool: 23 } } } } };
    const eigen = voerUit(b, huis, { actie: 'comfort', id: 'noor', comfort: 'eigen' }, { userId: 'u-noor', naam: 'Noor', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners; comfort: Comfort };
    const profielen = profielenVoor(eigen.bewoners, eigen.comfort, occupancy, new Set(['woonkamer', 'badkamer']));
    expect(Object.keys(profielen[1]!.zones)).toEqual(['woonkamer']);
    // Bewaard blijft hij wel: komt de zolder terug, dan is Noor's zolder er ook weer.
    expect(eigen.comfort.profielen?.['noor']?.['zolder']).toBeDefined();
  });

  it('een andere hoofdgebruiker neemt zijn eigen comfort mee, en de oude het zijne', () => {
    const b = tweeBewoners();
    const met: Comfort = { ...comfort, profielen: { noor: { woonkamer: { modi: { dag: { heat: 21.5, cool: 24 } } } } } };
    const zijn = { ...b, bewoners: { ...b.bewoners, noor: { ...b.bewoners['noor']!, comfort: 'eigen' as const } } };
    const w = wisselHoofd(zijn, met, 'noor');
    expect(w.bewoners.volgorde).toEqual(['noor', 'ricardo']);
    expect(w.comfort?.kamers).toEqual(met.profielen!['noor']);
    expect(w.comfort?.profielen).toEqual({ ricardo: comfort.kamers });
  });
});

describe('wie wat mag', () => {
  it('aan jezelf alles, aan een ander alleen als hoofdgebruiker of beheerder', () => {
    const b = tweeBewoners();
    const noor = { userId: 'u-noor', naam: 'Noor', beheerder: false };
    const ricardo = { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false };
    expect(voerUit(b, comfort, { actie: 'naam', id: 'noor', naam: 'Shiri' }, noor, occupancy, [], NU).ok).toBe(true);
    expect(voerUit(b, comfort, { actie: 'naam', id: 'ricardo', naam: 'Rico' }, noor, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(b, comfort, { actie: 'volgorde', volgorde: ['noor', 'ricardo'] }, noor, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(b, comfort, { actie: 'volgorde', volgorde: ['noor', 'ricardo'] }, ricardo, occupancy, [], NU).ok).toBe(true);
    // De hoofdgebruiker gaat niet weg zolang er anderen zijn.
    expect(voerUit(b, comfort, { actie: 'weg', id: 'ricardo' }, ricardo, occupancy, [], NU)).toMatchObject({ ok: false, status: 400 });
    // Een aanwezigheid die al bij een ander hoort, kan niet.
    expect(voerUit(b, comfort, { actie: 'aanwezigheid', id: 'noor', bron: 'ricardo' }, noor, occupancy, [], NU)).toMatchObject({ ok: false, status: 400 });
  });

  it('"toch die van" onthoudt wie er nu thuis is', () => {
    const b = tweeBewoners();
    const uit = voerUit(b, comfort, { actie: 'vasthouden', id: 'ricardo' }, { userId: 'u-wand', naam: 'Wand', beheerder: false }, occupancy, ['noor'], NU) as { ok: true; bewoners: Bewoners };
    expect(uit.bewoners.vasthouden).toEqual({ id: 'ricardo', home: ['noor'], sindsMs: NU });
    expect(leesActie({ actie: 'vasthouden', id: null })).toEqual({ actie: 'vasthouden', id: null });
    expect(leesActie({ actie: 'iets' })).toBeNull();
  });
});

describe('wiens comfort je ziet', () => {
  it('jouw comfort, of dat van de hoofdgebruiker als je volgt; een ander aanpassen alleen als hoofdgebruiker', () => {
    const b = tweeBewoners();
    const noor = { userId: 'u-noor', beheerder: false };
    const ricardo = { userId: 'u-ricardo', beheerder: false };
    const zelf = comfortVanBewoner(exampleSite, comfort, b, noor, null);
    expect(zelf.view.van).toMatchObject({ id: 'noor', naam: 'Noor', hoofd: false, volgt: true, hoofdNaam: 'Ricardo', magAanpassen: true, bewoners: [] });
    expect(comfortVanBewoner(exampleSite, comfort, b, noor, 'ricardo').view.van).toMatchObject({ id: 'ricardo', hoofd: true, magAanpassen: false });
    const alsHoofd = comfortVanBewoner(exampleSite, comfort, b, ricardo, 'noor');
    expect(alsHoofd.view.van).toMatchObject({ id: 'noor', magAanpassen: true });
    expect(alsHoofd.view.van?.bewoners.map((x) => x.id)).toEqual(['ricardo', 'noor']);
    // Een eigen comfort laat de eigen doelen zien.
    const eigen = { ...b, bewoners: { ...b.bewoners, noor: { ...b.bewoners['noor']!, comfort: 'eigen' as const } } };
    const metZijn: Comfort = { ...comfort, profielen: { noor: { woonkamer: { modi: { dag: { heat: 22.5, cool: 26 } } } } } };
    const v = comfortVanBewoner(exampleSite, metZijn, eigen, noor, null).view;
    expect(v.van?.volgt).toBe(false);
    expect(v.kamers.find((k) => k.id === 'woonkamer')?.modi.dag).toEqual({ heat: 22.5, cool: 26 });
  });
});

describe('een scherm beheren (besluit 149)', () => {
  const metWand = () => {
    const uit = voerUit(tweeBewoners(), comfort, { actie: 'ik', soort: 'scherm', aanwezigheid: null }, { userId: 'u-wand', naam: 'Tablet hal', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    return uit.bewoners;
  };
  const ricardo = { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false };
  const noor = { userId: 'u-noor', naam: 'Noor', beheerder: false };

  it('krijgt een andere naam van de hoofdgebruiker, en houdt de naam uit Home Assistant', () => {
    const b = metWand();
    const uit = voerUit(b, comfort, leesActie({ actie: 'schermNaam', id: 'u-wand', naam: '  De wand ' })!, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(uit.bewoners.schermen['u-wand']).toMatchObject({ naam: 'De wand', haNaam: 'Tablet hal' });
    const v = bewonersView(uit.bewoners, ricardo, occupancy, () => undefined, null);
    expect(v.schermen).toEqual([{ id: 'u-wand', naam: 'De wand', haNaam: 'Tablet hal', sindsMs: NU, ik: false, opties: { volledig: null, luisteren: null } }]);
    // Een andere bewoner niet; het scherm zelf wel.
    expect(voerUit(b, comfort, { actie: 'schermNaam', id: 'u-wand', naam: 'Hal' }, noor, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(b, comfort, { actie: 'schermNaam', id: 'u-wand', naam: 'Hal' }, { userId: 'u-wand', naam: 'Tablet hal', beheerder: false }, occupancy, [], NU).ok).toBe(true);
    expect(voerUit(b, comfort, { actie: 'schermNaam', id: 'u-wand', naam: '   ' }, ricardo, occupancy, [], NU)).toMatchObject({ ok: false, status: 400 });
  });

  it('krijgt vanaf elk apparaat het hele scherm en luisteren (besluit 166)', () => {
    const b = metWand();
    const a = leesActie({ actie: 'schermOpties', id: 'u-wand', opties: { volledig: true } })!;
    const uit = voerUit(b, comfort, a, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    const twee = voerUit(uit.bewoners, comfort, leesActie({ actie: 'schermOpties', id: 'u-wand', opties: { luisteren: false } })!, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(bewonersView(twee.bewoners, ricardo, occupancy, () => undefined, null).schermen[0]!.opties).toEqual({ volledig: true, luisteren: false });
    expect(voerUit(b, comfort, a, noor, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(leesActie({ actie: 'schermOpties', id: 'u-wand', opties: { volledig: 'ja' } })).toBeNull();
    expect(leesActie({ actie: 'schermOpties', id: 'u-wand', opties: {} })).toBeNull();
  });

  it('weghalen: bij de volgende inlog is het weer een gast (besluit 151)', () => {
    const b = metWand();
    expect(voerUit(b, comfort, { actie: 'schermWeg', id: 'u-wand' }, noor, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    const uit = voerUit(b, comfort, { actie: 'schermWeg', id: 'u-wand' }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(uit.bewoners.schermen).toEqual({});
    expect(uit.bewoners.volgorde).toEqual(['ricardo', 'noor']);
    expect(herken(uit.bewoners, { userId: 'u-wand', naam: 'Tablet hal' }, personen, occupancy, NU).soort).toBe('gast');
    expect(voerUit(uit.bewoners, comfort, { actie: 'schermWeg', id: 'u-wand' }, ricardo, occupancy, [], NU)).toMatchObject({ ok: false, status: 404 });
  });
});

describe('een tablet met een persoon', () => {
  it('wordt een scherm en geen bewoner, en blijft dat bij een volgende inlog', () => {
    const b = tweeBewoners();
    const uit = voerUit(b, comfort, { actie: 'scherm' }, { userId: 'u-noor', naam: 'Noor', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(uit.bewoners.volgorde).toEqual(['ricardo']);
    expect(herken(uit.bewoners, { userId: 'u-noor', naam: 'Noor' }, personen, occupancy, NU).soort).toBe('scherm');
    // De hoofdgebruiker wordt geen scherm zolang er anderen zijn.
    expect(voerUit(b, comfort, { actie: 'scherm' }, { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false }, occupancy, [], NU)).toMatchObject({ ok: false, status: 400 });
  });

  it('die als gast binnenkwam, maakt de hoofdgebruiker alsnog een scherm (besluit 401)', () => {
    const ricardo = { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false };
    const r = herken(tweeBewoners(), { userId: 'u-tab', naam: 'Tablet hal' }, personen, occupancy, NU) as { soort: 'gast'; bewoners: Bewoners };
    expect(r.soort).toBe('gast');
    const id = Object.values(r.bewoners.bewoners).find((x) => x.haUser === 'u-tab')!.id;
    const hernoemd = (voerUit(r.bewoners, comfort, { actie: 'naam', id, naam: 'Hal' }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners }).bewoners;
    // Niet een beheerder of de gast zelf, en geen bewoner of iemand met alleen een tracker.
    expect(voerUit(hernoemd, comfort, { actie: 'gastScherm', id }, { userId: 'u-noor', naam: 'Noor', beheerder: true }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(hernoemd, comfort, { actie: 'gastScherm', id }, { userId: 'u-tab', naam: 'Tablet hal', beheerder: false }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(hernoemd, comfort, { actie: 'gastScherm', id: 'noor' }, ricardo, occupancy, [], NU)).toMatchObject({ ok: false, status: 404 });
    const metTracker = (voerUit(hernoemd, comfort, { actie: 'tracker', bron: 'saskia', naam: 'Saskia' }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners }).bewoners;
    expect(voerUit(metTracker, comfort, { actie: 'gastScherm', id: 'saskia' }, ricardo, occupancy, [], NU)).toMatchObject({ ok: false, status: 400 });
    // Het wordt een scherm met de gegeven naam, de gast is weg, en bij de volgende inlog blijft het een scherm.
    const uit = voerUit(hernoemd, comfort, { actie: 'gastScherm', id }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(uit.bewoners.bewoners[id]).toBeUndefined();
    expect(uit.bewoners.volgorde).toEqual(['ricardo', 'noor']);
    expect(uit.bewoners.schermen['u-tab']).toMatchObject({ haUser: 'u-tab', naam: 'Hal', haNaam: 'Tablet hal', sindsMs: NU });
    expect(herken(uit.bewoners, { userId: 'u-tab', naam: 'Tablet hal' }, personen, occupancy, NU).soort).toBe('scherm');
    expect(leesActie({ actie: 'gastScherm', id: 'a' })).toEqual({ actie: 'gastScherm', id: 'a' });
    expect(leesActie({ actie: 'gastScherm' })).toBeNull();
  });

  it('kiest de hoofdgebruiker uit de accounts van Home Assistant die SunArc nog niet kent (besluit 402)', () => {
    const ricardo = { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false };
    const b = alsScherm(tweeBewoners(), { userId: 'u-wand', naam: 'Wand' }, NU);
    const accounts = [
      { id: 'u-ricardo', name: 'Ricardo Cornelissen', is_active: true },
      { id: 'u-wand', name: 'Wand', is_active: true, local_only: true },
      { id: 'u-opa', name: 'Opa', is_active: true },
      { id: 'u-tab', name: ' ', username: 'tablet-keuken', is_active: true, local_only: true },
      { id: 'u-sup', name: 'Supervisor', is_active: true, system_generated: true },
      { id: 'u-oud', name: 'Oud', is_active: false },
    ];
    // Alleen wat nog vrij is, wie alleen lokaal inlogt bovenaan, en zonder naam de inlognaam.
    const vrij = vrijeAccounts(b, accounts);
    expect(vrij).toEqual([{ id: 'u-tab', naam: 'tablet-keuken', lokaal: true }, { id: 'u-opa', naam: 'Opa', lokaal: false }]);
    // Alleen de hoofdgebruiker ziet ze.
    expect(bewonersView(b, ricardo, occupancy, () => undefined, null, [], accounts).accounts.map((a) => a.id)).toEqual(['u-tab', 'u-opa']);
    expect(bewonersView(b, { userId: 'u-noor', beheerder: true }, occupancy, () => undefined, null, [], accounts).accounts).toEqual([]);
    // De dienst: alleen de hoofdgebruiker, en alleen een vrij account.
    expect(voerUit(b, comfort, { actie: 'accountScherm', account: 'u-tab' }, { userId: 'u-noor', naam: 'Noor', beheerder: true }, occupancy, [], NU, () => null, [], vrij)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(b, comfort, { actie: 'accountScherm', account: 'u-ricardo' }, ricardo, occupancy, [], NU, () => null, [], vrij)).toMatchObject({ ok: false, status: 400 });
    expect(voerUit(b, comfort, { actie: 'accountScherm', account: 'u-sup' }, ricardo, occupancy, [], NU, () => null, [], vrij)).toMatchObject({ ok: false, status: 400 });
    const uit = voerUit(b, comfort, { actie: 'accountScherm', account: 'u-tab' }, ricardo, occupancy, [], NU, () => null, [], vrij) as { ok: true; bewoners: Bewoners };
    expect(uit.bewoners.schermen['u-tab']).toMatchObject({ haUser: 'u-tab', naam: 'tablet-keuken', sindsMs: NU });
    expect(uit.bewoners.volgorde).toEqual(['ricardo', 'noor']);
    // Logt de tablet daarna in, dan is het meteen een scherm, zonder vraag.
    expect(herken(uit.bewoners, { userId: 'u-tab', naam: 'Tablet' }, personen, occupancy, NU).soort).toBe('scherm');
    expect(vrijeAccounts(uit.bewoners, accounts).map((a) => a.id)).toEqual(['u-opa']);
    expect(leesActie({ actie: 'accountScherm', account: 'a' })).toEqual({ actie: 'accountScherm', account: 'a' });
    expect(leesActie({ actie: 'accountScherm', account: '' })).toBeNull();
  });
});

describe('een gast (besluit 147)', () => {
  it('staat niet in de volgorde, heeft geen comfort, verandert niets, en wordt weer bewoner als je dat kiest', () => {
    const b = tweeBewoners();
    const ricardo = { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false };
    const met: Comfort = { ...comfort, profielen: { noor: { woonkamer: { modi: { dag: { heat: 22, cool: 25 } } } } } };
    const gast = voerUit(b, met, { actie: 'gast', id: 'noor', gast: true }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners; comfort: Comfort };
    expect(gast.bewoners.volgorde).toEqual(['ricardo']);
    expect(gast.bewoners.bewoners['noor']).toMatchObject({ gast: true, comfort: 'volgt' });
    expect(gast.comfort.profielen).toEqual({});
    expect(profielenVoor(gast.bewoners, gast.comfort, occupancy).map((x) => x.id)).toEqual(['ricardo']);
    // Een gast verandert niets, ook niet aan zichzelf.
    expect(voerUit(gast.bewoners, gast.comfort, { actie: 'naam', id: 'noor', naam: 'S' }, { userId: 'u-noor', naam: 'Noor', beheerder: true }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    // Ook niet wiens comfort geldt (besluit 169).
    expect(voerUit(gast.bewoners, gast.comfort, { actie: 'vasthouden', id: 'ricardo' }, { userId: 'u-noor', naam: 'Noor', beheerder: false }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    // De hoofdgebruiker kan geen gast zijn; Noor kan weer bewoner worden, achteraan.
    expect(voerUit(b, comfort, { actie: 'gast', id: 'ricardo', gast: true }, ricardo, occupancy, [], NU)).toMatchObject({ ok: false, status: 400 });
    const terug = voerUit(gast.bewoners, gast.comfort, { actie: 'gast', id: 'noor', gast: false }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(terug.bewoners.volgorde).toEqual(['ricardo', 'noor']);
    expect(terug.bewoners.bewoners['noor']?.gast).toBeUndefined();
  });

  it('weet wanneer er alleen gasten thuis zijn, voor de wand (besluit 351)', () => {
    const b = (voerUit(tweeBewoners(), comfort, { actie: 'gast', id: 'noor', gast: true }, { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners }).bewoners;
    const metWand = alsScherm(b, { userId: 'u-wand', naam: 'Wand' }, NU);
    const st = (ricardo: string, noor: string) => (id: string) => ({ entity_id: id, state: id === 'person.noor' ? noor : ricardo, attributes: {}, last_changed: '', last_updated: '' });
    expect(alleenGastenThuis(metWand, occupancy, st('not_home', 'home'))).toBe(true);
    expect(schermBedientAlleen(metWand, 'u-wand', occupancy, st('not_home', 'home'))).toBe(true);
    // Niet voor een ander account dan een scherm.
    expect(schermBedientAlleen(metWand, 'u-ricardo', occupancy, st('not_home', 'home'))).toBe(false);
    // Een bewoner thuis, of niemand thuis, of het huis weet het niet: zoals het was.
    expect(alleenGastenThuis(metWand, occupancy, st('home', 'home'))).toBe(false);
    expect(alleenGastenThuis(metWand, occupancy, st('not_home', 'not_home'))).toBe(false);
    expect(alleenGastenThuis(metWand, occupancy, st('unknown', 'home'))).toBe(false);
    // De weergave zegt het, en het scherm beheert dan niets.
    const v = bewonersView(metWand, { userId: 'u-wand', beheerder: true }, occupancy, st('not_home', 'home'), null);
    expect(v.ik).toMatchObject({ soort: 'scherm', alleenBedienen: true, magBeheren: false });
    // De deur: alleen "Toch die van".
    const wand = { userId: 'u-wand', naam: 'Wand', beheerder: false, alleenBedienen: true };
    expect(voerUit(metWand, comfort, { actie: 'schermNaam', id: 'u-wand', naam: 'Hal' }, wand, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(metWand, comfort, { actie: 'vasthouden', id: 'ricardo' }, wand, occupancy, [], NU)).toMatchObject({ ok: true });
  });

  it('kiest "Toch die van" alleen als hij thuis is (besluit 351)', () => {
    const b = tweeBewoners();
    const gast = (voerUit(b, comfort, { actie: 'gast', id: 'noor', gast: true }, { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners }).bewoners;
    const noor = { userId: 'u-noor', naam: 'Noor', beheerder: false };
    expect(voerUit(gast, comfort, { actie: 'vasthouden', id: 'ricardo' }, { ...noor, gastThuis: false }, occupancy, ['ricardo'], NU)).toMatchObject({ ok: false, status: 403 });
    const thuis = voerUit(gast, comfort, { actie: 'vasthouden', id: 'ricardo' }, { ...noor, gastThuis: true }, occupancy, ['ricardo'], NU) as { ok: true; bewoners: Bewoners };
    expect(thuis.bewoners.vasthouden).toMatchObject({ id: 'ricardo', home: ['ricardo'] });
    // Verder blijft hij kijken, ook thuis.
    expect(voerUit(gast, comfort, { actie: 'naam', id: 'noor', naam: 'N' }, { ...noor, gastThuis: true }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
  });

  it('is thuis volgens zijn aanwezigheid; wie geen gast is, telt hier niet', () => {
    const b = tweeBewoners();
    const gast = (voerUit(b, comfort, { actie: 'gast', id: 'noor', gast: true }, { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false }, occupancy, [], NU) as { ok: true; bewoners: Bewoners }).bewoners;
    const thuis = (s: string) => () => ({ entity_id: 'person.noor', state: s, attributes: {}, last_changed: '', last_updated: '' });
    expect(gastStand(gast, 'u-noor', occupancy, thuis('home'))).toEqual({ gast: true, thuis: true });
    expect(gastStand(gast, 'u-noor', occupancy, thuis('not_home'))).toEqual({ gast: true, thuis: false });
    expect(gastStand(gast, 'u-ricardo', occupancy, thuis('home'))).toEqual({ gast: false, thuis: null });
  });
});

describe('thuis volgens (besluit 147)', () => {
  const states = new Map([
    ['person.ricardo_cornelissen', { entity_id: 'person.ricardo_cornelissen', state: 'home', attributes: { user_id: 'u-ricardo', friendly_name: 'Ricardo' }, last_changed: '', last_updated: '' }],
    ['person.noor', { entity_id: 'person.noor', state: 'not_home', attributes: { user_id: 'u-noor', friendly_name: 'Noor' }, last_changed: '', last_updated: '' }],
    ['binary_sensor.saskia_thuis_gestabiliseerd', { entity_id: 'binary_sensor.saskia_thuis_gestabiliseerd', state: 'off', attributes: { friendly_name: 'Saskia aanwezig (Wi-Fi)' }, last_changed: '', last_updated: '' }],
  ]);
  const state = (id: string) => states.get(id);
  it('toont een eigen persoon als gekoppeld, en laat geen persoon van een ander account kiezen', () => {
    const r = herken(GEEN_BEWONERS, { userId: 'u-ricardo', naam: 'Ricardo' }, personenUit(states.values()), occupancy, NU);
    if (r.soort !== 'bewoner') throw new Error('Ricardo hoort bewoner te worden');
    const v = bewonersView(r.bewoners, { userId: 'u-ricardo', beheerder: false }, occupancy, state, null);
    expect(v.bewoners[0]).toMatchObject({ gekoppeld: true, aanwezigheid: 'ricardo' });
    // Noor's persoon hangt aan haar account: die staat er niet bij; de sensor van Saskia wel.
    expect(v.bewoners[0]!.kiesbaar.map((x) => [x.id, x.soort])).toEqual([['ricardo', 'persoon'], ['saskia', 'sensor']]);
    // Een account zonder persoon ziet de sensor, en Noor's persoon niet.
    expect(bewonersView(r.bewoners, { userId: 'u-saskia', beheerder: false }, occupancy, state, null).kiesbaarVoorMij.map((x) => x.id)).toEqual(['saskia']);
    // En de dienst weigert het ook.
    const account = (id: string) => (id === 'noor' ? 'u-noor' : id === 'ricardo' ? 'u-ricardo' : null);
    expect(voerUit(r.bewoners, comfort, { actie: 'aanwezigheid', id: 'ricardo', bron: 'noor' }, { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false }, occupancy, [], NU, account)).toMatchObject({ ok: false, status: 400 });
    expect(voerUit(GEEN_BEWONERS, comfort, { actie: 'ik', soort: 'bewoner', aanwezigheid: 'noor' }, { userId: 'u-saskia', naam: 'Saskia', beheerder: false }, occupancy, [], NU, account)).toMatchObject({ ok: false, status: 400 });
  });
});

describe('een gast met alleen een tracker (besluit 351)', () => {
  const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes, last_changed: '', last_updated: '' });
  const states = [
    st('person.ricardo_cornelissen', 'home', { user_id: 'u-ricardo', friendly_name: 'Ricardo' }),
    st('person.noor', 'home', { user_id: 'u-noor', friendly_name: 'Noor' }),
    st('binary_sensor.saskia_thuis_gestabiliseerd', 'on', { friendly_name: 'Saskia aanwezig (Wi-Fi)' }),
    st('person.oma', 'home', { friendly_name: 'Oma' }),
    st('device_tracker.telefoon_rob', 'not_home', { friendly_name: 'Telefoon Rob' }),
    st('sensor.iets', '3'),
  ];
  const state = (id: string) => states.find((s) => s.entity_id === id);
  const ricardo = { userId: 'u-ricardo', naam: 'Ricardo', beheerder: false };
  const losse = () => trackersUit(states, occupancy, tweeBewoners()).map((x) => x.id);
  const metTracker = (bron: string, naam: string) => (voerUit(tweeBewoners(), comfort, { actie: 'tracker', bron, naam }, ricardo, occupancy, [], NU, () => null, losse()) as { ok: true; bewoners: Bewoners }).bewoners;

  it('kiest uit wat Home Assistant kent: een persoon zonder account of een device_tracker, en niets van een ander', () => {
    expect(losse()).toEqual(['person.oma', 'device_tracker.telefoon_rob']);
    // Zonder aanwezigheid in de configuratie blijft het huis altijd bewoond: dan geen trackers erbij.
    expect(trackersUit(states, [], tweeBewoners())).toEqual([]);
    const v = bewonersView(tweeBewoners(), ricardo, occupancy, state, null, states);
    expect(v.trackers.map((x) => x.id)).toEqual(['saskia', 'person.oma', 'device_tracker.telefoon_rob']);
    // Alleen de hoofdgebruiker ziet wat hij kan toevoegen.
    expect(bewonersView(tweeBewoners(), { userId: 'u-noor', beheerder: true }, occupancy, state, null, states).trackers).toEqual([]);
  });

  it('zegt of een tracker van de app of van de wifi komt (besluit 441)', () => {
    const met = [...states, st('device_tracker.pixel', 'home', { source_type: 'gps' }), st('device_tracker.pixel_wifi', 'home', { source_type: 'router' })];
    const via = Object.fromEntries(trackersUit(met, occupancy, tweeBewoners()).map((x) => [x.id, x.via]));
    expect(via).toEqual({ 'person.oma': 'anders', 'device_tracker.telefoon_rob': 'anders', 'device_tracker.pixel': 'app', 'device_tracker.pixel_wifi': 'wifi' });
  });

  it('voegt de hoofdgebruiker toe, als gast zonder account; een sensor uit de configuratie of een entiteit erbij', () => {
    const b = tweeBewoners();
    const saskia = metTracker('saskia', ' Saskia ');
    expect(saskia.bewoners['saskia']).toMatchObject({ naam: 'Saskia', haUser: null, gast: true, aanwezigheid: 'saskia' });
    expect(saskia.volgorde).toEqual(['ricardo', 'noor']);
    const oma = metTracker('person.oma', 'Oma');
    expect(oma.bewoners['oma']).toMatchObject({ haUser: null, gast: true, aanwezigheid: 'bron-oma', bron: 'person.oma' });
    // De app legt hem in de configuratie, zodat hij meetelt voor iemand thuis; wat de configuratie noemt niet.
    expect(bronnenVanBewoners(oma, new Set(occupancy.map((o) => o.ref.id)))).toEqual([{ id: 'bron-oma', ref: 'person.oma' }]);
    expect(bronnenVanBewoners(saskia, new Set(occupancy.map((o) => o.ref.id)))).toEqual([]);
    // Een gast zonder account staat niet in de volgorde, ook niet bij de profielen.
    expect(profielenVan(oma, null, null).profielen.volgorde.map((x) => x.id)).toEqual(['ricardo', 'noor']);
    // Alleen de hoofdgebruiker, en geen bron die al bij iemand hoort of die het huis niet kent.
    expect(voerUit(b, comfort, { actie: 'tracker', bron: 'saskia', naam: 'Saskia' }, { userId: 'u-noor', naam: 'Noor', beheerder: true }, occupancy, [], NU, () => null, losse())).toMatchObject({ ok: false, status: 403 });
    expect(voerUit(b, comfort, { actie: 'tracker', bron: 'noor', naam: 'Saskia' }, ricardo, occupancy, [], NU, () => null, losse())).toMatchObject({ ok: false, status: 400 });
    expect(voerUit(b, comfort, { actie: 'tracker', bron: 'sensor.iets', naam: 'Iets' }, ricardo, occupancy, [], NU, () => null, losse())).toMatchObject({ ok: false, status: 400 });
    expect(voerUit(b, comfort, { actie: 'tracker', bron: 'saskia', naam: '  ' }, ricardo, occupancy, [], NU, () => null, losse())).toMatchObject({ ok: false, status: 400 });
    // Zonder account geen bewoner.
    expect(voerUit(oma, comfort, { actie: 'gast', id: 'oma', gast: false }, ricardo, occupancy, [], NU)).toMatchObject({ ok: false, status: 400 });
    // In de export zonder lege naam.
    expect(namenVoorExport(oma, []).map(([naam]) => naam)).not.toContain('Bewoner');
  });

  it('krijgt vanzelf het account als zijn persoon er een krijgt, en blijft gast', () => {
    const b = metTracker('person.oma', 'Oma');
    const metAccount = personenUit([...states.filter((s) => s.entity_id !== 'person.oma'), st('person.oma', 'home', { user_id: 'u-oma', friendly_name: 'Oma' })]);
    const r = herken(b, { userId: 'u-oma', naam: 'Oma de Wit' }, metAccount, occupancy, NU);
    expect(r.soort).toBe('gast');
    expect(r.soort === 'gast' && r.bewoners.bewoners['oma']).toMatchObject({ haUser: 'u-oma', haNaam: 'Oma de Wit', gast: true });
    expect(r.soort === 'gast' && Object.keys(r.bewoners.bewoners)).toEqual(['ricardo', 'noor', 'oma']);
  });

  it('wordt met een ingelogde gast samengevoegd door de hoofdgebruiker', () => {
    const r = herken(metTracker('saskia', 'Saskia'), { userId: 'u-sas', naam: 'Sas de Vries' }, personen, occupancy, NU) as { soort: 'gast'; bewoners: Bewoners };
    expect(voerUit(r.bewoners, comfort, { actie: 'samen', id: 'sas', met: 'saskia' }, { userId: 'u-noor', naam: 'Noor', beheerder: true }, occupancy, [], NU)).toMatchObject({ ok: false, status: 403 });
    const samen = voerUit(r.bewoners, comfort, { actie: 'samen', id: 'sas', met: 'saskia' }, ricardo, occupancy, [], NU) as { ok: true; bewoners: Bewoners };
    expect(samen.bewoners.bewoners['sas']).toBeUndefined();
    expect(samen.bewoners.bewoners['saskia']).toMatchObject({ haUser: 'u-sas', naam: 'Saskia', aanwezigheid: 'saskia', gast: true });
    expect(herken(samen.bewoners, { userId: 'u-sas', naam: 'Sas' }, personen, occupancy, NU)).toMatchObject({ soort: 'bewoner', nieuw: false });
  });

  it('kiest een andere tracker, en laat de oude los', () => {
    const b = metTracker('person.oma', 'Oma');
    const nu = voerUit(b, comfort, { actie: 'aanwezigheid', id: 'oma', bron: 'saskia' }, ricardo, occupancy, [], NU, () => null, losse()) as { ok: true; bewoners: Bewoners };
    expect(nu.bewoners.bewoners['oma']).toMatchObject({ aanwezigheid: 'saskia' });
    expect(nu.bewoners.bewoners['oma']?.bron).toBeUndefined();
    expect(leesActie({ actie: 'tracker', bron: 'saskia', naam: 'S' })).toEqual({ actie: 'tracker', bron: 'saskia', naam: 'S' });
    expect(leesActie({ actie: 'samen', id: 'a', met: 'b' })).toEqual({ actie: 'samen', id: 'a', met: 'b' });
  });
});

describe('wat een profiel is: bewoner, scherm of gast (besluit 433)', () => {
  const hoofd = { userId: 'u-ricardo', naam: 'Ricardo Cornelissen' };
  const accounts = [{ id: 'u-keuken', name: 'Tablet keuken', is_active: true, local_only: true }, { id: 'u-els', name: 'Els de Wit', is_active: true }];
  type Uit = ReturnType<typeof voerUit>;
  const zet = (b: Bewoners, body: unknown, wie: { userId: string; naam: string } = hoofd): Uit => {
    const a = leesActie(body);
    if (a == null) throw new Error('actie niet begrepen');
    return voerUit(b, {} as never, a, wie as never, occupancy, [], NU, () => null, [], vrijeAccounts(b, accounts));
  };

  it('maakt van een vrij account een scherm, een gast of een bewoner', () => {
    const b = tweeBewoners();
    const scherm = zet(b, { actie: 'wat', id: 'u-keuken', soort: 'scherm' });
    expect(scherm).toMatchObject({ ok: true });
    if (scherm.ok) expect(scherm.bewoners.schermen['u-keuken']?.naam).toBe('Tablet keuken');
    const gast = zet(b, { actie: 'wat', id: 'u-els', soort: 'gast' });
    expect(gast.ok && Object.values(gast.bewoners.bewoners).some((x) => /Els/.test(x.naam)) && gast.bewoners.volgorde.length === 2).toBe(true);
    const bewoner = zet(b, { actie: 'wat', id: 'u-els', soort: 'bewoner' });
    expect(bewoner.ok && bewoner.bewoners.volgorde.length).toBe(3);
  });

  it('gaat van scherm naar bewoner en weer terug', () => {
    const eerst = zet(tweeBewoners(), { actie: 'wat', id: 'u-keuken', soort: 'scherm' });
    if (!eerst.ok) throw new Error(eerst.reden);
    const dan = zet(eerst.bewoners, { actie: 'wat', id: 'u-keuken', soort: 'bewoner' });
    if (!dan.ok) throw new Error(dan.reden);
    expect(dan.bewoners.schermen['u-keuken']).toBeUndefined();
    const id = dan.bewoners.volgorde[2]!;
    const terug = zet(dan.bewoners, { actie: 'wat', id, soort: 'scherm' });
    if (!terug.ok) throw new Error(terug.reden);
    expect(terug.bewoners.volgorde).toHaveLength(2);
    expect(terug.bewoners.schermen['u-keuken']).toBeTruthy();
  });

  it('laat alleen de hoofdgebruiker dit doen, en nooit met zichzelf', () => {
    const b = tweeBewoners();
    expect(zet(b, { actie: 'wat', id: 'u-keuken', soort: 'scherm' }, { userId: 'u-noor', naam: 'Noor' }).ok).toBe(false);
    expect(zet(b, { actie: 'wat', id: 'ricardo', soort: 'gast' }).ok).toBe(false);
    expect(zet(b, { actie: 'wat', id: 'bestaat-niet', soort: 'gast' }).ok).toBe(false);
  });

  it('weigert een andere soort', () => {
    expect(leesActie({ actie: 'wat', id: 'u-els', soort: 'baas' })).toBeNull();
    expect(leesActie({ actie: 'wat', soort: 'gast' })).toBeNull();
  });
});
