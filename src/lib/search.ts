export function normalizeQuery(q: string): string {
  return q
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function toFtsQuery(q: string): string | null {
  const tokens = normalizeQuery(q).split(' ').filter(Boolean);
  return tokens.length ? tokens.map((t) => `"${t}"*`).join(' AND ') : null;
}
