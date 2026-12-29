import { expect, test } from 'vitest';
import { bestIndex, betterDirection } from './compare';

test('ignores missing values', () => {
  expect(bestIndex([null, 3, 5], 'higher')).toBe(2);
  expect(bestIndex([null, 3, 5], 'lower')).toBe(1);
});

test('no winner with fewer than two values or a tie at the top', () => {
  expect(bestIndex([null, 3, null], 'higher')).toBeNull();
  expect(bestIndex([4, 4, 1], 'higher')).toBeNull();
});

test('direction: fat and carbs are neutral, sodium lower, iron higher', () => {
  expect(betterDirection('fat')).toBeNull();
  expect(betterDirection('carbs')).toBeNull();
  expect(betterDirection('sodium')).toBe('lower');
  expect(betterDirection('iron')).toBe('higher');
});

test('direction: less alcohol is better, water and omega-6 are neutral', () => {
  expect(betterDirection('alcohol')).toBe('lower');
  expect(betterDirection('water')).toBeNull();
  expect(betterDirection('omega6')).toBeNull();
});
