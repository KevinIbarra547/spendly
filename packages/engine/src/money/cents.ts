// Integer-cents guard shared by every engine money function (SPEC.md D2, A.22 `MoneyCents`).

/** Throws unless `value` is a safe integer number of cents. */
export function assertCents(value: number, name = "value"): void {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new TypeError(`${name} must be a safe integer number of cents, got ${String(value)}`);
  }
}
