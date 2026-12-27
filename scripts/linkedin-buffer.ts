/**
 * Saves a LinkedIn post as a draft in Buffer (https://buffer.com), for a person
 * to approve there. It never schedules or publishes. Works on Buffer's Free plan.
 *
 * The key comes from https://publish.buffer.com/settings/api and needs the scopes
 * account:read, posts:read, posts:write and assets:write.
 */
const API = "https://api.buffer.com";
const UPLOADS = "https://uploads.buffer.com/uploads";
const TIMEOUT_MS = 60_000;

export interface BufferPost {
  date: string;
  text: string;
  /** in the text too; a post with the same link counts as already sent */
  url: string;
  alt: string;
  png: Uint8Array;
}

interface Channel {
  id: string;
  name: string;
  displayName: string | null;
  service: string;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Saves the draft and returns its id, or undefined when Buffer already has this day's post */
export async function saveDraft(post: BufferPost, key: string, page = "workog", request: Fetch = fetch): Promise<string | undefined> {
  const authorization = `Bearer ${key}`;

  async function query<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const res = await request(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: authorization },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: T; errors?: { message: string }[] };
    // Buffer answers 200 to most errors, with the reason in the body
    if (!res.ok || body.errors?.length || !body.data) throw new Error(`Buffer: ${body.errors?.[0]?.message ?? `HTTP ${res.status}`}`);
    return body.data;
  }

  const { account } = await query<{ account: { organizations: { id: string }[] } }>("query { account { organizations { id } } }");
  const found: { organizationId: string; channel: Channel }[] = [];
  for (const { id: organizationId } of account.organizations) {
    const { channels } = await query<{ channels: Channel[] }>(
      `query { channels(input: { organizationId: ${JSON.stringify(organizationId)} }) { id name displayName service } }`,
    );
    // by name, so a post can't end up on someone's personal profile
    const matches = channels.filter((c) => c.service === "linkedin" && [c.name, c.displayName].some((x) => x?.trim().toLowerCase() === page.toLowerCase()));
    found.push(...matches.map((channel) => ({ organizationId, channel })));
  }
  if (found.length !== 1) throw new Error(`Buffer: expected one LinkedIn page named "${page}", found ${found.length}`);
  const { organizationId, channel } = found[0]!;

  const { posts } = await query<{ posts: { edges: { node: { text: string | null } }[] } }>(
    `query { posts(first: 50, input: { organizationId: ${JSON.stringify(organizationId)}, filter: { channelIds: [${JSON.stringify(channel.id)}], status: [draft, scheduled, sent], startDate: ${JSON.stringify(`${post.date}T00:00:00.000Z`)} } }) { edges { node { text } } } }`,
  );
  if (posts.edges.some((e) => e.node.text?.includes(post.url))) return undefined;

  const base64 = (s: string) => Buffer.from(s).toString("base64");
  const upload = await request(UPLOADS, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Tus-Resumable": "1.0.0",
      "Content-Type": "application/offset+octet-stream",
      "Upload-Length": String(post.png.byteLength),
      "Upload-Metadata": `filename ${base64(`workog-${post.date}.png`)},organizationId ${base64(organizationId)}`,
    },
    body: new Uint8Array(post.png),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!upload.ok) throw new Error(`Buffer: image upload failed with HTTP ${upload.status}`);
  const asset = (await upload.json()) as { id: string };

  const { createPost } = await query<{ createPost: { post?: { id: string }; message?: string } }>(
    `mutation($text: String!) {
      createPost(input: {
        text: $text
        channelId: ${JSON.stringify(channel.id)}
        schedulingType: automatic
        mode: addToQueue
        saveToDraft: true
        assets: [{ image: { id: ${JSON.stringify(asset.id)}, metadata: { altText: ${JSON.stringify(post.alt)} } } }]
      }) {
        ... on PostActionSuccess { post { id } }
        ... on MutationError { message }
      }
    }`,
    { text: post.text },
  );
  if (!createPost.post) throw new Error(`Buffer: ${createPost.message ?? "the draft was not saved"}`);
  return createPost.post.id;
}
