export const foodHref = (id: string) => `/food?id=${encodeURIComponent(id)}`;
export const chainHref = (slug: string) => `/chains?c=${encodeURIComponent(slug)}`;
export const compareHref = (ids: string[]) => (ids.length ? `/compare?ids=${ids.map(encodeURIComponent).join(',')}` : '/compare');
export const photoCreditHref = (photo: string) => `/photo-credits#${photo}`;
