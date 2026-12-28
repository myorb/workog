/**
 * Publishes a post with an image on a Facebook Page. Facebook lets no app post
 * on a personal profile, so it has to be a Page.
 *
 * Needs a Page access token with pages_manage_posts, pages_read_engagement and
 * pages_show_list (scripts/facebook-token.ts).
 */
export const API = "https://graph.facebook.com/v27.0";
const TIMEOUT_MS = 60_000;

export interface FacebookPost {
  text: string;
  alt: string;
  png: Uint8Array<ArrayBuffer>;
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Calls the Graph API; its errors come with a reason, which never holds the token */
export async function call<T>(what: string, url: string, init: RequestInit, request: Fetch): Promise<T> {
  const res = await request(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; code?: number } };
  if (res.ok && !body.error) return body;
  const { message, code } = body.error ?? {};
  // 190: expired, or ended by a new password or a lost role on the Page
  const hint = code === 190 ? " Get a new token with: bun run facebook:token" : "";
  throw new Error(`Facebook: ${what} failed with HTTP ${res.status}${message ? `, ${message}` : ""}${hint && "."}${hint}`);
}

/** Publishes the post on the Page and returns its URL */
export async function publish(post: FacebookPost, token: string, page: string, request: Fetch = fetch): Promise<string> {
  if (!/^\d+$/.test(page)) throw new Error(`Facebook: the Page ID must be a number, not "${page}"`);
  const form = new FormData();
  form.set("caption", post.text);
  form.set("alt_text_custom", post.alt);
  form.set("source", new Blob([post.png], { type: "image/png" }), "chart.png");
  const { id, post_id } = await call<{ id?: string; post_id?: string }>("publishing", `${API}/${page}/photos`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form }, request);
  const created = post_id ?? id;
  if (!created) throw new Error("Facebook: the answer has no post ID; look at the Page before trying again");
  return `https://www.facebook.com/${created}`;
}
