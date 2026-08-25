import { expect, test, describe } from 'bun:test';
import { validateNonEmptyString, validateSlug, validateTake } from '../../src/validation';
import { UserInputError } from '../../src/errors';

describe('Validation Unit Tests', () => {
  describe('validateNonEmptyString', () => {
    test('should accept valid non-empty strings', () => {
      expect(validateNonEmptyString('valid title', 'title')).toBe('valid title');
      expect(validateNonEmptyString('  valid with spacing  ', 'title')).toBe('valid with spacing');
    });

    test('should reject empty or whitespace-only strings', () => {
      expect(() => validateNonEmptyString('', 'title')).toThrow(UserInputError);
      expect(() => validateNonEmptyString('   ', 'title')).toThrow(UserInputError);
      expect(() => validateNonEmptyString(null, 'title')).toThrow(UserInputError);
      expect(() => validateNonEmptyString(undefined, 'title')).toThrow(UserInputError);
    });
  });

  describe('validateSlug', () => {
    test('should accept valid slugs', () => {
      expect(validateSlug('my-cool-slug')).toBe('my-cool-slug');
      expect(validateSlug('slug123')).toBe('slug123');
      expect(validateSlug('a-b-c-d')).toBe('a-b-c-d');
    });

    test('should reject invalid slugs', () => {
      expect(() => validateSlug('My-Slug')).toThrow(UserInputError);
      expect(() => validateSlug('my_slug')).toThrow(UserInputError);
      expect(() => validateSlug('my!slug')).toThrow(UserInputError);
      expect(() => validateSlug('my--slug')).toThrow(UserInputError);
      expect(() => validateSlug('-my-slug')).toThrow(UserInputError);
      expect(() => validateSlug('my-slug-')).toThrow(UserInputError);
      expect(() => validateSlug('my slug')).toThrow(UserInputError);
    });
  });

  describe('validateTake', () => {
    test('should accept take values between 1 and 100', () => {
      expect(validateTake(1)).toBe(1);
      expect(validateTake(50)).toBe(50);
      expect(validateTake(100)).toBe(100);
      expect(validateTake(null)).toBe(10);
      expect(validateTake(undefined)).toBe(10);
    });

    test('should reject take values outside 1-100 range', () => {
      expect(() => validateTake(0)).toThrow(UserInputError);
      expect(() => validateTake(-5)).toThrow(UserInputError);
      expect(() => validateTake(101)).toThrow(UserInputError);
    });
  });
});
