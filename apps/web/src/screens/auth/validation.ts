/**
 * Client-side form checks for sign-up / log-in (SPEC "Accounts and age eligibility").
 * Convenience only: the server stays the authority. No money here.
 */

/** 3–20 lowercase ASCII letters/digits/underscores, begins and ends with a letter or digit, no `__`. */
export function validateUsername(value: string): string | null {
  if (value.length < 3 || value.length > 20) return 'Username must be 3 to 20 characters.';
  if (!/^[a-z0-9_]+$/.test(value)) return 'Use only lowercase letters, numbers and underscores.';
  if (!/^[a-z0-9]/.test(value) || !/[a-z0-9]$/.test(value)) return 'Username must start and end with a letter or number.';
  if (value.includes('__')) return 'Username cannot have two underscores in a row.';
  return null;
}

/** 12–128 characters; spaces and Unicode allowed; no composition rules. Counts characters, not UTF-16 units. */
export function validatePassword(value: string): string | null {
  const length = Array.from(value).length;
  if (length < 12) return 'Password must be at least 12 characters.';
  if (length > 128) return 'Password must be 128 characters or fewer.';
  return null;
}
