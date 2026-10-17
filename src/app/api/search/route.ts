import { searchFoods } from '@/lib/queries';

export function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q') ?? '';
  return Response.json(searchFoods(q.slice(0, 100), 120));
}
