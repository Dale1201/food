import { expect, test } from 'vitest';
import { DEFAULT_PROFILE, parseAgeInput, parseProfile } from './profile';

test('garbage falls back to default', () => {
  expect(parseProfile('nope')).toEqual(DEFAULT_PROFILE);
  expect(parseProfile(null)).toEqual(DEFAULT_PROFILE);
});

test('keeps valid fields, fills missing ones', () => {
  expect(parseProfile({ age: 42, sex: 'female' })).toEqual({ ...DEFAULT_PROFILE, age: 42, sex: 'female' });
});

test('clamps age to 14-100 and rounds', () => {
  expect(parseProfile({ age: 5 }).age).toBe(14);
  expect(parseProfile({ age: 230 }).age).toBe(100);
  expect(parseProfile({ age: 30.7 }).age).toBe(31);
  expect(parseProfile({ age: 'x' }).age).toBe(DEFAULT_PROFILE.age);
});

test('males cannot be pregnant or breastfeeding', () => {
  expect(parseProfile({ sex: 'male', lifeStage: 'pregnant' }).lifeStage).toBe('none');
});

test.each([
  ['42', 42], [' 18 ', 18], ['', null], ['abc', null], ['-', null], ['12', 14], ['250', 100], ['30.6', 31],
])('parseAgeInput(%j)', (s, want) => {
  expect(parseAgeInput(s)).toBe(want);
});
