/**
 * Makes public/photos/ from the Wikimedia Commons files named in src/lib/photo-credits.ts.
 *   npx tsx scripts/photos.ts            only the missing ones
 *   npx tsx scripts/photos.ts egg tofu   these again, after changing their file or crop
 * Stops if Commons no longer lists a photo under the licence recorded here.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp'; // installed with next
import { PHOTO_CREDITS } from '../src/lib/photo-credits';
import type { PhotoType } from '../src/lib/photo-types';

const DIR = path.join(import.meta.dirname, '../public/photos');
const SIZE = 320;
const PAUSE_MS = 1500;
const HEADERS = { 'User-Agent': 'FoodPhotoPicker/1.0 (offline image set builder)' };

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function get(url: string, attempt = 1): Promise<Response> {
  await sleep(PAUSE_MS);
  const res = await fetch(url, { headers: HEADERS });
  if (res.ok) return res;
  if (![429, 503].includes(res.status) || attempt === 5) throw new Error(`${res.status} for ${url}`);
  await sleep(1000 * (Number(res.headers.get('retry-after')) || 60 * attempt));
  return get(url, attempt + 1);
}

interface ImageInfo {
  thumburl: string;
  extmetadata: { LicenseShortName?: { value: string } };
}

async function imageInfo(file: string): Promise<ImageInfo> {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', titles: `File:${file}`, prop: 'imageinfo',
    iiprop: 'url|extmetadata', iiextmetadatafilter: 'LicenseShortName', iiurlwidth: '960',
  });
  const body = (await (await get(`https://commons.wikimedia.org/w/api.php?${params}`)).json()) as { query: { pages: { imageinfo?: ImageInfo[] }[] } };
  const info = body.query.pages[0]?.imageinfo?.[0];
  if (!info) throw new Error(`Not on Commons: ${file}`);
  return info;
}

async function cut(image: Buffer, [x, y, percent]: readonly [number, number, number]) {
  const { width, height } = await sharp(image).metadata();
  const side = Math.round((Math.min(width, height) * percent) / 100);
  const start = (length: number, centre: number) => Math.round(Math.min(Math.max((length * centre) / 100 - side / 2, 0), length - side));
  return sharp(image).extract({ left: start(width, x), top: start(height, y), width: side, height: side }).toBuffer();
}

async function make(type: PhotoType) {
  const { file, licence, crop = [50, 50, 100] } = PHOTO_CREDITS[type];
  const info = await imageInfo(file);
  const listed = info.extmetadata.LicenseShortName?.value;
  if (listed?.toLowerCase() !== licence.toLowerCase()) throw new Error(`${type}: Commons lists ${file} as ${listed}, not ${licence}`);
  const upright = await sharp(Buffer.from(await (await get(info.thumburl)).arrayBuffer())).rotate().toBuffer();
  await sharp(crop === 'pad' ? upright : await cut(upright, crop))
    .resize(SIZE, SIZE, { fit: 'contain', background: '#fff' })
    .flatten({ background: '#fff' })
    .webp({ quality: 72, effort: 6 })
    .toFile(path.join(DIR, `${type}.webp`));
}

async function main() {
  await fs.mkdir(DIR, { recursive: true });
  const have = new Set(await fs.readdir(DIR));
  const all = Object.keys(PHOTO_CREDITS) as PhotoType[];
  const asked = process.argv.slice(2);
  const unknown = asked.filter((t) => !all.includes(t as PhotoType));
  if (unknown.length) throw new Error(`No credit for: ${unknown.join(', ')}`);
  for (const type of all.filter((t) => (asked.length ? asked.includes(t) : !have.has(`${t}.webp`)))) {
    await make(type);
    console.log(type);
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
