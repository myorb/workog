import { expect, test } from "bun:test";
import { publish } from "./facebook-api.ts";
import { pagesOf, pickPage } from "./facebook-token.ts";

const post = { text: "Amazon: −519 (−2.5%) in C#\n\n#TechJobs", alt: "A chart", png: new Uint8Array([1, 2, 3]) };

test("publishes the chart with the text on the Page", async () => {
  const sent: { url: string; init: RequestInit }[] = [];
  const request = async (url: string, init: RequestInit) => (sent.push({ url, init }), Response.json({ id: "5", post_id: "123_9" }));
  expect(await publish(post, "token", "123", request)).toBe("https://www.facebook.com/123_9");
  expect(sent.length).toBe(1);
  expect(sent[0]!.url).toEndWith("/123/photos");
  expect(sent[0]!.init.headers).toEqual({ Authorization: "Bearer token" });
  const form = sent[0]!.init.body as FormData;
  expect(form.get("caption")).toBe(post.text);
  expect(form.get("alt_text_custom")).toBe("A chart");
  expect(new Uint8Array(await (form.get("source") as File).arrayBuffer())).toEqual(post.png);
});

test("says why Facebook refused, and when a new token is needed", async () => {
  const refuse = (code: number, message: string) => async () => Response.json({ error: { code, message } }, { status: 400 });
  expect(publish(post, "token", "123", refuse(200, "Permissions error"))).rejects.toThrow("Permissions error");
  expect(publish(post, "token", "123", refuse(190, "Session has expired"))).rejects.toThrow("facebook:token");
  expect(publish(post, "token", "workog", refuse(1, ""))).rejects.toThrow("must be a number");
});

test("swaps the person's token for a long-lived one before listing Pages", async () => {
  const pages = [{ id: "1", name: "Workog", access_token: "p" }];
  const request = async (url: string, init: RequestInit) => {
    if (url.includes("/oauth/access_token")) return Response.json({ access_token: "long" });
    expect(init.headers).toEqual({ Authorization: "Bearer long" });
    return Response.json({ data: pages });
  };
  expect(await pagesOf("short", "id", "secret", request)).toEqual(pages);
});

test("takes the only Page, or the one named", () => {
  const [a, b] = [{ id: "1", name: "A", access_token: "x" }, { id: "2", name: "B", access_token: "y" }];
  expect(pickPage([a])).toBe(a);
  expect(pickPage([a, b], "2")).toBe(b);
  expect(() => pickPage([a, b])).toThrow("1 (A), 2 (B)");
  expect(() => pickPage([])).toThrow("no Page");
});
