/**
 * Gets a LinkedIn access token for posting to your own profile and saves it in
 * .env, without printing it:
 *
 *   bun run linkedin:token
 *
 * Needs LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in .env, and REDIRECT in
 * the app's authorized redirect URLs. Tokens last 60 days; run it again then.
 */
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const PORT = 3000;
export const REDIRECT = `http://localhost:${PORT}/callback`;
const SCOPES = "openid profile w_member_social";
const ENV_FILE = ".env";
const WAIT_MS = 5 * 60_000;
const TIMEOUT_MS = 30_000;

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export const signInUrl = (clientId: string, state: string) =>
  `https://www.linkedin.com/oauth/v2/authorization?${new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT, state, scope: SCOPES })}`;

/** The code LinkedIn sent back; throws when it refused or when the answer isn't to our own request */
export function codeFrom(url: URL, state: string): string {
  if (url.searchParams.get("state") !== state) throw new Error("the answer doesn't belong to this sign-in (state doesn't match)");
  const error = url.searchParams.get("error");
  if (error) throw new Error(url.searchParams.get("error_description") ?? error);
  const code = url.searchParams.get("code");
  if (!code) throw new Error("LinkedIn sent no code");
  return code;
}

export async function tokenFor(code: string, clientId: string, clientSecret: string, request: Fetch = fetch): Promise<{ token: string; days: number }> {
  const res = await request("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId, client_secret: clientSecret, redirect_uri: REDIRECT }).toString(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !body.access_token) throw new Error(body.error_description ?? `LinkedIn answered HTTP ${res.status}`);
  return { token: body.access_token, days: Math.floor((body.expires_in ?? 0) / 86_400) };
}

/** Sets one variable in the text of an .env file and leaves the rest alone */
export function setEnv(text: string, name: string, value: string): string {
  const line = `${name}=${value}`;
  const pattern = new RegExp(`^${name}=.*$`, "m");
  if (pattern.test(text)) return text.replace(pattern, () => line);
  return `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}${line}\n`;
}

async function main() {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error(`add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET to ${ENV_FILE} first`);

  const state = randomBytes(24).toString("hex");
  const answer = Promise.withResolvers<string>();
  const server = Bun.serve({
    hostname: "localhost",
    port: PORT,
    fetch(req) {
      const url = new URL(req.url);
      if (url.pathname !== "/callback") return new Response("Not found", { status: 404 });
      try {
        answer.resolve(codeFrom(url, state));
        return new Response("Done. You can close this tab and go back to the terminal.");
      } catch (e) {
        // a stray request with another state must not end the sign-in
        if (url.searchParams.get("state") === state) answer.reject(e);
        return new Response(`Not signed in: ${(e as Error).message}`, { status: 400 });
      }
    },
  });
  const timer = setTimeout(() => answer.reject(new Error("no answer from LinkedIn within 5 minutes")), WAIT_MS);
  try {
    const url = signInUrl(clientId, state);
    console.log(`Sign in to LinkedIn in the browser and allow access. If no page opens, open this:\n${url}\n`);
    if (process.platform === "darwin") Bun.spawn(["open", url]);
    const { token, days } = await tokenFor(await answer.promise, clientId, clientSecret);
    await writeFile(ENV_FILE, setEnv(await readFile(ENV_FILE, "utf8"), "LINKEDIN_ACCESS_TOKEN", token));
    console.log(`Saved LINKEDIN_ACCESS_TOKEN in ${ENV_FILE}. It works for ${days} days.`);
  } finally {
    clearTimeout(timer);
    await server.stop();
  }
}

if (import.meta.main) {
  main().catch((e: Error) => {
    console.error(`No token saved: ${e.message}`);
    process.exit(1);
  });
}
