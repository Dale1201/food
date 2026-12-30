/** `grams` opens the food at that size. For a menu item it must be one of its portions. */
export const foodHref = (id: string, grams?: number) => `/food?id=${encodeURIComponent(id)}${grams === undefined ? '' : `&g=${grams}`}`;
export const newFoodHref = (name: string, meal?: string) =>
  `/custom?${new URLSearchParams({ ...(name.trim() && { name: name.trim() }), ...(meal && { meal }) })}`;
export const editFoodHref = (id: string) => `/custom?id=${encodeURIComponent(id)}`;
export const chainHref = (slug: string) => `/chains?c=${encodeURIComponent(slug)}`;
export const compareHref = (ids: string[]) => (ids.length ? `/compare?ids=${ids.map(encodeURIComponent).join(',')}` : '/compare');
export const photoCreditHref = (photo: string) => `/photo-credits#${photo}`;
