/** De naam van een koppeling voor een losse meter, zoals bij Aranet. */

import { describe, expect, it } from 'vitest';

import { metKoppelingNaam } from '../src/web/koppelingnaam.js';

const d = (id: string, name: string, entry: string, name_by_user: string | null = null) => ({ id, area_id: null, name, name_by_user, config_entries: [entry] });
const namen = (x: ReturnType<typeof metKoppelingNaam>) => x.map((y) => y.name_by_user ?? y.name);

describe('de naam van een koppeling', () => {
  it('geldt voor een losse meter zonder eigen naam', () => {
    const uit = metKoppelingNaam([d('a', 'Aranet4 021C3', 'e1'), d('b', 'Aranet4 02209', 'e2', 'Meter salon')], [{ entry_id: 'e1', domain: 'aranet', title: 'Sensor woonkamer' }, { entry_id: 'e2', domain: 'aranet', title: 'Iets anders' }]);
    // De naam die de bewoner aan het apparaat gaf, gaat voor.
    expect(namen(uit)).toEqual(['Sensor woonkamer', 'Meter salon']);
  });

  it('geldt niet bij twee apparaten achter een koppeling, en niet voor andere diensten', () => {
    const uit = metKoppelingNaam([d('a', 'Meter 1', 'e1'), d('b', 'Meter 2', 'e1'), d('c', 'Forecast', 'e3')], [{ entry_id: 'e1', domain: 'aranet', title: 'Boven' }, { entry_id: 'e3', domain: 'met', title: 'Home' }]);
    expect(namen(uit)).toEqual(['Meter 1', 'Meter 2', 'Forecast']);
    expect(namen(metKoppelingNaam([d('a', 'Meter 1', 'e1')], []))).toEqual(['Meter 1']);
  });
});
