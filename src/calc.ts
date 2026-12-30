export interface Appliance {
  name: string;
  watts: number;
  quantity: number;
  hoursPerDay: number;
}

export interface Inputs {
  appliances: Appliance[];
  daysPerMonth: number;
  gridSharePercent: number;
  tariffPerKwh: number;
  vatPercent: number;
  fuelPricePerLitre: number;
  litresPerHour: number;
  generatorHoursPerDay: number;
  generatorLoadKw: number;
  generatorKva: number;
  maintenancePerMonth: number;
}

export interface Results {
  totalKwh: number;
  gridKwh: number;
  gridCost: number;
  litres: number;
  fuelCost: number;
  generatorCost: number;
  totalCost: number;
  annualCost: number;
  gridCostPerKwh: number;
  generatorCostPerKwh: number | null;
  overloaded: boolean;
}

/** Typical power factor for small generators, used to convert kVA to kW. */
export const POWER_FACTOR = 0.8;

/** Treats blank, negative and non-numeric input as zero. */
const clamp = (n: number, max = Number.MAX_SAFE_INTEGER): number =>
  Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;

export function applianceKwhPerMonth(a: Appliance, days: number): number {
  return (clamp(a.watts) * clamp(a.quantity) * clamp(a.hoursPerDay, 24) * clamp(days, 31)) / 1000;
}

export function calculate(i: Inputs): Results {
  const days = clamp(i.daysPerMonth, 31);
  const totalKwh = i.appliances.reduce((sum, a) => sum + applianceKwhPerMonth(a, days), 0);

  const gridCostPerKwh = clamp(i.tariffPerKwh) * (1 + clamp(i.vatPercent, 100) / 100);
  const gridKwh = totalKwh * (clamp(i.gridSharePercent, 100) / 100);
  const gridCost = gridKwh * gridCostPerKwh;

  const hours = clamp(i.generatorHoursPerDay, 24) * days;
  const litres = clamp(i.litresPerHour) * hours;
  const fuelCost = litres * clamp(i.fuelPricePerLitre);
  const generatorCost = fuelCost + clamp(i.maintenancePerMonth);
  const generatorKwh = clamp(i.generatorLoadKw) * hours;

  const totalCost = gridCost + generatorCost;

  return {
    totalKwh,
    gridKwh,
    gridCost,
    litres,
    fuelCost,
    generatorCost,
    totalCost,
    annualCost: totalCost * 12,
    gridCostPerKwh,
    generatorCostPerKwh: generatorKwh > 0 ? generatorCost / generatorKwh : null,
    overloaded: clamp(i.generatorLoadKw) > clamp(i.generatorKva) * POWER_FACTOR,
  };
}
