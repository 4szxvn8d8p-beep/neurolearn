/** Base path of the app ("" on the local server, "/neurolearn" on GitHub Pages). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** True in the browser-only build (static export + service worker). */
export const IS_STATIC = process.env.NEXT_PUBLIC_STATIC === "1";

/** For plain <a href> (new tab): Next's <Link> adds the base path itself, plain links do not. */
export function withBase(path: string): string {
  return `${BASE_PATH}${path}`;
}
