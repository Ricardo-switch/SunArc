/**
 * Deze tests leggen het gedrag vast dat de YAML-versie niet had.
 *
 * De eerste is de regressietest voor `zolder_started_now`: daar hield een vlag
 * de tweede unit tegen, maar door een scopingfout stond die vlag altijd op
 * false. Hier is het geen vlag maar een budget, en het budget is niet te
 * omzeilen.
 */

import { describe, expect, it } from 'vitest';

import { exampleSite } from './site.js';
import { decide } from '../src/core/decide.js';
import { withAccu } from '../src/adapters/homeassistant/shadow.js';
import {
  comfort,
  createHeatAssist,
  defaultStrategies,
  pvSurplus,
  StrategyRegistry,
} from '../src/index.js';
import type { Action, SiteConfig } from '../src/core/model.js';
import type { ActuatorState, SystemState } from '../src/core/state.js';
import { unavailable, value } from '../src/core/state.js';
import { copBij, CV_HELP_DEFAULTS, warmtePrijs } from '../src/core/strategies/heatAssist.js';

const NOW = Date.UTC(2026, 7, 28, 12, 0, 0); // woensdagmiddag, dagmodus

function actuator(
  action: Action,
  opts: {
    setpointC?: number;
    powerW?: number;
    minutesAgo?: number;
    /** Minuten dat het apparaat onafgebroken levert; weglaten = rapporteert niets. */
    producingFor?: number;
  } = {},
): ActuatorState {
  const { setpointC, powerW, minutesAgo = 60, producingFor } = opts;
  return {
    action: value(action, NOW),
    setpointC: setpointC == null ? unavailable<number>() : value(setpointC, NOW),
    powerW: value(powerW ?? 0, NOW),
    lastChangeMs: NOW - minutesAgo * 60_000,
    producing:
      producingFor == null ? unavailable<boolean>('missing') : value(true, NOW),
    producingSinceMs: producingFor == null ? null : NOW - producingFor * 60_000,
  };
}

interface Overrides {
  gridPowerW?: number;
  livingRoomC?: number;
  atticC?: number;
  bathroomC?: number;
  actuators?: Partial<Record<string, ActuatorState>>;
  inputHealth?: Record<string, boolean>;
  stabilisationEndsAtMs?: number | null;
}

function buildState(o: Overrides = {}): SystemState {
  const healthy = Object.fromEntries(
    exampleSite.criticalInputs.map((r) => [r.id, true]),
  );
  return {
    nowMs: NOW,
    modeOverride: null,
    // De regeling doet er niets mee (besluit 30), maar het veld hoort te bestaan.
    outdoorTemperatureC: unavailable<number>('missing'),
    solarProductionW: unavailable<number>('missing'),
    occupancy: { ricardo: value(true, NOW) },
    zones: {
      woonkamer: { temperatureC: value(o.livingRoomC ?? 21.0, NOW) },
      badkamer: { temperatureC: value(o.bathroomC ?? 20.0, NOW) },
      zolder: { temperatureC: value(o.atticC ?? 24.0, NOW) },
    },
    actuators: {
      nest: actuator('off'),
      badkamer: actuator('off'),
      'ac-woonkamer': actuator('off'),
      'ac-zolder': actuator('off'),
      ...o.actuators,
    },
    power: { gridPowerW: value(o.gridPowerW ?? -2000, NOW) },
    timers: {
      stabilisation: { endsAtMs: o.stabilisationEndsAtMs ?? null },
      manualOverride: { endsAtMs: null },
    },
    lights: {},
    sunAboveHorizon: value(true, NOW),
    inputHealth: { ...healthy, ...o.inputHealth },
  };
}

const run = (state: SystemState) =>
  decide({ config: exampleSite, state, strategies: defaultStrategies() });

describe('wat terug te winnen is (besluit 178)', () => {
  it('telt alleen wat de regeling terugschakelt, niet de badkamer die voor comfort aan blijft', () => {
    // De badkamer stookt 1.150 W, de airco in de woonkamer draait 900 W op zon.
    const state = buildState({ actuators: { badkamer: actuator('heat', { powerW: 1150 }), 'ac-woonkamer': actuator('cool', { powerW: 900 }) } });
    expect(run(state).explanation.budget.reclaimableW).toBe(900);
  });
});

/*
 * Ook op zon, maar voor comfort aan (besluit 357): een hoofdapparaat dat op zon
 * mag, telt pas als ruimte als comfort het niet aanhoudt. Voor elk apparaat,
 * met of zonder verbruiksmeter.
 */
describe('een apparaat dat comfort aanhoudt, is geen ruimte (besluit 357)', () => {
  const opZon = (estimatedW: number): SiteConfig => ({
    ...exampleSite,
    actuators: exampleSite.actuators.map((a) => (a.id === 'badkamer' ? { ...a, onSurplus: true, power: { ...a.power, estimatedW } } : a)),
  });
  const budget = (config: SiteConfig, state: SystemState) => decide({ config, state, strategies: defaultStrategies() }).explanation.budget;

  it('telt de badkamer niet zolang hij voor comfort verwarmt, met meter', () => {
    const state = buildState({ gridPowerW: 941, bathroomC: 17, actuators: { badkamer: actuator('heat', { powerW: 1150 }), 'ac-zolder': actuator('heat', { powerW: 900 }) } });
    expect(budget(opZon(1150), state).reclaimableW).toBe(900);
  });

  it('telt de badkamer niet zolang hij voor comfort verwarmt, zonder meter', () => {
    const state = buildState({ gridPowerW: 941, bathroomC: 17, actuators: { badkamer: actuator('heat') } });
    expect(budget(opZon(1150), state).reclaimableW).toBe(0);
  });

  it('telt de badkamer wel als hij boven zijn doel op zon verwarmt', () => {
    const state = buildState({ gridPowerW: -500, bathroomC: 18.8, actuators: { badkamer: actuator('heat', { powerW: 1150 }) } });
    expect(budget(opZon(1150), state).reclaimableW).toBe(1150);
  });

  it('telt in de schaduw alleen het echte verbruik dat terug kan', () => {
    const state: SystemState = {
      ...buildState({ gridPowerW: 941, bathroomC: 17 }),
      power: { gridPowerW: value(941, NOW), observedDrawPerActuatorW: { badkamer: 1150, 'ac-zolder': 956 } },
    };
    expect(budget(opZon(1150), state).reclaimableW).toBe(956);
  });
});

describe('vermogensbudget', () => {
  it('start niet twee airco\'s op een overschot dat er maar een dekt', () => {
    // Beide zones warm genoeg om te willen koelen; 900 + 750 W gevraagd,
    // maar slechts 1000 W overschot plus 50 W importtolerantie beschikbaar.
    const decision = run(
      buildState({ gridPowerW: -1000, livingRoomC: 24.0, atticC: 24.5 }),
    );

    const starts = decision.commands.filter(
      (c) => c.kind === 'setAction' && c.action === 'cool',
    );
    expect(starts).toHaveLength(1);

    const starved = decision.rejected.find(
      (r) => r.blockedBy === 'insufficient_power_budget',
    );
    expect(starved).toBeDefined();
    // De woonkamer heeft de laagste zonenummer en wint dus.
    expect(starved?.intent.actuatorId).toBe('ac-zolder');
  });

  it('rekent een draaiende unit af op zijn gemeten opname, niet op de schatting', () => {
    const decision = run(
      buildState({
        gridPowerW: -200,
        livingRoomC: 24.0,
        atticC: 24.5,
        actuators: {
          'ac-woonkamer': actuator('cool', { setpointC: 21, powerW: 400 }),
        },
      }),
    );

    // 200 W teruglevering + 50 W tolerantie + 400 W terugwinbaar = 650 W.
    expect(decision.explanation.budget.availableW).toBe(650);
    expect(decision.explanation.budget.reclaimableW).toBe(400);
    // Genoeg om de woonkamer te blijven voeden, te weinig voor de zolder erbij.
    expect(decision.explanation.budget.allocatedW).toBe(400);
  });

  it('laat comfort doorgaan zonder overschot', () => {
    const decision = run(
      buildState({ gridPowerW: 3000, livingRoomC: 18.0, bathroomC: 15.0 }),
    );
    const heating = decision.accepted.filter((i) => i.action === 'heat');
    expect(heating.map((i) => i.actuatorId).sort()).toEqual(['badkamer', 'nest']);
  });
});

describe('timing', () => {
  it('schakelt een unit niet uit binnen zijn minimale draaitijd', () => {
    const decision = run(
      buildState({
        gridPowerW: 3000, // geen overschot, dus pv-surplus wil terugschakelen
        atticC: 24.0,
        actuators: {
          'ac-zolder': actuator('cool', { setpointC: 21.5, minutesAgo: 3 }),
        },
      }),
    );

    expect(
      decision.rejected.some(
        (r) =>
          r.intent.actuatorId === 'ac-zolder' &&
          r.blockedBy === 'min_run_not_elapsed',
      ),
    ).toBe(true);
    expect(
      decision.commands.some(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder',
      ),
    ).toBe(false);
  });

  it('houdt een start tegen zolang de stabilisatietimer loopt', () => {
    const decision = run(
      buildState({
        gridPowerW: -3000,
        atticC: 24.5,
        stabilisationEndsAtMs: NOW + 120_000,
      }),
    );
    expect(
      decision.rejected.some((r) => r.blockedBy === 'stabilisation_active'),
    ).toBe(true);
  });
});

describe('failsafe', () => {
  it('schakelt assist uit en laat de primary doorregelen (besluit 446)', () => {
    const decision = run(
      buildState({
        livingRoomC: 18.0,
        inputHealth: { 'sensor.p1_meter_power': false },
        actuators: {
          'ac-woonkamer': actuator('heat', { setpointC: 21, minutesAgo: 60 }),
        },
      }),
    );

    expect(decision.explanation.failsafe.active).toBe(true);
    expect(decision.explanation.failsafe.unreliable).toContain(
      'sensor.p1_meter_power',
    );
    expect(
      decision.commands.some(
        (c) =>
          c.kind === 'setAction' &&
          c.actuatorId === 'ac-woonkamer' &&
          c.action === 'off',
      ),
    ).toBe(true);
    expect(
      decision.commands.some((c) => c.kind === 'setAction' && c.actuatorId === 'nest' && c.action === 'heat'),
    ).toBe(true);
  });
});

describe('determinisme', () => {
  it('geeft bij gelijke invoer exact hetzelfde besluit', () => {
    const state = buildState({ gridPowerW: -1200, livingRoomC: 23.8, atticC: 24.2 });
    expect(JSON.stringify(run(state))).toBe(JSON.stringify(run(state)));
  });
});

describe('budget bij import', () => {
  it('trekt lopende import af van de beschikbare ruimte', () => {
    // Beide airco's draaien samen 500 W terwijl het net 200 W importeert.
    // Zonder de airco's zou er 300 W over zijn: dat is de echte ruimte.
    const decision = run(
      buildState({
        gridPowerW: 200,
        livingRoomC: 24.0,
        atticC: 24.5,
        actuators: {
          'ac-woonkamer': actuator('cool', { setpointC: 21, powerW: 300 }),
          'ac-zolder': actuator('cool', { setpointC: 21.5, powerW: 200 }),
        },
      }),
    );
    // -200 import + 500 terugwinbaar + 50 tolerantie = 350 W.
    expect(decision.explanation.budget.availableW).toBe(350);
    // Niet genoeg voor beide (300 + 200); de zolder moet wijken.
    expect(decision.explanation.budget.allocatedW).toBe(300);
    expect(
      decision.rejected.some(
        (r) =>
          r.intent.actuatorId === 'ac-zolder' &&
          r.blockedBy === 'insufficient_power_budget',
      ),
    ).toBe(true);
  });
});

/**
 * Voorverwarmen met alleen de cv (besluit 457): ook als de airco de kamer zelf
 * mee op temperatuur houdt. Eerst ging hij dan om zes uur mee aan.
 */
describe('voorverwarmen in een kamer met een cv en een airco', () => {
  const huis = (metAirco?: boolean): SiteConfig => ({
    ...exampleSite,
    actuators: exampleSite.actuators.map((a) => (a.id === 'ac-woonkamer' ? { ...a, role: 'primary' as const, onSurplus: false } : a)),
    zones: exampleSite.zones.map((z) => (z.id === 'woonkamer' && metAirco != null ? { ...z, preheatWithAirco: metAirco } : z)),
  });
  const koud = (mode: 'voorverwarmen' | 'dag', nest: ActuatorState = actuator('off')): SystemState => ({ ...buildState({ gridPowerW: 400, livingRoomC: 16.5, actuators: { nest } }), modeOverride: mode });
  const wil = (config: SiteConfig, state: SystemState, id: string) => decide({ config, state, strategies: defaultStrategies() }).proposed.find((i) => i.strategyId === 'comfort' && i.actuatorId === id);

  it('verwarmt de cv, en blijft de airco uit met de reden erbij', () => {
    expect(wil(huis(), koud('voorverwarmen'), 'nest')?.action).toBe('heat');
    expect(wil(huis(), koud('voorverwarmen'), 'ac-woonkamer')).toMatchObject({ action: 'off', reason: 'mode_excludes_action' });
  });

  it('doen ze overdag allebei mee, en bij het voorverwarmen als de bewoner dat koos', () => {
    expect(wil(huis(), koud('dag'), 'ac-woonkamer')?.action).toBe('heat');
    expect(wil(huis(true), koud('voorverwarmen'), 'ac-woonkamer')?.action).toBe('heat');
    expect(wil(huis(true), koud('voorverwarmen'), 'nest')?.action).toBe('heat');
  });

  it('verwarmt de airco wel als de cv niet te bereiken is, of er geen cv in de kamer is', () => {
    const weg = { ...actuator('off'), action: unavailable<'heat' | 'cool' | 'off'>() } as ActuatorState;
    expect(wil(huis(), koud('voorverwarmen', weg), 'ac-woonkamer')?.action).toBe('heat');
    const alleen = huis();
    const zonder = { ...alleen, zones: alleen.zones.map((z) => (z.id === 'woonkamer' ? { ...z, actuatorIds: ['ac-woonkamer'] } : z)) };
    expect(wil(zonder, koud('voorverwarmen'), 'ac-woonkamer')?.action).toBe('heat');
  });
});

describe('heat-assist startvertraging', () => {
  /** Koude woonkamer, geen zon: alleen heat-assist kan hier de airco starten. */
  const winterish = (nestOpts: Parameters<typeof actuator>[1]) =>
    buildState({
      gridPowerW: 1500,
      livingRoomC: 18.5,
      bathroomC: 20.0,
      atticC: 20.0,
      actuators: { nest: actuator('heat', { setpointC: 20, ...nestOpts }) },
    });

  const assistProposed = (state: SystemState) =>
    run(state).proposed.some(
      (i) => i.strategyId === 'heat-assist' && i.actuatorId === 'ac-woonkamer',
    );

  it('springt niet bij als de ketel nog maar net stookt', () => {
    expect(assistProposed(winterish({ producingFor: 2 }))).toBe(false);
  });

  it('springt bij zodra de ketel lang genoeg onafgebroken stookt', () => {
    expect(assistProposed(winterish({ producingFor: 7 }))).toBe(true);
  });

  it('springt niet bij als de ketel aan staat maar niet brandt', () => {
    // producing onbekend of onwaar: geen aanname dat er gestookt wordt.
    expect(assistProposed(winterish({}))).toBe(false);
  });

  it('springt niet bij bij een verwaarloosbaar temperatuurtekort', () => {
    const state = buildState({
      gridPowerW: 1500,
      livingRoomC: 19.8, // 0,2 onder doel: onder minShortfallC
      actuators: { nest: actuator('heat', { setpointC: 20, producingFor: 30 }) },
    });
    expect(assistProposed(state)).toBe(false);
  });

  it('springt niet bij tijdens voorverwarmen, want de airco piept (besluit 281)', () => {
    const cold = { ...winterish({ producingFor: 30 }), modeOverride: 'voorverwarmen' as const };
    cold.zones = { ...cold.zones, woonkamer: { temperatureC: value(17.0, NOW) } };
    const decision = run(cold);
    expect(decision.explanation.mode).toBe('voorverwarmen');
    expect(assistProposed(cold)).toBe(false);
    expect(
      decision.proposed.some((i) => i.strategyId === 'comfort' && i.actuatorId === 'nest'),
    ).toBe(true);
  });

  describe('per zone uit de app (besluit 283)', () => {
    const met = (heatAssist: NonNullable<SiteConfig['zones'][number]['heatAssist']>): SiteConfig => ({
      ...exampleSite,
      zones: exampleSite.zones.map((z) => (z.id === 'woonkamer' ? { ...z, heatAssist } : z)),
    });
    const assistIn = (config: SiteConfig, state: SystemState) =>
      decide({ config, state, strategies: defaultStrategies() }).proposed.some(
        (i) => i.strategyId === 'heat-assist' && i.actuatorId === 'ac-woonkamer',
      );

    it('springt niet bij als het voor de kamer uit staat', () => {
      expect(assistIn(met({ enabled: false, startDelayMinutes: 5, minShortfallC: 0.5 }), winterish({ producingFor: 30 }))).toBe(false);
    });

    it('volgt de eigen drempels: al bij 0,3 graad te koud, pas na tien minuten', () => {
      const krap = buildState({
        gridPowerW: 1500,
        livingRoomC: 19.7, // 0,3 onder het doel: onder de standaard van 0,5
        actuators: { nest: actuator('heat', { setpointC: 20, producingFor: 7 }) },
      });
      expect(assistIn(exampleSite, krap)).toBe(false);
      expect(assistIn(met({ enabled: true, startDelayMinutes: 5, minShortfallC: 0.3 }), krap)).toBe(true);
      expect(assistIn(met({ enabled: true, startDelayMinutes: 10, minShortfallC: 0.3 }), krap)).toBe(false);
    });
  });

  it('respecteert een aangepaste startvertraging', () => {
    const strict = new StrategyRegistry().register(
      comfort,
      createHeatAssist({ startDelayMinutes: 20 }),
      pvSurplus,
    );
    const decision = decide({
      config: exampleSite,
      state: winterish({ producingFor: 7 }),
      strategies: strict,
    });
    expect(
      decision.proposed.some((i) => i.strategyId === 'heat-assist'),
    ).toBe(false);
  });
});

describe('helpen bij de cv (besluit 292)', () => {
  const help = (extra: Partial<NonNullable<SiteConfig['cvHelp']>> = {}): SiteConfig => ({
    ...exampleSite,
    cvHelp: { boilerIds: ['nest'], startDelayMinutes: 5, minShortfallC: 0.3, minRunMinutes: CV_HELP_DEFAULTS.minRunMinutes, minRestMinutes: 15, ...extra },
  });
  const helpt = (config: SiteConfig, state: SystemState, id = 'ac-zolder') =>
    decide({ config, state, strategies: defaultStrategies() }).proposed.some((i) => i.strategyId === 'heat-assist' && i.actuatorId === id);
  /** De ketel stookt, de zolder (doel 18°) is te koud, geen zon. */
  const koud = (o: { stookt?: number | null; zolder?: number; airco?: ActuatorState; buiten?: number } = {}): SystemState => {
    const s = buildState({
      gridPowerW: 1500,
      livingRoomC: 20.0,
      atticC: o.zolder ?? 17.5,
      actuators: {
        nest: o.stookt === null ? actuator('off') : actuator('heat', { setpointC: 20, producingFor: o.stookt ?? 10 }),
        ...(o.airco ? { 'ac-zolder': o.airco } : {}),
      },
    });
    return o.buiten == null ? s : { ...s, outdoorTemperatureC: value(o.buiten, NOW) };
  };

  it('de zolder-airco helpt ook, zonder eigen cv in zijn kamer', () => {
    expect(helpt(exampleSite, koud())).toBe(false);
    expect(helpt(help(), koud())).toBe(true);
  });

  it('pas als de ketel lang genoeg stookt, en zijn eigen kamer te koud is', () => {
    expect(helpt(help(), koud({ stookt: 2 }))).toBe(false);
    expect(helpt(help(), koud({ zolder: 17.9 }))).toBe(false);
    expect(helpt(help(), koud({ zolder: 17.7 }))).toBe(true);
  });

  it('alleen als de airco goedkoper is dan de ketel', () => {
    // Bij −10° geeft een airco ongeveer 2 kWh warmte per kWh stroom: 13 ct tegen 16 ct van de ketel.
    expect(helpt(help({ gasEurPerM3: 1.37, electricityEurPerKwh: 0.27 }), koud({ buiten: -10 }))).toBe(true);
    // Goedkoop gas: 6 ct per kWh warmte, dan niet.
    expect(helpt(help({ gasEurPerM3: 0.5, electricityEurPerKwh: 0.27 }), koud({ buiten: -10 }))).toBe(false);
    // Zonder buitentemperatuur vergelijkt hij niet.
    expect(helpt(help({ gasEurPerM3: 0.5, electricityEurPerKwh: 0.27 }), koud())).toBe(true);
  });

  it('stopt pas als zijn kamer op temperatuur is, ook als de ketel al stopte', () => {
    const aan = (min: number) => actuator('heat', { setpointC: 18, minutesAgo: min });
    expect(helpt(help(), koud({ stookt: null, zolder: 17.8, airco: aan(40) }))).toBe(true);
    expect(helpt(help(), koud({ stookt: null, zolder: 18.1, airco: aan(40) }))).toBe(false);
  });

  it('spaart de pomp: eenmaal aan een kwartier, daarna een kwartier uit (besluit 453)', () => {
    expect(helpt(help(), koud({ stookt: null, zolder: 18.4, airco: actuator('heat', { setpointC: 18, minutesAgo: 10 }) }))).toBe(true);
    // Doel gehaald en zijn kwartier om: klaar. Nog te koud: door.
    expect(helpt(help(), koud({ stookt: null, zolder: 18.4, airco: actuator('heat', { setpointC: 18, minutesAgo: 15 }) }))).toBe(false);
    expect(helpt(help(), koud({ stookt: null, zolder: 17.8, airco: actuator('heat', { setpointC: 18, minutesAgo: 15 }) }))).toBe(true);
    expect(helpt(help(), koud({ airco: actuator('off', { minutesAgo: 5 }) }))).toBe(false);
    expect(helpt(help(), koud({ airco: actuator('off', { minutesAgo: 20 }) }))).toBe(true);
  });

  it('draait door (besluit 303): hoger met het verschil tussen zijn eigen meter en de kamer', () => {
    const stand = (airco: ActuatorState) =>
      decide({ config: help(), state: koud({ airco }), strategies: defaultStrategies() }).proposed.find((i) => i.strategyId === 'heat-assist' && i.actuatorId === 'ac-zolder')?.setpointC;
    const uit = (eigen: number | null) => ({ ...actuator('off', { minutesAgo: 20 }), ...(eigen == null ? {} : { ownTemperatureC: value(eigen, NOW) }) });
    // Zonder eigen meter, of als hij de kamer zelf meet: het doel van de kamer.
    expect(stand(uit(null))).toBe(18);
    expect(stand(uit(17.5))).toBe(18);
    // Hoog aan de wand 1,1° warmer: een graad hoger, in halve graden.
    expect(stand(uit(18.6))).toBe(19);
    // Hooguit twee graden.
    expect(stand(uit(22))).toBe(20);
    // Eenmaal aan zakt hij niet terug als zijn eigen meter dichter bij de kamer komt.
    const aan = { ...actuator('heat', { setpointC: 19, minutesAgo: 10 }), ownTemperatureC: value(17.6, NOW) };
    expect(stand(aan)).toBe(19);
  });

  it('een airco die uit staat bij Helpen bij de cv, helpt niet', () => {
    expect(helpt(help({ off: ['ac-zolder'] }), koud())).toBe(false);
  });

  it('niet tijdens voorverwarmen, om het piepje (besluit 281)', () => {
    expect(helpt(help(), { ...koud(), modeOverride: 'voorverwarmen' as const })).toBe(false);
  });

  it('wel tijdens voorverwarmen in een kamer waar de bewoner de airco erbij wil (besluit 457)', () => {
    const c = help();
    const met = { ...c, zones: c.zones.map((z) => ({ ...z, preheatWithAirco: z.id === 'zolder' })) };
    const vroeg = (mode: 'voorverwarmen' | 'nacht') => ({ ...koud({ zolder: 16 }), modeOverride: mode });
    expect(helpt(met, vroeg('voorverwarmen'))).toBe(true);
    expect(helpt(met, vroeg('nacht'))).toBe(false);
  });

  it('rekent de warmteprijs met een tabel per buitentemperatuur', () => {
    expect(copBij(7)).toBeCloseTo(3.5);
    expect(copBij(0)).toBeCloseTo(2.8);
    expect(copBij(-30)).toBeCloseTo(1.75);
    const p = warmtePrijs({ boilerIds: [], startDelayMinutes: 5, minShortfallC: 0.3, minRunMinutes: CV_HELP_DEFAULTS.minRunMinutes, minRestMinutes: 15, gasEurPerM3: 1.37, electricityEurPerKwh: 0.27 }, 3);
    expect(Math.round((p?.ketel ?? 0) * 100)).toBe(16);
    expect(Math.round((p?.airco ?? 0) * 100)).toBe(9);
  });
});

describe('handmatige stand', () => {
  /** Warme zolder én ruim overschot: normaal zou de arbiter gaan koelen. */
  const hot = (extra: Partial<Parameters<typeof buildState>[0]> = {}) =>
    buildState({ gridPowerW: -3000, livingRoomC: 24.5, atticC: 25.0, ...extra });

  it('laat alles met rust zodra de bewoner overneemt', () => {
    const auto = run(hot());
    expect(auto.commands.length).toBeGreaterThan(0);

    const manual = run({ ...hot(), modeOverride: 'handmatig' });
    expect(manual.explanation.mode).toBe('handmatig');
    expect(manual.commands).toEqual([]);
    expect(manual.proposed).toEqual([]);
  });

  it('schakelt een draaiend apparaat niet af, anders dan in nachtmodus', () => {
    const running = {
      'ac-zolder': actuator('cool', { setpointC: 21.5, minutesAgo: 90 }),
    };

    // 's Nachts betekent "niets te doen" dat het uit mag.
    const night = run({
      ...hot({ actuators: running }),
      modeOverride: 'nacht',
    });
    expect(
      night.commands.some(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder',
      ),
    ).toBe(true);

    // Handmatig betekent: afblijven.
    const manual = run({
      ...hot({ actuators: running }),
      modeOverride: 'handmatig',
    });
    expect(manual.commands).toEqual([]);
  });

  it('laat de failsafe wel ingrijpen', () => {
    const decision = run({
      ...hot({
        actuators: {
          'ac-woonkamer': actuator('cool', { setpointC: 21, minutesAgo: 90 }),
        },
        inputHealth: { 'sensor.p1_meter_power': false },
      }),
      modeOverride: 'handmatig',
    });

    expect(decision.explanation.failsafe.active).toBe(true);
    expect(
      decision.commands.some(
        (c) =>
          c.kind === 'setAction' &&
          c.actuatorId === 'ac-woonkamer' &&
          c.action === 'off',
      ),
    ).toBe(true);
  });
});

describe('afbouwen', () => {
  /**
   * Precies de situatie uit het schaduwlogboek: voorverwarmen, een huis dat al
   * ruim warm genoeg is, en beide airco's uit. Er valt niets te bufferen.
   */
  const nothingToDo = (actuators: Partial<Record<string, ActuatorState>> = {}) => ({
    ...buildState({
      gridPowerW: 200,
      livingRoomC: 24.2,
      bathroomC: 22.5,
      atticC: 23.2,
      actuators,
    }),
    modeOverride: 'voorverwarmen' as const,
  });

  it('zet een uitgeschakelde airco niet aan om hem te parkeren', () => {
    // Dit ging live mis: standby werd voorgesteld voor apparaten die al uit
    // stonden, en dan is het geen afbouwen maar aanzetten.
    const decision = run(nothingToDo());
    const touched = decision.commands.filter(
      (c) =>
        'actuatorId' in c &&
        (c.actuatorId === 'ac-woonkamer' || c.actuatorId === 'ac-zolder'),
    );
    expect(touched).toEqual([]);
  });

  it('parkeert een draaiende airco in plaats van hem hard uit te zetten', () => {
    const decision = run(
      nothingToDo({
        'ac-zolder': actuator('cool', { setpointC: 21.5, minutesAgo: 90 }),
      }),
    );
    expect(
      decision.commands.find(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder',
      ),
    ).toMatchObject({ action: 'standby' });

    // Het setpoint gaat omhoog, want hij was aan het koelen.
    expect(
      decision.commands.find(
        (c) => c.kind === 'setSetpoint' && c.actuatorId === 'ac-zolder',
      ),
    ).toMatchObject({ setpointC: 25 });
  });

  it('duwt het setpoint omlaag bij parkeren na verwarmen', () => {
    const decision = run(
      nothingToDo({
        'ac-woonkamer': actuator('heat', { setpointC: 21, minutesAgo: 90 }),
      }),
    );
    expect(
      decision.commands.find(
        (c) => c.kind === 'setSetpoint' && c.actuatorId === 'ac-woonkamer',
      ),
    ).toMatchObject({ setpointC: 18 });
  });

  it('zet een geparkeerd apparaat pas uit als de rustperiode voorbij is', () => {
    const parked = {
      'ac-zolder': actuator('standby', { setpointC: 25, minutesAgo: 90 }),
    };

    const during = run({
      ...nothingToDo(parked),
      timers: {
        stabilisation: { endsAtMs: NOW + 120_000 },
        manualOverride: { endsAtMs: null },
      },
    });
    expect(
      during.commands.some(
        (c) => 'actuatorId' in c && c.actuatorId === 'ac-zolder',
      ),
    ).toBe(false);

    expect(
      run(nothingToDo(parked)).commands.find(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder',
      ),
    ).toMatchObject({ action: 'off' });
  });
});

describe('hooguit één start per beslissing (besluit 68)', () => {
  it('start bij ruim overschot één airco, en houdt de tweede op de stabilisatie', () => {
    // Genoeg zon voor allebei, en allebei te warm.
    const decision = run(buildState({ gridPowerW: -6000, livingRoomC: 24.5, atticC: 25.5 }));
    const starts = decision.commands.filter(
      (c) =>
        c.kind === 'setAction' &&
        (c.actuatorId === 'ac-woonkamer' || c.actuatorId === 'ac-zolder') &&
        c.action === 'cool',
    );
    expect(starts).toHaveLength(1);

    const held = decision.rejected.find(
      (r) => r.intent.actuatorId !== (starts[0] as { actuatorId: string }).actuatorId && r.blockedBy === 'stabilisation_active',
    );
    expect(held?.detail).toBe('er is deze ronde al iets gestart');
  });
});

describe('parkeren start de stabilisatie (besluit 61)', () => {
  const quiet = (actuators: Partial<Record<string, ActuatorState>>) => ({
    ...buildState({ gridPowerW: 200, livingRoomC: 24.2, bathroomC: 22.5, atticC: 23.2, actuators }),
    modeOverride: 'voorverwarmen' as const,
  });
  const timerStart = (d: ReturnType<typeof run>) =>
    d.commands.find((c) => c.kind === 'startTimer' && c.timerId === 'stabilisation');

  it('start de timer wanneer een draaiende airco wordt geparkeerd', () => {
    const decision = run(quiet({ 'ac-zolder': actuator('cool', { setpointC: 21.5, minutesAgo: 90 }) }));
    expect(
      decision.commands.find((c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder'),
    ).toMatchObject({ action: 'standby' });
    expect(timerStart(decision)).toMatchObject({ durationS: 5 * 60 });
  });

  it('start geen timer wanneer een geparkeerde airco uitgaat', () => {
    // Uitzetten na het parkeren is het einde van de stabilisatie, geen nieuwe.
    const decision = run(quiet({ 'ac-zolder': actuator('standby', { setpointC: 25, minutesAgo: 90 }) }));
    expect(
      decision.commands.find((c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder'),
    ).toMatchObject({ action: 'off' });
    expect(timerStart(decision)).toBeUndefined();
  });

  it('start geen timer wanneer er niets verandert', () => {
    expect(timerStart(run(quiet({})))).toBeUndefined();
  });
});

describe('een huis zonder aanwezigheidsbronnen', () => {
  /*
   * `some()` op een lege lijst geeft false, en dat betekende: altijd afwezig,
   * dus altijd de zuinige setpoints. Een installatie waarin niemand
   * `person.`-entiteiten heeft ingesteld zou zichzelf stilzwijgend koud
   * houden. Wanneer we het niet weten, raden we de comfortabele kant.
   */
  const withoutResidents = { ...exampleSite, occupancy: [] };

  it('geldt als bewoond in plaats van als leeg', () => {
    const state = { ...buildState({ livingRoomC: 19.0 }), occupancy: {}, modeOverride: null };
    const decision = decide({
      config: withoutResidents,
      state,
      strategies: defaultStrategies(),
    });
    expect(decision.explanation.occupied).toBe(true);
    expect(decision.explanation.mode).not.toBe('afwezig');
  });

  it('laat een huis mét bronnen gewoon afwezig zijn', () => {
    // De tegenhanger: de lege lijst is de uitzondering, niet de regel.
    const state = { ...buildState({ livingRoomC: 19.0 }), occupancy: {}, modeOverride: null };
    const decision = decide({ config: exampleSite, state, strategies: defaultStrategies() });
    expect(decision.explanation.occupied).toBe(false);
  });
});

describe('koelen tijdens afwezigheid', () => {
  /** Warm huis, niemand thuis, zon op het dak. */
  const awayAndWarm = () => ({
    ...buildState({ gridPowerW: -2500, livingRoomC: 24.0, atticC: 24.5 }),
    occupancy: {},
    modeOverride: null,
  });

  it('koelt voor op gratis zon terwijl het huis leeg is', () => {
    const decision = run(awayAndWarm());
    expect(decision.explanation.mode).toBe('afwezig');
    expect(decision.explanation.occupied).toBe(false);
    expect(
      decision.commands.some((c) => c.kind === 'setAction' && c.action === 'cool'),
    ).toBe(true);
  });

  it('doet dat niet zonder zon, ook al is het warm', () => {
    const decision = run({
      ...awayAndWarm(),
      sunAboveHorizon: value(false, NOW),
    });
    expect(
      decision.commands.some((c) => c.kind === 'setAction' && c.action === 'cool'),
    ).toBe(false);
  });

  it('vraagt de ketel niet om te koelen', () => {
    // De Nest kan alleen verwarmen. Zonder de capaciteitscontrole in comfort
    // zou hij elke ronde een koelvoorstel krijgen dat de arbiter afwijst.
    const decision = run(awayAndWarm());
    expect(
      decision.proposed.some((i) => i.actuatorId === 'nest' && i.action === 'cool'),
    ).toBe(false);
    expect(
      decision.rejected.some((r) => r.blockedBy === 'capability_missing'),
    ).toBe(false);
  });
});

describe('het comfortplafond (besluit 50)', () => {
  /** Dezelfde woning, met een plafond op de woonkamer. */
  function withCeiling(ceiling: number | undefined): SiteConfig {
    return {
      ...exampleSite,
      zones: exampleSite.zones.map((z) => {
        if (z.id !== 'woonkamer') return z;
        const { comfortMaxC: _omitted, ...rest } = z;
        return ceiling == null ? rest : { ...rest, comfortMaxC: ceiling };
      }),
    };
  }

  const decideWith = (config: SiteConfig, state: SystemState) =>
    decide({ config, state, strategies: defaultStrategies() });

  /** Warm, en de zon betaalt niets: het huis voert 500 W in. */
  const hotAndCloudy = (o: Overrides = {}) =>
    buildState({ gridPowerW: 500, livingRoomC: 27.0, ...o });

  it('koelt zonder plafond niet op netstroom, hoe warm het ook is', () => {
    // Het gat zoals het was: de airco is assist, en assist draait op overschot.
    const decision = decideWith(withCeiling(undefined), hotAndCloudy());

    const cools = decision.commands.some(
      (c) => c.kind === 'setAction' && c.actuatorId === 'ac-woonkamer' && c.action === 'cool',
    );
    expect(cools).toBe(false);
  });

  it('koelt met een plafond wel, en laat zich daarbij niet door het budget tegenhouden', () => {
    const decision = decideWith(withCeiling(26), hotAndCloudy());

    const accepted = decision.accepted.find(
      (i) => i.actuatorId === 'ac-woonkamer' && i.action === 'cool',
    );
    expect(accepted?.strategyId).toBe('comfort');
    expect(accepted?.budgetW).toBe(0);
    expect(
      decision.rejected.some(
        (r) =>
          r.intent.actuatorId === 'ac-woonkamer' &&
          r.intent.strategyId === 'comfort' &&
          r.blockedBy === 'insufficient_power_budget',
      ),
    ).toBe(false);
  });

  it('koelt tot het plafond en niet door naar het koeldoel', () => {
    // Het verschil tussen "het mag niet warmer worden" en "het moet hier
    // naartoe". Het koeldoel van de woonkamer is 22; op netstroom daarheen
    // koelen zou het grootste deel van de rekening zijn.
    const decision = decideWith(withCeiling(26), hotAndCloudy());

    const accepted = decision.accepted.find(
      (i) => i.actuatorId === 'ac-woonkamer' && i.strategyId === 'comfort',
    );
    expect(accepted?.setpointC).toBe(26);
  });

  it('slaat pas aan boven het plafond plus de schakelband', () => {
    // onDelta is 0,3 voor de woonkamer. Op 26,2 nog niet, op 26,3 wel.
    const justBelow = decideWith(withCeiling(26), hotAndCloudy({ livingRoomC: 26.2 }));
    const justAbove = decideWith(withCeiling(26), hotAndCloudy({ livingRoomC: 26.3 }));

    const comfortCools = (d: ReturnType<typeof decideWith>) =>
      d.accepted.some((i) => i.actuatorId === 'ac-woonkamer' && i.strategyId === 'comfort');
    expect(comfortCools(justBelow)).toBe(false);
    expect(comfortCools(justAbove)).toBe(true);
  });

  it('houdt vast tot onder het plafond min de uitschakelband', () => {
    // Al aan het koelen, op 25,9: offDelta 0,2 betekent doorgaan tot onder 25,8.
    // Zonder deze band zou hij op het plafond zelf klapperen.
    const decision = decideWith(
      withCeiling(26),
      hotAndCloudy({
        livingRoomC: 25.9,
        actuators: { 'ac-woonkamer': actuator('cool', { setpointC: 26, powerW: 850 }) },
      }),
    );

    expect(
      decision.accepted.some(
        (i) => i.actuatorId === 'ac-woonkamer' && i.strategyId === 'comfort',
      ),
    ).toBe(true);
  });

  it('geeft een zone met een koelende primary geen tweede voorstel', () => {
    // Kan de primary zelf koelen, dan verdedigt het koeldoel al een strengere
    // grens. Een tweede voorstel zou alleen maar afgewezen worden.
    const config: SiteConfig = {
      ...withCeiling(26),
      actuators: exampleSite.actuators.map((a) =>
        a.id === 'nest' ? { ...a, capabilities: { ...a.capabilities, canCool: true } } : a,
      ),
    };
    const decision = decideWith(config, hotAndCloudy());

    const byComfort = decision.proposed.filter(
      (i) => i.zoneId === 'woonkamer' && i.strategyId === 'comfort' && i.action === 'cool',
    );
    expect(byComfort.map((i) => i.actuatorId)).toEqual(['nest']);
  });
});

describe('starten vraagt meer dan draaien (besluit 51)', () => {
  // Alleen de zolder wil koelen: de woonkamer staat op 21,0 en valt daarmee net
  // buiten zijn bufferband. `startSurplusW` is 1000, `resumeSurplusW` 600.
  const atticRejection = (d: ReturnType<typeof run>) =>
    d.rejected.find((r) => r.intent.actuatorId === 'ac-zolder')?.blockedBy;
  const atticStart = (d: ReturnType<typeof run>) =>
    d.commands.some(
      (c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder' && c.action === 'cool',
    );

  it('start niet op een overschot dat het apparaat net dekt', () => {
    // 900 W overschot is genoeg voor de 750 W van de zolder-airco, maar geen
    // marge: een wolk later draait hij een kwartier op netstroom.
    const d = run(buildState({ gridPowerW: -900 }));
    expect(atticStart(d)).toBe(false);
    expect(atticRejection(d)).toBe('start_threshold_not_met');
  });

  it('start wel zodra de marge er is', () => {
    const d = run(buildState({ gridPowerW: -1000 }));
    expect(atticStart(d)).toBe(true);
  });

  it('laat een draaiend apparaat door op de tolerantie, zonder startdrempel', () => {
    // 30 W invoer, 750 W eigen opname: 770 W budget voor een claim van 750.
    // Uitschakelen voor een dip van 30 W zou duurder zijn dan doordraaien.
    const d = run(
      buildState({
        gridPowerW: 30,
        actuators: { 'ac-zolder': actuator('cool', { setpointC: 21.5, powerW: 750 }) },
      }),
    );
    expect(d.accepted.some((i) => i.actuatorId === 'ac-zolder' && i.action === 'cool')).toBe(true);
    expect(atticRejection(d)).toBeUndefined();
  });

  it('laat een geparkeerd apparaat hervatten op de lagere drempel', () => {
    // 800 W vrij: onder de startdrempel, boven de hervatdrempel. Een koude
    // start wacht, een apparaat dat net geparkeerd werd pakt het weer op.
    const cold = run(buildState({ gridPowerW: -800 }));
    const parked = run(
      buildState({
        gridPowerW: -800,
        actuators: { 'ac-zolder': actuator('standby', { setpointC: 25, minutesAgo: 10 }) },
      }),
    );
    expect(atticRejection(cold)).toBe('start_threshold_not_met');
    expect(atticStart(parked)).toBe(true);
  });
});

describe('wie zelf ingrijpt, wordt met rust gelaten (besluit 74)', () => {
  /** Warm, ruim overschot: zonder ingreep koelen beide airco's mee. */
  const sunny = (extra: Partial<Parameters<typeof buildState>[0]> = {}) =>
    buildState({ gridPowerW: -3000, livingRoomC: 24.5, atticC: 25.0, ...extra });
  const takenOver = (untilMs: number | null) => ({
    'ac-woonkamer': { sinceMs: NOW - 10 * 60_000, untilMs },
  });
  const touches = (d: ReturnType<typeof run>, id: string) =>
    d.commands.some((c) => 'actuatorId' in c && c.actuatorId === id);

  it('stuurt een overgenomen apparaat niets, en regelt de rest gewoon door', () => {
    const decision = run({
      ...sunny({ actuators: { 'ac-woonkamer': actuator('cool', { setpointC: 20, minutesAgo: 10 }) } }),
      residentOverrides: takenOver(NOW + 3_600_000),
    });
    expect(touches(decision, 'ac-woonkamer')).toBe(false);
    expect(
      decision.rejected.some(
        (r) => r.intent.actuatorId === 'ac-woonkamer' && r.blockedBy === 'resident_override',
      ),
    ).toBe(true);
    // De zolder koelt gewoon op de zon.
    expect(
      decision.commands.some(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder' && c.action === 'cool',
      ),
    ).toBe(true);
  });

  it('bouwt een overgenomen apparaat ook niet af, ook niet zonder zon', () => {
    const decision = run({
      ...buildState({
        gridPowerW: 2000,
        livingRoomC: 23.0,
        actuators: { 'ac-woonkamer': actuator('cool', { setpointC: 21, minutesAgo: 90 }) },
      }),
      residentOverrides: takenOver(null),
    });
    expect(touches(decision, 'ac-woonkamer')).toBe(false);
  });

  it('pakt het apparaat weer op zodra de ingreep is afgelopen', () => {
    const state = buildState({
      gridPowerW: 2000,
      livingRoomC: 23.0,
      actuators: { 'ac-woonkamer': actuator('cool', { setpointC: 21, minutesAgo: 90 }) },
    });
    const decision = run({ ...state, residentOverrides: takenOver(NOW - 60_000) });
    // Zonder zon en zonder vraag: parkeren, zoals zonder ingreep.
    expect(
      decision.commands.some(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-woonkamer' && c.action === 'standby',
      ),
    ).toBe(true);
    expect(decision.explanation.overrides).toBeUndefined();
  });

  it('laat de failsafe wel ingrijpen', () => {
    const decision = run({
      ...sunny({
        actuators: { 'ac-woonkamer': actuator('cool', { setpointC: 20, minutesAgo: 90 }) },
        inputHealth: { 'sensor.p1_meter_power': false },
      }),
      residentOverrides: takenOver(null),
    });
    expect(decision.explanation.failsafe.active).toBe(true);
    expect(
      decision.commands.some(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-woonkamer' && c.action === 'off',
      ),
    ).toBe(true);
  });

  it('telt het verbruik van een overgenomen apparaat niet als ruimte voor een ander', () => {
    const decision = run({
      ...sunny({
        gridPowerW: -200,
        actuators: {
          'ac-woonkamer': actuator('cool', { setpointC: 20, powerW: 800, minutesAgo: 30 }),
        },
      }),
      residentOverrides: takenOver(NOW + 3_600_000),
    });
    // 200 W teruglevering en 50 W tolerantie; de 800 W van de woonkamer is van de bewoner.
    expect(decision.explanation.budget.reclaimableW).toBe(0);
    expect(decision.explanation.budget.availableW).toBe(250);
    expect(
      decision.commands.some(
        (c) => c.kind === 'setAction' && c.actuatorId === 'ac-zolder' && c.action === 'cool',
      ),
    ).toBe(false);
  });

  it('zet de ingreep in de uitleg, en laat de uitleg zonder ingreep ongemoeid', () => {
    const taken = run({ ...sunny(), residentOverrides: takenOver(NOW + 3_600_000) });
    expect(taken.explanation.overrides).toEqual([
      { actuatorId: 'ac-woonkamer', sinceMs: NOW - 10 * 60_000, untilMs: NOW + 3_600_000 },
    ]);
    expect('overrides' in run(sunny()).explanation).toBe(false);
  });
});

describe('het stroombudget per fase (besluit 78)', () => {
  /** Stroom en spanning per fase in de toestand; weglaten is "geen meting". */
  const withPhases = (state: SystemState, phases: Record<string, { a?: number; v?: number }>): SystemState => ({
    ...state,
    power: {
      ...state.power,
      phases: Object.fromEntries(
        Object.entries(phases).map(([id, p]) => [
          id,
          {
            currentA: p.a == null ? unavailable<number>() : value(p.a, NOW),
            voltageV: p.v == null ? unavailable<number>('missing') : value(p.v, NOW),
          },
        ]),
      ),
    },
  });

  /** Warm in de woonkamer: het comfortplafond van 26° start de airco, ook op netstroom. */
  const hot = (gridPowerW: number) => buildState({ gridPowerW, livingRoomC: 27.0 });
  const blocked = (d: ReturnType<typeof run>) =>
    d.rejected.find((r) => r.intent.actuatorId === 'ac-woonkamer' && r.blockedBy === 'insufficient_current_budget');
  const starts = (d: ReturnType<typeof run>) =>
    d.commands.some((c) => c.kind === 'setAction' && c.actuatorId === 'ac-woonkamer' && c.action === 'cool');

  it('start niet als de stroom op de ene fase boven de zekering min de marge zou komen', () => {
    // 1 × 35 A, marge 2: grens 33 A. 31 A gemeten + 900 W / 230 V = 3,9 A.
    const d = run(withPhases(hot(7000), { L1: { a: 31, v: 230 } }));
    expect(starts(d)).toBe(false);
    expect(blocked(d)?.detail).toBe('fase L1: 3.9 A gevraagd, 2.0 A over (gemeten)');
    expect(d.explanation.phases).toEqual([{ id: 'L1', currentA: 31, limitA: 33, bron: 'gemeten' }]);
  });

  it('rekent met het typeplaatje als dat er is, niet met wat het apparaat van het budget vraagt (besluit 178)', () => {
    // 28 A gemeten, grens 33 A: 900 W (3,9 A) past, 1.400 W op het typeplaatje (6,1 A) niet.
    const metPlaatje: SiteConfig = { ...exampleSite, actuators: exampleSite.actuators.map((a) => (a.id === 'ac-woonkamer' ? { ...a, power: { ...a.power, ratedW: 1400 } } : a)) };
    const toestand = withPhases(hot(6000), { L1: { a: 28, v: 230 } });
    expect(starts(run(toestand))).toBe(true);
    const d = decide({ config: metPlaatje, state: toestand, strategies: defaultStrategies() });
    expect(starts(d)).toBe(false);
    expect(blocked(d)?.detail).toBe('fase L1: 6.1 A gevraagd, 5.0 A over (gemeten)');
  });

  it('laat een airco die al draait doorgaan: dan telt wat de meter meet, niet het hoogste vermogen (besluit 454)', () => {
    const grote: SiteConfig = { ...exampleSite, actuators: exampleSite.actuators.map((a) => (a.id === 'ac-woonkamer' ? { ...a, power: { ...a.power, ratedW: 3300 } } : a)) };
    const toestand = withPhases(hot(6000), { L1: { a: 28, v: 230 } });
    const uit = decide({ config: grote, state: toestand, strategies: defaultStrategies() });
    expect(blocked(uit)?.detail).toBe('fase L1: 14.3 A gevraagd, 5.0 A over (gemeten)');
    const ac = toestand.actuators['ac-woonkamer']!;
    const draait: SystemState = { ...toestand, actuators: { ...toestand.actuators, 'ac-woonkamer': { ...ac, action: value('cool', NOW) } } };
    const d = decide({ config: grote, state: draait, strategies: defaultStrategies() });
    expect(blocked(d)).toBeUndefined();
    expect(d.accepted.some((i) => i.actuatorId === 'ac-woonkamer' && i.action === 'cool')).toBe(true);
  });

  it('start wel als er genoeg stroom over is', () => {
    const d = run(withPhases(hot(4000), { L1: { a: 18, v: 230 } }));
    expect(starts(d)).toBe(true);
    expect(blocked(d)).toBeUndefined();
  });

  it('laat bij teruglevering op één fase starten: dan wordt de stroom door de zekering kleiner', () => {
    // 6 kW terug is 26 A de andere kant op; een airco erbij maakt dat 22 A.
    const d = run(withPhases(buildState({ gridPowerW: -6000, livingRoomC: 24.5 }), { L1: { a: 26, v: 230 } }));
    expect(blocked(d)).toBeUndefined();
    expect(starts(d)).toBe(true);
  });

  it('kijkt bij drie fasen naar elke fase, en telt het apparaat overal mee', () => {
    const three: SiteConfig = {
      ...exampleSite,
      grid: {
        marginA: 2,
        phases: ['L1', 'L2', 'L3'].map((id) => ({ id, current: { adapter: 'homeassistant', id: `sensor.${id}` }, maxA: 25 })),
      },
    };
    const state = withPhases(hot(3000), { L1: { a: 10 }, L2: { a: 21 }, L3: { a: 5 } });
    const d = decide({ config: three, state, strategies: defaultStrategies() });
    expect(blocked(d)?.detail).toBe('fase L2: 3.9 A gevraagd, 2.0 A over (gemeten)');
    // Bij drie fasen is de richting per fase onbekend: teruglevering helpt dan niet.
    const exporting = decide({ config: three, state: withPhases(buildState({ gridPowerW: -3000, livingRoomC: 27 }), { L1: { a: 10 }, L2: { a: 21 }, L3: { a: 5 } }), strategies: defaultStrategies() });
    expect(blocked(exporting)).toBeDefined();
  });

  it('schat uit het netvermogen als de stroommeting ontbreekt, en zegt dat erbij', () => {
    // 7 kW afname is 30,4 A; met de airco erbij 34,3 A.
    const d = run(withPhases(hot(7000), { L1: {} }));
    expect(blocked(d)?.detail).toBe('fase L1: 3.9 A gevraagd, 2.6 A over (geschat)');
    expect(d.explanation.phases?.[0]?.bron).toBe('geschat');
  });

  it('start niets als stroom en netvermogen allebei ontbreken, en zegt waarom', () => {
    const noGrid: SystemState = { ...hot(0), power: { gridPowerW: unavailable<number>() } };
    const d = run(withPhases(noGrid, { L1: {} }));
    expect(starts(d)).toBe(false);
    expect(blocked(d)?.detail).toBe('fase L1: geen stroommeting en geen netvermogen, dus niet starten');
  });

  it('houdt uitschakelen en terugschakelen nooit tegen, ook boven de zekering', () => {
    // De airco draait, de kamer is koel genoeg, en de stroom staat al boven de grens.
    const running = buildState({
      gridPowerW: 9000,
      livingRoomC: 20.0,
      actuators: { 'ac-woonkamer': actuator('cool', { setpointC: 21, powerW: 900 }) },
    });
    const d = run(withPhases(running, { L1: { a: 40, v: 230 } }));
    // Een start van een ander apparaat mag hier wel geweigerd worden (de Nest wil
    // verwarmen); afbouwen nooit.
    expect(
      d.rejected.some(
        (r) => r.blockedBy === 'insufficient_current_budget' && (r.intent.action === 'off' || r.intent.action === 'standby'),
      ),
    ).toBe(false);
    expect(
      d.commands.some((c) => c.kind === 'setAction' && c.actuatorId === 'ac-woonkamer' && (c.action === 'standby' || c.action === 'off')),
    ).toBe(true);
  });

  it('verandert niets zonder aansluiting in de configuratie', () => {
    const { grid: _g, ...without } = exampleSite;
    const d = decide({ config: without, state: withPhases(hot(9000), { L1: { a: 40 } }), strategies: defaultStrategies() });
    expect(blocked(d)).toBeUndefined();
    expect('phases' in d.explanation).toBe(false);
  });
});

/*
 * Ook op zon (besluit 132): een primary die ook op zon mag, zoals elektrische
 * vloerverwarming. Comfort regelt hem gewoon; is er zon over, dan verwarmt hij
 * door tot boven het doel. Zonder de vlag verandert er niets.
 */
describe('een primary die ook op zon mag (besluit 132)', () => {
  const opZon: SiteConfig = {
    ...exampleSite,
    actuators: exampleSite.actuators.map((a) => (a.id === 'badkamer' ? { ...a, onSurplus: true, power: { ...a.power, estimatedW: 1150 } } : a)),
    zones: exampleSite.zones.map((z) => (z.id === 'badkamer' ? { ...z, buffering: { ...z.buffering, enabled: true, bandC: 1 } } : z)),
  };
  const decideWith = (config: SiteConfig, state: SystemState) => decide({ config, state, strategies: defaultStrategies() });
  const voorBadkamer = (d: ReturnType<typeof decideWith>) => [...d.accepted, ...d.rejected.map((r) => r.intent)].filter((i) => i.actuatorId === 'badkamer');

  it('verwarmt op zon door, ook als comfort tevreden is', () => {
    const d = decideWith(opZon, buildState({ gridPowerW: -4000, bathroomC: 18.4 }));
    const zon = d.accepted.find((i) => i.actuatorId === 'badkamer' && i.strategyId === 'pv-surplus');
    expect(zon?.action).toBe('heat');
    expect(zon?.budgetW).toBe(1150);
    // Comfort zet hem niet uit: dan kwam de zon er nooit aan.
    expect(voorBadkamer(d).some((i) => i.strategyId === 'comfort' && i.action === 'off')).toBe(false);
  });

  it('doet zonder zon over niets extra', () => {
    const d = decideWith(opZon, buildState({ gridPowerW: 500, bathroomC: 18.4 }));
    expect(d.accepted.some((i) => i.actuatorId === 'badkamer' && i.action === 'heat')).toBe(false);
  });

  it('verandert niets zonder de vlag', () => {
    const d = decideWith(exampleSite, buildState({ gridPowerW: -4000, bathroomC: 18.4 }));
    expect(voorBadkamer(d).some((i) => i.strategyId === 'pv-surplus')).toBe(false);
    expect(voorBadkamer(d).some((i) => i.strategyId === 'comfort' && i.action === 'off')).toBe(true);
  });
});

/* Voorrang per richting (besluit 134): bij koelen een andere volgorde dan bij verwarmen. */
describe('voorrang bij koelen en bij verwarmen (besluit 134)', () => {
  const decideWith = (config: SiteConfig, state: SystemState) => decide({ config, state, strategies: defaultStrategies() });
  // Warm, maar onder nooit warmer dan: alleen koelen op zon, en zon voor één airco.
  const warm = () => buildState({ gridPowerW: -1000, livingRoomC: 23.5, atticC: 24.5 });
  const wie = (config: SiteConfig) => decideWith(config, warm()).accepted.filter((i) => i.action === 'cool').map((i) => i.actuatorId);

  it('koelt bij weinig zon eerst de kamer die bij koelen voorgaat', () => {
    // Zonder voorrang per richting gaat de woonkamer voor, zoals altijd.
    expect(wie(exampleSite)[0]).toBe('ac-woonkamer');
    const zolderEerst: SiteConfig = {
      ...exampleSite,
      zones: exampleSite.zones.map((z) => (z.id === 'zolder' ? { ...z, priorityByAction: { cool: 1 } } : z.id === 'woonkamer' ? { ...z, priorityByAction: { cool: 2 } } : z)),
    };
    expect(wie(zolderEerst)[0]).toBe('ac-zolder');
  });
});

describe('de thuisaccu in de schaduw (besluit 274)', () => {
  it('rekent wat de accu met zon laadt als zon over, alleen in de uitleg', () => {
    // De accu neemt alle zon op: het net staat op nul, en de woonkamer is warm.
    const state = buildState({ gridPowerW: 0, livingRoomC: 24.0 });
    const echt = run(state);
    expect(echt.commands.filter((c) => c.kind === 'setAction' && c.action === 'cool')).toHaveLength(0);
    expect(echt.explanation.accu).toBeUndefined();
    // Met 1.500 W in de accu zou de woonkamer koelen; het echte besluit blijft hetzelfde.
    const met = run({ ...state, power: { ...state.power, accuZonW: 1500 } });
    expect(met.commands).toEqual(echt.commands);
    expect(met.explanation.budget).toEqual(echt.explanation.budget);
    expect(met.explanation.accu).toEqual({ zonW: 1500, apparaten: ['ac-woonkamer'], opZon: [] });
    // Een paar watt is ruis: dan geen schaduw.
    expect(run({ ...state, power: { ...state.power, accuZonW: 60 } }).explanation.accu).toBeUndefined();
  });

  it('weet wat de accu met zon laadt: niet wat van het net komt, en nooit meer dan de zon', () => {
    const state = (net: number, zon: number | null) => ({ ...buildState({ gridPowerW: net }), solarProductionW: zon == null ? unavailable<number>('missing') : value(zon, NOW) });
    expect(withAccu(state(0, 3000), 1500).power.accuZonW).toBe(1500);
    expect(withAccu(state(500, 3000), 1500).power.accuZonW).toBe(1000);
    expect(withAccu(state(0, 400), 1500).power.accuZonW).toBe(400);
    expect(withAccu(state(0, null), 1500).power.accuZonW).toBeUndefined();
    expect(withAccu(state(0, 3000), -800).power.accuZonW).toBeUndefined();
    expect(withAccu(state(0, 3000), null).power.accuZonW).toBeUndefined();
  });
});
