export const readingSizes = [100, 125, 150, 175, 200] as const;

export function readingSize(value: string) {
  return readingSizes.find(size => String(size) === value) ?? 100;
}
