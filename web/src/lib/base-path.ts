export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const IS_STATIC = process.env.NEXT_PUBLIC_STATIC === "1";

export function withBase(path: string): string {
  return `${BASE_PATH}${path}`;
}
