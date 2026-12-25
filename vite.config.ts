import { defineConfig } from "vite";

/** GitHub project Pages serves at https://<owner>.github.io/<repo>/ */
function pagesBase(): string {
  const repo = process.env.GITHUB_REPOSITORY?.split("/")[1];
  if (process.env.GITHUB_ACTIONS === "true" && repo) {
    return `/${repo}/`;
  }
  return "./";
}

export default defineConfig({
  base: pagesBase(),
});
