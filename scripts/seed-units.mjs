// Seeds src/content/units.json with 31 placeholder units in the confirmed mix.
// Run once: node scripts/seed-units.mjs. Edit the JSON by hand after that.
import { writeFileSync } from 'node:fs';

const floors = {
  1: ['efficiency', 'one-bedroom', 'one-bedroom', 'one-bedroom', 'one-bedroom', 'two-bedroom', 'two-bedroom'],
  2: ['one-bedroom', 'one-bedroom', 'one-bedroom', 'one-bedroom', 'two-bedroom', 'two-bedroom', 'two-bedroom'],
  3: ['one-bedroom', 'one-bedroom', 'one-bedroom', 'one-bedroom', 'two-bedroom', 'two-bedroom', 'two-bedroom'],
  4: ['one-bedroom', 'one-bedroom', 'one-bedroom', 'one-bedroom', 'one-bedroom', 'two-bedroom', 'two-bedroom'],
  5: ['penthouse-one-bedroom', 'penthouse-one-bedroom', 'penthouse-two-bedroom'],
};
const beds = { efficiency: 0, 'one-bedroom': 1, 'two-bedroom': 2, 'penthouse-one-bedroom': 1, 'penthouse-two-bedroom': 2 };
const baths = { efficiency: 1, 'one-bedroom': 1, 'two-bedroom': 1, 'penthouse-one-bedroom': 1, 'penthouse-two-bedroom': 2 };
const exposures = ['North', 'East', 'South', 'West'];

const units = [];
for (const [floor, types] of Object.entries(floors)) {
  types.forEach((type, i) => {
    const n = `${floor}0${i + 1}`;
    units.push({
      unit: n,
      type,
      floor: Number(floor),
      beds: beds[type],
      baths: baths[type],
      sqft: null,
      exposure: exposures[i % exposures.length],
      rent: null,
      status: 'available',
      availableDate: null,
      planId: `${type.replace('penthouse-', 'ph-').replace('-bedroom', 'br').replace('efficiency', 'eff')}-a`,
      features: Number(floor) === 5 ? ['penthouse'] : [],
      accessible: false,
    });
  });
}

const out = {
  _readme:
    'Source of truth for every unit. PLACEHOLDER seed: sqft, rent, exposure, availableDate, planId and accessible are not real. ' +
    'status is one of available | coming-soon | leased. rent is a number in USD/month or null (shows From $[X]). ' +
    'availableDate is YYYY-MM-DD or null (shows Available now when status is available). Change a value here and redeploy.',
  _placeholder: true,
  updated: '2026-12-01',
  units,
};
writeFileSync(new URL('../src/content/units.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
const counts = units.reduce((a, u) => ((a[u.type] = (a[u.type] || 0) + 1), a), {});
console.log(units.length, 'units', counts);
