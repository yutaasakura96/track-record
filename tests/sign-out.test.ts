/**
 * Signing out (issue #215), against the deployed Better Auth configuration
 * with the suite's OIDC issuer standing in for Google. What is pinned: Account's
 * two buttons call endpoints that exist, pass Better Auth's origin check as the
 * SPA sends them, and end the sessions they say they end, at once
 * (`docs/08` §3: sessions are rows). Every value is INVENTED.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import type { Bindings } from "~/server/env";
import { harness, stubModel, type Client } from "./helpers/harness";
import { installIssuer, type FixtureIssuer } from "./helpers/oidc";
import { AUTHOR_EMAIL, seedAllowedUser } from "./helpers/seed";

const bindings = env as unknown as Bindings;
const ORIGIN = new URL(bindings.BETTER_AUTH_URL).origin;
const AUTHOR = { sub: "318274650192837465019", email: AUTHOR_EMAIL, name: "Invented Author" };

let issuer: FixtureIssuer;
beforeAll(async () => {
  issuer = await installIssuer();
});
afterAll(() => issuer.uninstall());

/** A browser signed in through the real path: the SPA's start, Google, the callback. */
async function signedIn(app: ReturnType<typeof harness>): Promise<Client> {
  const browser = app.browser();
  const started = await browser.request("/api/auth/sign-in/social", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ provider: "google", callbackURL: "/" }),
  });
  const { url } = (await started.json()) as { url: string };
  const { callbackUrl } = issuer.authorize(url, AUTHOR);
  const callback = new URL(callbackUrl);
  await browser.request(`${callback.pathname}${callback.search}`, {
    headers: { "sec-fetch-mode": "navigate", accept: "text/html" },
  });
  expect((await browser.get("/api/auth/session")).status).toBe(200);
  return browser;
}

/** As the SPA sends it: JSON, from the app's own origin (Better Auth's CSRF check). */
const post = (browser: Client, path: string) =>
  browser.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: "{}",
  });

describe("signing out", () => {
  it("ends this browser's session and no other", async () => {
    await seedAllowedUser();
    const app = harness(stubModel(), { realSessions: true });
    const here = await signedIn(app);
    const elsewhere = await signedIn(app);

    const response = await post(here, "/api/auth/sign-out");
    expect(response.status, await response.clone().text()).toBe(200);

    expect((await here.get("/api/auth/session")).status).toBe(401);
    expect((await here.get("/api/overview")).status).toBe(401);
    expect((await elsewhere.get("/api/auth/session")).status).toBe(200);
  });

  it("ends every session at once when asked to sign out of every device", async () => {
    await seedAllowedUser();
    const app = harness(stubModel(), { realSessions: true });
    const here = await signedIn(app);
    const elsewhere = await signedIn(app);

    const response = await post(here, "/api/auth/revoke-sessions");
    expect(response.status, await response.clone().text()).toBe(200);

    expect((await here.get("/api/auth/session")).status).toBe(401);
    expect((await elsewhere.get("/api/auth/session")).status).toBe(401);
    expect((await elsewhere.get("/api/overview")).status).toBe(401);
  });
});
