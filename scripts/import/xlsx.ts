import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';

export function readSheet(file: string, sheetIncludes: string): unknown[][] {
  const wb = XLSX.read(readFileSync(file));
  const name = wb.SheetNames.find((n) => n.includes(sheetIncludes));
  if (!name) throw new Error(`No sheet containing "${sheetIncludes}" in ${file}`);
  return XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, blankrows: false, defval: null });
}

export function headerRow(rows: unknown[][], firstCell: string): number {
  const i = rows.findIndex((r) => String(r[0] ?? '').trim().toLowerCase() === firstCell.toLowerCase());
  if (i < 0) throw new Error(`Header "${firstCell}" not found`);
  return i;
}
