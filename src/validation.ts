import { UserInputError } from './errors';

export function validateNonEmptyString(value: string | undefined | null, fieldName: string): string {
  if (value === undefined || value === null) {
    throw new UserInputError(`${fieldName} is required.`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new UserInputError(`${fieldName} cannot be empty.`);
  }
  return trimmed;
}

export function validateSlug(slug: string | undefined | null): string {
  const cleanSlug = validateNonEmptyString(slug, 'slug');
  const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (!slugRegex.test(cleanSlug)) {
    throw new UserInputError(
      'Slug must only contain lowercase alphanumeric characters and single hyphens, and cannot start or end with a hyphen.'
    );
  }
  return cleanSlug;
}

export function validateTake(take: number | undefined | null): number {
  if (take === undefined || take === null) {
    return 10; // Default take value
  }
  if (take < 1 || take > 100) {
    throw new UserInputError('Pagination limit (take) must be between 1 and 100.');
  }
  return take;
}
