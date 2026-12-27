import { expect, test } from "bun:test";
import { codeFrom, REDIRECT, setEnv, signInUrl, tokenFor } from "./linkedin-token.ts";

test("asks LinkedIn for profile posting and the profile's ID", () => {
  const { searchParams: q } = new URL(signInUrl("id", "s1"));
  expect([q.get("client_id"), q.get("state"), q.get("redirect_uri"), q.get("scope")]).toEqual(["id", "s1", REDIRECT, "openid profile w_member_social"]);
});

test("takes the code only from an answer to its own request", () => {
  expect(codeFrom(new URL(`${REDIRECT}?code=c&state=s1`), "s1")).toBe("c");
  expect(() => codeFrom(new URL(`${REDIRECT}?code=c&state=other`), "s1")).toThrow("state");
  expect(() => codeFrom(new URL(`${REDIRECT}?error=user_cancelled_authorize&error_description=Cancelled&state=s1`), "s1")).toThrow("Cancelled");
});

test("swaps the code for a token, or gives LinkedIn's reason", async () => {
  let sent = "";
  const ok = async (_: string, init: RequestInit) => ((sent = init.body as string), Response.json({ access_token: "AQx", expires_in: 5184000 }));
  expect(await tokenFor("c", "id", "s&t", ok)).toEqual({ token: "AQx", days: 60 });
  expect(new URLSearchParams(sent).get("client_secret")).toBe("s&t");
  expect(tokenFor("c", "id", "x", async () => Response.json({ error_description: "Client authentication failed" }, { status: 401 }))).rejects.toThrow("Client authentication failed");
});

test("changes only the token in .env", () => {
  expect(setEnv("A=1\nLINKEDIN_ACCESS_TOKEN=old\nB=2\n", "LINKEDIN_ACCESS_TOKEN", "a$&b")).toBe("A=1\nLINKEDIN_ACCESS_TOKEN=a$&b\nB=2\n");
  expect(setEnv("A=1", "B", "2")).toBe("A=1\nB=2\n");
});
