/**
 * Account (issue #215): who is signed in, the way out, and the apps allowed in.
 *
 * Before this there was no way to sign out from the app at all, although
 * `docs/08` §3 chose database sessions so that "sign out everywhere, now" would
 * mean now. Connected apps moved here from the foot of the profile form, which
 * is for the author's details and nothing else.
 */
import { useState } from "react";
import { failureText, useProfile, useSession, useSignOut } from "../api";
import { ConnectedApps } from "../components/connected-apps";
import { FlashLine } from "../components/flash-line";
import { UsagePanel } from "../components/usage-panel";
import { ScreenIntro } from "../components/screen-intro";
import { Sidebar } from "../components/sidebar";
import { Button, Panel } from "../components/ui";

export function AccountScreen() {
  const profile = useProfile();
  const session = useSession();
  const { here, everywhere } = useSignOut();
  const [confirmingEverywhere, setConfirmingEverywhere] = useState(false);
  const busy = here.isPending || everywhere.isPending;
  const failure = here.error ?? everywhere.error;

  return (
    <div className="min-h-screen flex">
      <Sidebar name={profile.data?.nameLatin ?? ""} />
      <FlashLine />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-header shrink-0 flex items-center gap-12 px-20 bg-surface border-b border-border">
          <h1 className="text-panel font-semibold tracking-snug text-text-strong">Account</h1>
          <span className="text-smaller text-text-dimmer">Who is signed in, and what can read your record</span>
        </header>

        <div className="flex-1 overflow-y-auto px-20 py-26">
          <div className="mx-auto w-content max-w-full grid gap-20">
            <ScreenIntro next="nothing is waiting here.">
              You sign in with Google. Signing out here ends this browser&apos;s session; signing out of every device
              ends every session at once, this one included.
            </ScreenIntro>

            <Panel heading="Signed in">
              <p className="text-small text-text-secondary">
                {session.data ? (
                  <>
                    Signed in as <span className="text-text-strong">{session.data.user.email}</span> with Google.
                  </>
                ) : (
                  "Reading who is signed in…"
                )}
              </p>
              <div className="mt-14 flex flex-wrap items-center gap-8">
                <Button variant="primary" onClick={() => here.mutate()} disabled={busy} disabledReason="Signing out…">
                  {here.isPending ? "Signing out…" : "Sign out"}
                </Button>
                {confirmingEverywhere ? null : (
                  <Button
                    variant="ghost"
                    onClick={() => setConfirmingEverywhere(true)}
                    disabled={busy}
                    disabledReason="Signing out…"
                  >
                    Sign out of every device
                  </Button>
                )}
              </div>
              {confirmingEverywhere ? (
                <div
                  role="alertdialog"
                  aria-label="Sign out of every device"
                  className="mt-14 border border-border-control rounded-control px-14 py-12 grid gap-10"
                >
                  <p className="text-small text-text-secondary">
                    Every browser and phone signed in to Track Record is signed out now, this one included. Each
                    needs Google again to get back in. Connected apps are not affected: disconnect those below.
                  </p>
                  <div className="flex flex-wrap items-center justify-end gap-8">
                    <Button
                      variant="bare"
                      autoFocus
                      onClick={() => setConfirmingEverywhere(false)}
                      disabled={busy}
                      disabledReason="Signing out…"
                    >
                      Keep me signed in
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => everywhere.mutate()}
                      disabled={busy}
                      disabledReason="Signing out…"
                    >
                      {everywhere.isPending ? "Signing out…" : "Sign out everywhere"}
                    </Button>
                  </div>
                </div>
              ) : null}
              {failure ? (
                <p role="alert" className="mt-10 text-smaller text-removed">
                  {failureText(failure)}
                </p>
              ) : null}
            </Panel>

            <ConnectedApps />

            <UsagePanel />
          </div>
        </div>
      </div>
    </div>
  );
}
