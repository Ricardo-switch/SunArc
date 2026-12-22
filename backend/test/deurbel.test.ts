/**
 * Aanbellen (besluit 109) en meer dan één deurbel: wanneer het telt, welke bel
 * het was, en dat een bestand met één deurbel blijft werken.
 */
import { describe, expect, it } from 'vitest';
import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { Belboek, aangebeld, bellenInBestand, bellenVan } from '../src/web/deurbel.js';
import { controleer, functiesVoorstel, volledig, zonderVerdwenen, type Functies, type FunctiesGevonden } from '../src/web/functies.js';

const NU = Date.parse('2026-12-22T14:00:00Z');
const state = (id: string, s: string): HaEntityState => ({ entity_id: id, state: s, attributes: {}, last_changed: '2026-12-22T13:00:00Z', last_updated: '2026-12-22T13:00:00Z' }) as unknown as HaEntityState;
const VOOR = { melder: 'event.voordeur', camera: 'camera.voordeur' };
const SALON = { melder: 'event.salon', camera: 'camera.salon' };
const huis = (deurbel: Partial<Functies['deurbel']>): Functies => ({ versie: 1, cameras: { aan: true, lijst: [] }, deurbel: { aan: true, melder: null, camera: null, schermAan: true, seconden: 120, ...deurbel } });
const twee = huis(bellenInBestand([VOOR, SALON]));
const ring = huis({ melder: 'event.voordeur', camera: 'camera.voordeur' });
const reolink = huis({ melder: 'binary_sensor.bezoeker', camera: 'camera.voordeur' });

describe('wanneer het aanbellen is', () => {
  it('is een melder die aangaat, niet een die aan blijft', () => {
    expect(aangebeld(reolink, state('binary_sensor.bezoeker', 'on'), state('binary_sensor.bezoeker', 'off'), NU)?.camera).toBe('camera.voordeur');
    expect(aangebeld(reolink, state('binary_sensor.bezoeker', 'on'), state('binary_sensor.bezoeker', 'on'), NU)).toBeNull();
    expect(aangebeld(reolink, state('binary_sensor.persoon', 'on'), undefined, NU)).toBeNull();
  });

  it('is een gebeurtenis met een nieuw tijdstip, ook als de klok van Home Assistant wat scheelt', () => {
    expect(aangebeld(ring, state('event.voordeur', '2026-12-22T13:58:00Z'), state('event.voordeur', '2026-12-22T09:00:00Z'), NU)).toEqual(VOOR);
    expect(aangebeld(ring, state('event.voordeur', '2026-12-22T09:00:00Z'), state('event.voordeur', '2026-12-22T09:00:00Z'), NU)).toBeNull();
  });

  it('telt ook de allereerste keer, en net na een storing', () => {
    for (const leeg of ['unknown', 'unavailable']) {
      expect(aangebeld(ring, state('event.voordeur', '2026-12-22T13:59:58Z'), state('event.voordeur', leeg), NU)).toEqual(VOOR);
    }
    expect(aangebeld(ring, state('event.voordeur', '2026-12-22T13:59:58Z'), undefined, NU)).toEqual(VOOR);
  });

  it('telt geen oude tijd die na een herstart terugkomt', () => {
    expect(aangebeld(ring, state('event.voordeur', '2026-12-22T13:50:00Z'), state('event.voordeur', 'unavailable'), NU)).toBeNull();
    expect(aangebeld(ring, state('event.voordeur', 'unavailable'), state('event.voordeur', '2026-12-22T13:50:00Z'), NU)).toBeNull();
  });

  it('belt niet als de deurbel uit staat', () => {
    expect(aangebeld(huis({ ...bellenInBestand([VOOR]), aan: false }), state('event.voordeur', '2026-12-22T13:59:58Z'), state('event.voordeur', 'unknown'), NU)).toBeNull();
  });
});

describe('meer deurbellen', () => {
  it('weet welke bel ging', () => {
    expect(aangebeld(twee, state('event.salon', '2026-12-22T13:59:58Z'), state('event.salon', 'unknown'), NU)).toEqual(SALON);
    expect(aangebeld(twee, state('event.voordeur', '2026-12-22T13:59:58Z'), state('event.voordeur', 'unknown'), NU)).toEqual(VOOR);
  });

  it('telt dezelfde gebeurtenis één keer, ook als de deurbel even wegviel', () => {
    const boek = new Belboek();
    expect(boek.noteer(VOOR, '2026-12-22T13:59:58Z', NU)).toBe(true);
    expect(boek.noteer(VOOR, '2026-12-22T13:59:58Z', NU + 5_000)).toBe(false);
    expect(boek.noteer(VOOR, '2026-12-22T14:00:20Z', NU + 20_000)).toBe(true);
    // Een melder heeft geen tijdstip: elke keer aan telt.
    const m = { melder: 'binary_sensor.bezoeker', camera: 'camera.voordeur' };
    expect([boek.noteer(m, 'on', NU), boek.noteer(m, 'on', NU + 60_000)]).toEqual([true, true]);
  });

  it('noemt de bellen die kort na elkaar gingen, de nieuwste eerst', () => {
    const boek = new Belboek();
    boek.noteer(VOOR, 'a', NU);
    boek.noteer(SALON, 'b', NU + 30_000);
    expect(boek.recent([VOOR, SALON], 120, NU + 30_000)).toEqual([SALON, VOOR]);
    expect(boek.recent([VOOR, SALON], 120, NU + 140_000)).toEqual([SALON]);
    expect(boek.laatst(VOOR, new Map())).toBe(NU);
    // Nog niets gezien: wat Home Assistant weet.
    expect(new Belboek().laatst(VOOR, new Map([['event.voordeur', state('event.voordeur', '2026-12-22T09:00:00Z')]]))).toBe(Date.parse('2026-12-22T09:00:00Z'));
    expect(new Belboek().laatst(VOOR, new Map([['event.voordeur', state('event.voordeur', 'unknown')]]))).toBeNull();
  });
});

describe('meer deurbellen bewaren', () => {
  const camera = (id: string, naam: string) => ({ naam, beelden: [{ id, naam: 'gewoon', voorkeur: true }] });
  const g = {
    cameras: [camera('camera.voordeur', 'Voordeur'), camera('camera.salon', 'Salon')],
    melders: [
      { id: 'event.voordeur', naam: 'Voordeur ding', zeker: true, camera: 'camera.voordeur' },
      { id: 'event.salon', naam: 'Salon ding', zeker: true, camera: 'camera.salon' },
      { id: 'binary_sensor.gong', naam: 'Deurbel gong', zeker: false, camera: null },
    ],
  } as unknown as FunctiesGevonden;

  it('stelt elke deurbel met een beeld voor', () => {
    const v = functiesVoorstel(g).deurbel;
    expect(v).toEqual({ aan: true, melder: 'event.voordeur', camera: 'camera.voordeur', bellen: [VOOR, SALON], schermAan: true, seconden: 120 });
  });

  it('leest een bestand met één deurbel als een lijst van één, en bewaart het zoals eerst', () => {
    expect(bellenVan(ring)).toEqual([VOOR]);
    const uit = controleer(ring, g);
    expect(uit.ok && uit.functies.deurbel).toEqual({ aan: true, melder: 'event.voordeur', camera: 'camera.voordeur', schermAan: true, seconden: 120 });
  });

  it('bewaart er twee, en weigert een dubbele, een onbekende en een zonder beeld', () => {
    const uit = controleer(twee, g);
    expect(uit.ok && bellenVan(uit.functies)).toEqual([VOOR, SALON]);
    const met = (bellen: unknown) => controleer({ ...twee, deurbel: { ...twee.deurbel, bellen } }, g).ok;
    expect(met([VOOR, VOOR])).toBe(false);
    expect(met([VOOR, { melder: 'event.weg', camera: 'camera.salon' }])).toBe(false);
    expect(met([VOOR, { melder: 'event.salon', camera: null }])).toBe(false);
    expect(met('voordeur')).toBe(false);
  });

  it('haalt alleen de deurbel weg die Home Assistant niet meer kent', () => {
    const zonderVoor = { ...g, melders: g.melders.filter((m) => m.id !== 'event.voordeur') };
    const uit = zonderVerdwenen(volledig(twee, zonderVoor), zonderVoor);
    expect(uit.deurbel).toEqual({ aan: true, melder: 'event.salon', camera: 'camera.salon', schermAan: true, seconden: 120 });
    expect(bellenVan(uit)).toEqual([SALON]);
  });
});
