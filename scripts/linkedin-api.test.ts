import { expect, test } from "bun:test";
import { escapeText, publish } from "./linkedin-api.ts";

const url = "https://workog.com/analytics/history/2026-12-27";
const post = { text: `Amazon: −519 (−2.5%)\nMore: ${url}\n\n#TechJobs`, url, alt: "A chart", png: new Uint8Array([1, 2, 3]) };

/** A stand-in for LinkedIn that records what it was sent */
function fake({ existing = [] as string[], status = 200, message = "" } = {}) {
  const sent: { url: string; method: string; headers: Record<string, string>; body: unknown }[] = [];
  const request = async (to: string, init: RequestInit) => {
    sent.push({ url: to, method: init.method ?? "GET", headers: init.headers as Record<string, string>, body: init.body });
    if (status !== 200) return Response.json({ message }, { status });
    if (to.endsWith("/userinfo")) return Response.json({ sub: "me-1" });
    if (to.includes("q=author")) return Response.json({ elements: existing.map((commentary) => ({ commentary })) });
    if (to.includes("initializeUpload")) return Response.json({ value: { uploadUrl: "https://www.linkedin.com/dms-uploads/x", image: "urn:li:image:1" } });
    if (init.method === "PUT") return new Response(null, { status: 201 });
    return new Response(null, { status: 201, headers: { "x-restli-id": "urn:li:share:9" } });
  };
  return { sent, request };
}

test("uploads the image, then publishes on the page", async () => {
  const { sent, request } = fake();
  expect(await publish(post, "token", "123", request)).toBe("https://www.linkedin.com/feed/update/urn:li:share:9");
  expect(sent.map((s) => s.method)).toEqual(["GET", "POST", "PUT", "POST"]);
  expect(sent[2]!.body).toEqual(post.png);
  const body = JSON.parse(sent[3]!.body as string);
  expect(body.author).toBe("urn:li:organization:123");
  expect(body.content.media).toEqual({ id: "urn:li:image:1", altText: "A chart" });
  expect(body.commentary).toBe(`Amazon: −519 \\(−2.5%\\)\nMore: ${url}\n\n#TechJobs`);
});

test("doesn't publish the same day twice", async () => {
  const { sent, request } = fake({ existing: [`Edited \\(a bit\\) ${url}`] });
  expect(await publish(post, "token", "123", request)).toBeUndefined();
  expect(sent.length).toBe(1);
});

test("says why LinkedIn refused, and when the token may be old", async () => {
  expect(publish(post, "token", "123", fake({ status: 403, message: "Not enough permissions" }).request)).rejects.toThrow("Not enough permissions");
  expect(publish(post, "token", "123", fake({ status: 401, message: "Expired" }).request)).rejects.toThrow("60 days");
  expect(publish(post, "token", "workog", fake().request)).rejects.toThrow("must be a number");
});

test("escapes reserved characters but keeps hashtags", () => {
  expect(escapeText("C# / .NET (a_b) @x #Hiring")).toBe("C\\# / .NET \\(a\\_b\\) \\@x #Hiring");
});

test("without a page, publishes on the token owner's profile", async () => {
  const { sent, request } = fake();
  expect(await publish(post, "token", undefined, request)).toBe("https://www.linkedin.com/feed/update/urn:li:share:9");
  expect(sent.map((s) => s.method)).toEqual(["GET", "POST", "PUT", "POST"]);
  expect(JSON.parse(sent[1]!.body as string).initializeUploadRequest.owner).toBe("urn:li:person:me-1");
  expect(JSON.parse(sent[3]!.body as string).author).toBe("urn:li:person:me-1");
});

test("recognizes a client secret put in place of the token", async () => {
  const { sent, request } = fake();
  expect(publish(post, "WPL_AP1.x", undefined, request)).rejects.toThrow("client secret");
  expect(sent.length).toBe(0);
});
