import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const RAW = path.join(process.cwd(), 'data', 'raw');
const F = 'https://www.foodstandards.gov.au/sites/default/files';

const FILES: [string, string][] = [
  ['afcd/Nutrient_profiles.xlsx', `${F}/2025-12/AFCD%20Release%203%20-%20Nutrient%20profiles.xlsx`],
  ['afcd/details.xlsx', `${F}/2025-12/AFCD%20Release%203%20-%20Food%20Details.xlsx`],
  ['afcd/recipes.xlsx', `${F}/2025-12/AFCD%20Release%203%20-%20Recipes.xlsx`],
  ['ausnut/details.xlsx', `${F}/2026-03/AUSNUT-2023-Food-details-4.xlsx`],
  ['ausnut/profiles.xlsx', `${F}/2025-09/AUSNUT%202023%20-%20Food%20nutrient%20profiles.xlsx?v=20250903`],
  ['ausnut/measures.xlsx', `${F}/2025-08/AUSNUT%202023%20-%20Food%20measures.xlsx?v=20250829`],
  ['ausnut/recipes.xlsx', `${F}/2025-08/AUSNUT%202023%20-%20Food%20nutrient%20recipes.xlsx?v=20250829`],
  ['usda/sr.zip', 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip'],
];

async function main() {
  for (const [rel, url] of FILES) {
    const dest = path.join(RAW, rel);
    if (existsSync(dest)) continue;
    mkdirSync(path.dirname(dest), { recursive: true });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    console.log('downloaded', rel);
  }
  execFileSync('unzip', ['-o', '-q', '-j', path.join(RAW, 'usda/sr.zip'), '*.csv', '-d', path.join(RAW, 'usda')]);
  console.log('done');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
