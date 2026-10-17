export type Sex = 'male' | 'female';
export type LifeStage = 'none' | 'pregnant' | 'breastfeeding';
export type Diet = 'omnivore' | 'vegetarian' | 'vegan';

export interface Profile {
  age: number;
  sex: Sex;
  lifeStage: LifeStage;
  diet: Diet;
}

export const DEFAULT_PROFILE: Profile = { age: 30, sex: 'male', lifeStage: 'none', diet: 'omnivore' };

const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;

const clampAge = (n: number) => Math.min(100, Math.max(14, Math.round(n)));

export function parseAgeInput(input: string): number | null {
  const s = input.trim();
  return /^\d+(\.\d+)?$/.test(s) ? clampAge(Number(s)) : null;
}

export function parseProfile(raw: unknown): Profile {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const age = typeof o.age === 'number' && Number.isFinite(o.age) ? clampAge(o.age) : DEFAULT_PROFILE.age;
  const sex = pick(o.sex, ['male', 'female'] as const, DEFAULT_PROFILE.sex);
  const lifeStage = sex === 'male' ? 'none' : pick(o.lifeStage, ['none', 'pregnant', 'breastfeeding'] as const, 'none');
  const diet = pick(o.diet, ['omnivore', 'vegetarian', 'vegan'] as const, DEFAULT_PROFILE.diet);
  return { age, sex, lifeStage, diet };
}
