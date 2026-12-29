export const foodHref = (id: string) => `/food?id=${encodeURIComponent(id)}`;
export const newFoodHref = (name: string, meal?: string) =>
  `/custom?${new URLSearchParams({ ...(name.trim() && { name: name.trim() }), ...(meal && { meal }) })}`;
export const editFoodHref = (id: string) => `/custom?id=${encodeURIComponent(id)}`;
export const chainHref = (slug: string) => `/chains?c=${encodeURIComponent(slug)}`;
export const compareHref = (ids: string[]) => (ids.length ? `/compare?ids=${ids.map(encodeURIComponent).join(',')}` : '/compare');
