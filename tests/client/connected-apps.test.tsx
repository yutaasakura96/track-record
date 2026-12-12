/**
 * Connected apps (decision log 2026-11-21), on Account since #215: the clients
 * the author allowed, and Disconnect. And Account's own sign-out. Every value
 * is invented.
 */
import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { mount, Refusal } from "./harness";
import { afterSignOut } from "~/client/api";

const PROFILE = { id: "profile-test-1", hasPhoto: false, photoVersion: null };
const CLAUDE = {
  clientId: "client-test-claude",
  name: "Claude",
  host: "claude.ai",
  connectedAt: "2026-11-20T03:00:00.000Z",
  lastUsedAt: null,
};

const panel = async () => within((await screen.findByRole("heading", { name: "Connected apps" })).closest("section")!);

describe("connected apps on Account", () => {
  it("lists each app with where it sends the author back to and when it was allowed", async () => {
    mount("/account", { "GET /api/profile": PROFILE, "GET /api/connections": { items: [CLAUDE] } });
    const apps = await panel();
    expect(await apps.findByText("Claude")).toBeTruthy();
    expect(apps.getByText(/Sends you back to claude\.ai · Allowed 2026-11-20/)).toBeTruthy();
    expect(apps.getByRole("button", { name: "Disconnect Claude" })).toBeTruthy();
  });

  it("says so when nothing is connected, and how to connect Claude, with this deployment's address", async () => {
    mount("/account", { "GET /api/profile": PROFILE, "GET /api/connections": { items: [] } });
    const apps = await panel();
    expect(await apps.findByText("No app is connected.")).toBeTruthy();
    expect(apps.getByText(/add a custom connector in the connector settings/)).toBeTruthy();
    expect(apps.getByText(`${window.location.origin}/api/mcp`)).toBeTruthy();
    expect(apps.getByRole("button", { name: "Copy the address" })).toBeTruthy();
  });

  it("disconnects on one press, holding the buttons while the server answers, and reads the list again", async () => {
    let items = [CLAUDE];
    let answer: () => void = () => {};
    const { api, user } = mount("/account", {
      "GET /api/profile": PROFILE,
      "GET /api/connections": () => ({ items }),
      "DELETE /api/connections/client-test-claude": () =>
        new Promise<undefined>((resolve) => {
          answer = () => {
            items = [];
            resolve(undefined);
          };
        }),
    });
    const apps = await panel();
    await user.click(await apps.findByRole("button", { name: "Disconnect Claude" }));
    // Pending: the button says so and says why it cannot be pressed again.
    const pending = await apps.findByRole("button", { name: "Disconnect Claude" });
    await waitFor(() => expect(pending.textContent).toBe("Disconnecting…"));
    expect(pending.getAttribute("title")).toBe("Waiting for the server to end a connection.");
    answer();
    await waitFor(() => expect(api.writes()).toEqual(["DELETE /api/connections/client-test-claude"]));
    expect(await apps.findByText("No app is connected.")).toBeTruthy();
  });

  it("says the app is still connected when the server refuses", async () => {
    const { user } = mount("/account", {
      "GET /api/profile": PROFILE,
      "GET /api/connections": { items: [CLAUDE] },
      "DELETE /api/connections/client-test-claude": new Refusal(500, "internal", "Something went wrong."),
    });
    const apps = await panel();
    await user.click(await apps.findByRole("button", { name: "Disconnect Claude" }));
    expect((await apps.findByRole("alert")).textContent).toMatch(/The app is still connected\./);
  });

  it("is not offered before there is a profile, nor on the profile form", async () => {
    mount("/account", { "GET /api/profile": new Refusal(404, "not_found", "No profile.") });
    await screen.findByRole("heading", { name: "First, who this record is about" });
    expect(screen.queryByRole("heading", { name: "Connected apps" })).toBeNull();
  });

  it("is no longer on the profile form", async () => {
    mount("/profile", { "GET /api/profile": PROFILE, "GET /api/connections": { items: [CLAUDE] } });
    await screen.findByRole("heading", { name: "Your details" });
    expect(screen.queryByRole("heading", { name: "Connected apps" })).toBeNull();
  });
});

const NO_USAGE = { month: "2026-12", kinds: [], calls: 0, dollars: 0, ratesReadOn: "2026-10-16" };

// Issue #220: what the app's own buttons have cost this month.
describe("this month's model use on Account", () => {
  it("lists the month's calls by kind with their estimated cost", async () => {
    mount("/account", {
      "GET /api/profile": PROFILE,
      "GET /api/connections": { items: [] },
      "GET /api/usage": {
        month: "2026-12",
        kinds: [
          { kind: "import", calls: 12, dollars: 1.84 },
          { kind: "read_posting", calls: 1, dollars: 0.02 },
        ],
        calls: 13,
        dollars: 1.86,
        ratesReadOn: "2026-10-16",
      },
    });
    const usage = within((await screen.findByRole("heading", { name: "This month's model use" })).closest("section")!);
    expect(await usage.findByText("Reading imported documents")).toBeTruthy();
    expect(usage.getByText("12 calls")).toBeTruthy();
    expect(usage.getByText("$1.84")).toBeTruthy();
    expect(usage.getByText("About $1.86 in 13 calls, 2026-12.")).toBeTruthy();
    expect(usage.getByText(/Writing in Claude is paid on your own plan and is not counted here/)).toBeTruthy();
  });

  it("says so when there were none", async () => {
    mount("/account", { "GET /api/profile": PROFILE, "GET /api/connections": { items: [] }, "GET /api/usage": NO_USAGE });
    expect(await screen.findByText("No model calls this month.")).toBeTruthy();
  });
});

// Issue #215: the app had no way to sign out.
describe("signing out on Account", () => {
  const loaded: string[] = [];
  const realLoad = afterSignOut.load;
  afterEach(() => {
    afterSignOut.load = realLoad;
    loaded.length = 0;
  });
  const open = (routes = {}) => {
    afterSignOut.load = (path) => void loaded.push(path);
    return mount("/account", {
      "GET /api/profile": PROFILE,
      "GET /api/connections": { items: [] },
      "GET /api/usage": NO_USAGE,
      ...routes,
    });
  };

  it("is reached from the sidebar's name", async () => {
    mount("/", { "GET /api/profile": PROFILE });
    const link = await screen.findByRole("link", { name: /^Account/ });
    expect(link.getAttribute("href")).toBe("/account");
  });

  it("signs this browser out and loads the sign-in page afresh", async () => {
    const { api, user, queryClient } = open({ "POST /api/auth/sign-out": { success: true } });
    let cachedWhenLeaving = -1;
    afterSignOut.load = (path) => {
      cachedWhenLeaving = queryClient.getQueryCache().getAll().length;
      loaded.push(path);
    };
    await user.click(await screen.findByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(loaded).toEqual(["/"]));
    expect(api.writes()).toEqual(["POST /api/auth/sign-out"]);
    // Nothing read under the old session is left when the page is replaced.
    expect(cachedWhenLeaving).toBe(0);
  });

  it("asks once before signing out of every device, and keeps the session on Keep me signed in", async () => {
    const { api, user } = open({ "POST /api/auth/revoke-sessions": { status: true } });
    await user.click(await screen.findByRole("button", { name: "Sign out of every device" }));
    const ask = await screen.findByRole("alertdialog", { name: "Sign out of every device" });
    expect(document.activeElement?.textContent).toBe("Keep me signed in");
    await user.click(within(ask).getByRole("button", { name: "Keep me signed in" }));
    expect(api.writes()).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Sign out of every device" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Sign out everywhere" }));
    await waitFor(() => expect(loaded).toEqual(["/"]));
    expect(api.writes()).toEqual(["POST /api/auth/revoke-sessions"]);
  });

  it("says why and stays when signing out fails", async () => {
    const { user } = open({ "POST /api/auth/sign-out": new Refusal(500, "internal", "Something went wrong.") });
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong.");
    expect(loaded).toEqual([]);
  });
});
