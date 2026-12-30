import type { Inputs } from './calc';

/**
 * Starting values only, checked late December 2026 for Lagos.
 * Users can edit all of them in the app. Fuel prices change often.
 */
export const FUEL_PRICES = { petrol: 1200, diesel: 1600 } as const;

export const DEFAULTS: Inputs = {
  appliances: [
    { name: 'LED bulbs', watts: 10, quantity: 8, hoursPerDay: 6 },
    { name: 'Ceiling fans', watts: 70, quantity: 3, hoursPerDay: 10 },
    { name: 'Refrigerator', watts: 150, quantity: 1, hoursPerDay: 12 },
    { name: 'Television', watts: 100, quantity: 1, hoursPerDay: 6 },
  ],
  daysPerMonth: 30,
  gridSharePercent: 75,
  tariffPerKwh: 209.5,
  vatPercent: 7.5,
  fuelPricePerLitre: FUEL_PRICES.petrol,
  litresPerHour: 1.2,
  generatorHoursPerDay: 5,
  generatorLoadKw: 1,
  generatorKva: 2.5,
  maintenancePerMonth: 8000,
};
