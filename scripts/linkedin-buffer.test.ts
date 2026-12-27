import { expect, test } from "bun:test";
import { saveDraft } from "./linkedin-buffer.ts";

const post = { date: "2026-12-27", text: 'Line "one"\nhttps://workog.com/analytics/history/2026-12-27', url: "https://workog.com/analytics/history/2026-12-27", alt: 'A "chart"', png: new Uint8Array([1, 2, 3]) };
const page = { id: "page1", name: "workog", displayName: "Workog", service: "linkedin" };
const person = { id: "me", name: "alex", displayName: "Alex", service: "linkedin" };

/** A stand-in for Buffer that records what it was sent */
function fake({ channels = [person, page], existing = [] as string[], created = { post: { id: "p1" } } as object, errors = undefined as object[] | undefined } = {}) {
  const sent: { url: string; init: RequestInit; body: string }[] = [];
  const request = async (url: string, init: RequestInit) => {
    const body = typeof init.body === "string" ? init.body : "";
    sent.push({ url, init, body });
    if (errors) return Response.json({ data: null, errors });
    if (url.startsWith("https://uploads.")) return Response.json({ id: "asset1", status: "ready" }, { status: 201 });
    if (body.includes("createPost")) return Response.json({ data: { createPost: created } });
    if (body.includes("posts(")) return Response.json({ data: { posts: { edges: existing.map((text) => ({ node: { text } })) } } });
    if (body.includes("channels(")) return Response.json({ data: { channels } });
    return Response.json({ data: { account: { organizations: [{ id: "org1" }] } } });
  };
  return { sent, request };
}

test("saves a draft with the image on the company page, never a scheduled post", async () => {
  const { sent, request } = fake();
  expect(await saveDraft(post, "key", "workog", request)).toBe("p1");
  const upload = sent.find((s) => s.url.startsWith("https://uploads."))!;
  expect((upload.init.headers as Record<string, string>)["Upload-Length"]).toBe("3");
  const { query, variables } = JSON.parse(sent.at(-1)!.body);
  expect(query).toContain("saveToDraft: true");
  expect(query).toContain('channelId: "page1"');
  expect(query).toContain('id: "asset1"');
  expect(query).toContain('altText: "A \\"chart\\""');
  expect(variables.text).toBe(post.text);
});

test("doesn't add a second draft for the same day", async () => {
  const { sent, request } = fake({ existing: [`Edited ${post.url}`] });
  expect(await saveDraft(post, "key", "workog", request)).toBeUndefined();
  expect(sent.some((s) => s.body.includes("createPost") || s.url.startsWith("https://uploads."))).toBe(false);
});

test("never falls back to a personal profile", async () => {
  const { sent, request } = fake({ channels: [person] });
  expect(saveDraft(post, "key", "workog", request)).rejects.toThrow(/found 0/);
  expect(sent.some((s) => s.body.includes("createPost"))).toBe(false);
});

test("reports Buffer's own reason for a failure", async () => {
  expect(saveDraft(post, "key", "workog", fake({ created: { message: "Limit reached" } }).request)).rejects.toThrow("Limit reached");
  expect(saveDraft(post, "key", "workog", fake({ errors: [{ message: "Not authorized" }] }).request)).rejects.toThrow("Not authorized");
});
