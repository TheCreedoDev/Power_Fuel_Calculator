import './style.css';
import { applianceKwhPerMonth, calculate, type Appliance, type Inputs } from './calc';
import { DEFAULTS, FUEL_PRICES } from './defaults';

const STORAGE_KEY = 'power-fuel-calculator:v1';
type NumericKey = Exclude<keyof Inputs, 'appliances'>;

function load(): Inputs {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved && Array.isArray(saved.appliances)) return { ...structuredClone(DEFAULTS), ...saved };
  } catch {
    // Storage unavailable or corrupt: fall back to defaults.
  }
  return structuredClone(DEFAULTS);
}

let state = load();

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The calculator still works without saving.
  }
}

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 1 });
const fields = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-key]'));
const rows = $<HTMLTableSectionElement>('appliances');

function render(): void {
  const r = calculate(state);
  $('totalCost').textContent = naira.format(r.totalCost);
  $('annualCost').textContent = naira.format(r.annualCost);
  $('totalKwh').textContent = `${num.format(r.totalKwh)} kWh`;
  $('gridCost').textContent = `${naira.format(r.gridCost)} (${num.format(r.gridKwh)} kWh)`;
  $('generatorCost').textContent = `${naira.format(r.generatorCost)} (${num.format(r.litres)} litres)`;
  $('gridRate').textContent = `${naira.format(r.gridCostPerKwh)} per kWh`;
  $('generatorRate').textContent =
    r.generatorCostPerKwh === null ? 'Not running' : `${naira.format(r.generatorCostPerKwh)} per kWh`;
  $<HTMLProgressElement>('gridShare').value = r.totalCost > 0 ? r.gridCost / r.totalCost : 0;
  $('warning').hidden = !r.overloaded;

  rows.querySelectorAll('tr').forEach((tr, index) => {
    const appliance = state.appliances[index];
    const cell = tr.querySelector('.kwh');
    if (appliance && cell) cell.textContent = num.format(applianceKwhPerMonth(appliance, state.daysPerMonth));
  });
}

function update(): void {
  save();
  render();
}

function applianceRow(a: Appliance, index: number): HTMLTableRowElement {
  const tr = document.createElement('tr');
  const columns: [keyof Appliance, string][] = [
    ['name', 'Appliance'],
    ['watts', 'Watts'],
    ['quantity', 'Quantity'],
    ['hoursPerDay', 'Hours per day'],
  ];
  for (const [key, label] of columns) {
    const input = document.createElement('input');
    input.type = key === 'name' ? 'text' : 'number';
    if (key !== 'name') input.min = '0';
    input.value = String(a[key]);
    input.setAttribute('aria-label', `${label}, row ${index + 1}`);
    input.addEventListener('input', () => {
      if (key === 'name') a.name = input.value;
      else a[key] = Number(input.value);
      update();
    });
    tr.insertCell().append(input);
  }
  tr.insertCell().className = 'kwh';
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Remove';
  remove.addEventListener('click', () => {
    state.appliances.splice(index, 1);
    drawForm();
    update();
  });
  tr.insertCell().append(remove);
  return tr;
}

function drawForm(): void {
  for (const input of fields) input.value = String(state[input.dataset.key as NumericKey]);
  rows.replaceChildren(...state.appliances.map(applianceRow));
}

for (const input of fields) {
  input.addEventListener('input', () => {
    state[input.dataset.key as NumericKey] = Number(input.value);
    update();
  });
}

$<HTMLSelectElement>('fuelType').addEventListener('change', (event) => {
  const type = (event.target as HTMLSelectElement).value as keyof typeof FUEL_PRICES | '';
  if (!type) return;
  state.fuelPricePerLitre = FUEL_PRICES[type];
  drawForm();
  update();
});

$('add').addEventListener('click', () => {
  state.appliances.push({ name: 'New appliance', watts: 100, quantity: 1, hoursPerDay: 1 });
  drawForm();
  update();
});

$('reset').addEventListener('click', () => {
  state = structuredClone(DEFAULTS);
  $<HTMLSelectElement>('fuelType').value = '';
  drawForm();
  update();
});

drawForm();
render();
