// @ts-check
import { defineConfig } from "astro/config";

export default defineConfig({
  site: process.env.SITE_URL ?? "https://workog.com",
  output: "static",
  trailingSlash: "never",
  // DigitalOcean App Platform serves every file with max-age=10 and offers no way to change it,
  // so a linked stylesheet is refetched on nearly every visit; inlining saves that render-blocking request
  // the Info articles moved under /info; keep the old links working
  redirects: {
    "/ai": "/info/ai",
    "/open-source": "/info/open-source",
    "/job-market-by-country": "/info/job-market-by-country",
  },
  build: { format: "directory", inlineStylesheets: "always" },
});
