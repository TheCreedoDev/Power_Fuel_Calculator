import { describe, expect, it } from 'vitest';
import { applianceKwhPerMonth, calculate, type Inputs } from '../src/calc';

const base: Inputs = {
  appliances: [{ name: 'Heater', watts: 1000, quantity: 1, hoursPerDay: 10 }],
  daysPerMonth: 30,
  gridSharePercent: 50,
  tariffPerKwh: 200,
  vatPercent: 7.5,
  fuelPricePerLitre: 1000,
  litresPerHour: 1,
  generatorHoursPerDay: 4,
  generatorLoadKw: 1,
  generatorKva: 2.5,
  maintenancePerMonth: 5000,
};

describe('calculate', () => {
  it('computes grid and generator costs', () => {
    const r = calculate(base);
    expect(r.totalKwh).toBe(300);
    expect(r.gridCost).toBeCloseTo(32250); // 150 kWh x 200 x 1.075
    expect(r.litres).toBe(120);
    expect(r.generatorCost).toBe(125000);
    expect(r.totalCost).toBeCloseTo(157250);
    expect(r.annualCost).toBeCloseTo(1887000);
    expect(r.generatorCostPerKwh).toBeCloseTo(125000 / 120);
    expect(r.overloaded).toBe(false);
  });

  it('flags an overloaded generator', () => {
    expect(calculate({ ...base, generatorLoadKw: 2.1 }).overloaded).toBe(true);
  });

  it('handles a generator that is not running', () => {
    expect(calculate({ ...base, generatorHoursPerDay: 0 }).generatorCostPerKwh).toBeNull();
  });

  it('rejects negative, invalid and impossible values', () => {
    expect(applianceKwhPerMonth({ name: 'x', watts: -5, quantity: 1, hoursPerDay: 1 }, 30)).toBe(0);
    expect(applianceKwhPerMonth({ name: 'x', watts: NaN, quantity: 1, hoursPerDay: 1 }, 30)).toBe(0);
    expect(applianceKwhPerMonth({ name: 'x', watts: 1000, quantity: 1, hoursPerDay: 99 }, 30)).toBe(720);
  });
});
