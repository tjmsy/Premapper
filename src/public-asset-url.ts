/** URL for a file under `public/` (honours Vite `base`, e.g. GitHub Pages). */
export function publicAssetUrl(pathFromPublicRoot: string): string {
  const path = pathFromPublicRoot.replace(/^\//, "");
  return encodeURI(`${import.meta.env.BASE_URL}${path}`);
}