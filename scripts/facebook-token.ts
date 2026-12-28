/**
 * Gets the access token of your Facebook Page and saves it in .env with the
 * Page's ID, without printing it:
 *
 *   bun run facebook:token
 *
 * Needs in .env: FACEBOOK_APP_ID, FACEBOOK_APP_SECRET and FACEBOOK_USER_TOKEN, a
 * token from the Graph API Explorer that is an hour old at most. With more than
 * one Page, FACEBOOK_PAGE_ID says which. The Page's token has no end date, but a
 * new Facebook password or losing your role on the Page ends it.
 */
import { readFile, writeFile } from "node:fs/promises";
import { API, call, type Fetch } from "./facebook-api.ts";
import { setEnv } from "./linkedin-token.ts";

const ENV_FILE = ".env";

export interface Page {
  id: string;
  name: string;
  access_token: string;
}

/** The Pages the person manages, with tokens that don't run out */
export async function pagesOf(userToken: string, appId: string, appSecret: string, request: Fetch = fetch): Promise<Page[]> {
  const query = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: userToken });
  const { access_token } = await call<{ access_token: string }>("getting a long-lived token", `${API}/oauth/access_token?${query}`, {}, request);
  const { data } = await call<{ data: Page[] }>("listing your Pages", `${API}/me/accounts?fields=id,name,access_token&limit=100`, { headers: { Authorization: `Bearer ${access_token}` } }, request);
  return data;
}

export function pickPage(pages: Page[], id?: string): Page {
  if (!pages.length) throw new Error("Facebook lists no Page for this token; in the Graph API Explorer, allow access to the Page and add the pages_show_list permission");
  const page = id ? pages.find((p) => p.id === id) : pages.length === 1 ? pages[0] : undefined;
  if (!page) throw new Error(`set FACEBOOK_PAGE_ID in ${ENV_FILE} to one of: ${pages.map((p) => `${p.id} (${p.name})`).join(", ")}`);
  return page;
}

async function main() {
  const { FACEBOOK_APP_ID: appId, FACEBOOK_APP_SECRET: appSecret, FACEBOOK_USER_TOKEN: userToken, FACEBOOK_PAGE_ID: pageId } = process.env;
  if (!appId || !appSecret || !userToken) throw new Error(`add FACEBOOK_APP_ID, FACEBOOK_APP_SECRET and FACEBOOK_USER_TOKEN to ${ENV_FILE} first`);
  const page = pickPage(await pagesOf(userToken, appId, appSecret), pageId);
  const text = setEnv(await readFile(ENV_FILE, "utf8"), "FACEBOOK_PAGE_ID", page.id);
  await writeFile(ENV_FILE, setEnv(text, "FACEBOOK_PAGE_TOKEN", page.access_token));
  console.log(`Saved FACEBOOK_PAGE_ID and FACEBOOK_PAGE_TOKEN for "${page.name}" in ${ENV_FILE}.`);
}

if (import.meta.main) {
  main().catch((e: Error) => {
    console.error(`No token saved: ${e.message}`);
    process.exit(1);
  });
}
