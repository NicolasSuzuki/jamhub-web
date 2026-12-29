export const setupFields = ['instrument', 'tuning', 'capo'] as const;
export const fields = [...setupFields, 'note'] as const;
type Field = typeof fields[number];
export type Preparation = Partial<Record<Field, string>>;
export const limits = {instrument: 80, tuning: 80, capo: 32, note: 500};

export function isPreparation(value: unknown): value is Preparation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length > 0 && entries.every(([key, text]) =>
    fields.some(field => field === key && typeof text === 'string' &&
      text.trim().length > 0 && text.length <= limits[field]));
}

export function cleanPreparation(input: Preparation): Preparation | undefined {
  const result: Preparation = {};
  for (const field of fields) {
    const text = input[field]?.trim();
    if (text) result[field] = text;
  }
  return Object.keys(result).length ? result : undefined;
}

export function setupChanges(current?: Preparation, next?: Preparation) {
  return setupFields.filter(field => {
    const before = current?.[field]?.trim();
    const after = next?.[field]?.trim();
    return before && after && before.toLowerCase() !== after.toLowerCase();
  });
}
