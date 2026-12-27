/**
 * Publishes a post with an image on LinkedIn, on the token owner's own profile
 * or on a company page. Tokens last 60 days.
 *
 * A profile needs a token with openid, profile and w_member_social
 * (scripts/linkedin-token.ts). A page needs w_organization_social and
 * r_organization_social, which an app gets once LinkedIn approves it for the
 * Community Management API, from an admin of the page.
 */
const API = "https://api.linkedin.com/rest";
/** LinkedIn retires each monthly version after about a year */
const VERSION = "202611";
const TIMEOUT_MS = 60_000;

export interface LinkedInPost {
  text: string;
  /** in the text too; on a page, a post with the same link counts as already published */
  url: string;
  alt: string;
  png: Uint8Array;
}

/**
 * Escapes the characters LinkedIn's "little" text format reserves; an unescaped
 * one can cut the post off. Hashtags stay, but not the # in "C#".
 */
export const escapeText = (text: string) => text.replace(/[\\|{}@[\]()<>*_~]/g, "\\$&").replace(/#/g, (_, at: number, all: string) => (/(^|\s)$/.test(all.slice(0, at)) && /^#[A-Za-z]/.test(all.slice(at)) ? "#" : "\\#"));

/** The body of the request that publishes the post */
export const postBody = (post: Pick<LinkedInPost, "text" | "alt">, author: string, image: string) => ({
  author,
  commentary: escapeText(post.text),
  visibility: "PUBLIC",
  distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
  content: { media: { id: image, altText: post.alt } },
  lifecycleState: "PUBLISHED",
  isReshareDisabledByAuthor: false,
});

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Publishes the post and returns its URL, or undefined when the page already
 * has it. `organization` is the page's number; without it the post goes to the
 * token owner's profile, whose posts the token can't read, so there the caller
 * has to know what it published.
 */
export async function publish(post: LinkedInPost, token: string, organization?: string, request: Fetch = fetch): Promise<string | undefined> {
  if (token.startsWith("WPL_AP")) throw new Error("LinkedIn: LINKEDIN_ACCESS_TOKEN holds the app's client secret, not an access token; get one with: bun run linkedin:token");
  if (organization !== undefined && !/^\d+$/.test(organization)) throw new Error(`LinkedIn: the organization ID must be a number, not "${organization}"`);

  async function call(what: string, url: string, init: RequestInit = {}): Promise<Response> {
    const res = await request(url, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Linkedin-Version": VERSION, "X-Restli-Protocol-Version": "2.0.0", ...init.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return res;
    const { message } = (await res.json().catch(() => ({}))) as { message?: string };
    const hint = res.status === 401 ? " The access token may have expired: they last 60 days." : "";
    throw new Error(`LinkedIn: ${what} failed with HTTP ${res.status}${message ? `, ${message}` : ""}.${hint}`);
  }
  const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  async function profileId(): Promise<string> {
    const { sub } = (await (await call("reading your profile", "https://api.linkedin.com/v2/userinfo")).json()) as { sub?: string };
    if (!sub) throw new Error("LinkedIn: the profile has no ID; the token needs the openid and profile scopes");
    return sub;
  }

  async function pageHas(page: string): Promise<boolean> {
    const url = `${API}/posts?q=author&author=${encodeURIComponent(page)}&count=20&sortBy=CREATED`;
    const recent = (await (await call("reading the page's posts", url, { headers: { "X-RestLi-Method": "FINDER" } })).json()) as { elements?: { commentary?: string }[] };
    return recent.elements?.some((p) => p.commentary?.replaceAll("\\", "").includes(post.url)) ?? false;
  }

  const author = organization === undefined ? `urn:li:person:${await profileId()}` : `urn:li:organization:${organization}`;
  if (organization !== undefined && (await pageHas(author))) return undefined;

  const { value } = (await (await call("preparing the image", `${API}/images?action=initializeUpload`, json({ initializeUploadRequest: { owner: author } }))).json()) as {
    value: { uploadUrl: string; image: string };
  };
  await call("uploading the image", value.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/png" }, body: new Uint8Array(post.png) });

  const created = await call("publishing", `${API}/posts`, json(postBody(post, author, value.image)));
  return `https://www.linkedin.com/feed/update/${created.headers.get("x-restli-id")}`;
}
