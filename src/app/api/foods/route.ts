import { getFoods } from '@/lib/queries';

export function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get('ids') ?? '').split(',').filter(Boolean).slice(0, 100);
  return Response.json(getFoods(ids));
}
