import './style.css';
import { applianceKwhPerMonth, calculate, type Appliance, type Inputs } from './calc';
import { DEFAULTS, FUEL_PRICES } from './defaults';

const OLD_STORAGE_KEY = 'power-fuel-calculator:v1';
type NumericKey = Exclude<keyof Inputs, 'appliances'>;

let state: Inputs = structuredClone(DEFAULTS);
let canSave = false;
let timer: number | undefined;
let queue: Promise<void> = Promise.resolve();

const status = (text: string): void => {
  $('saveStatus').textContent = text;
};

/** Data saved by the earlier, browser-only version of the app. */
function oldBrowserData(): Inputs | null {
  try {
    const saved = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY) ?? 'null');
    return saved && Array.isArray(saved.appliances) ? { ...structuredClone(DEFAULTS), ...saved } : null;
  } catch {
    return null;
  }
}

async function load(): Promise<void> {
  try {
    const res = await fetch('/api/state');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    canSave = true;
    if (res.status === 200) {
      state = (await res.json()) as Inputs;
      status('Loaded your saved data');
    } else {
      const old = oldBrowserData();
      if (old) {
        state = old;
        save();
      }
    }
  } catch {
    // Saving stays off so that defaults never overwrite data already on the server.
    canSave = false;
    status('Cannot reach the server. Changes will not be saved; reload to try again.');
  }
}

/** Sends one save at a time, so an older change can never overwrite a newer one. */
function flush(): void {
  if (timer === undefined) return;
  window.clearTimeout(timer);
  timer = undefined;
  const body = JSON.stringify(state);
  queue = queue.then(async () => {
    try {
      const res = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      localStorage.removeItem(OLD_STORAGE_KEY);
      status('Saved');
    } catch {
      status('Not saved. Check your connection and make another change to retry.');
    }
  });
}

/** Waits for a short pause in typing before saving. */
function save(): void {
  if (!canSave) return;
  status('Saving...');
  window.clearTimeout(timer);
  timer = window.setTimeout(flush, 500);
}

window.addEventListener('pagehide', flush);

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

// Keep the form locked until the saved data has arrived
const main = document.querySelector('main')!;
main.inert = true;
void load().then(() => {
  drawForm();
  render();
  main.inert = false;
});
