/** `grams` opens the food at that size, when it is one of its portions. */
export const foodHref = (id: string, grams?: number) => `/food?id=${encodeURIComponent(id)}${grams === undefined ? '' : `&g=${grams}`}`;
export const chainHref = (slug: string) => `/chains?c=${encodeURIComponent(slug)}`;
export const compareHref = (ids: string[]) => (ids.length ? `/compare?ids=${ids.map(encodeURIComponent).join(',')}` : '/compare');
