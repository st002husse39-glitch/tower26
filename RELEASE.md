# Tower26 release checks

Run `python3 tools/bump-build.py <build-id>` before every publish: it rewrites the `tower26-build` meta in `index.html` and `version.json` together, in the same commit. Do not update only the manifest.

Why it matters: devices reload only when `version.json` differs from the build id of the page they already have. A publish that keeps the old id never reaches an open app or a home-screen icon. The app checks at launch, when the tab becomes visible, and every 5 minutes while visible. Bump the service-worker cache name in `sw.js` (`t26-shell-vN`) when the shell changes so old caches are dropped on activate. A tab running a build that predates the checker needs one ordinary navigation first.

Verify the new version online, offline fallback, deferred navigation during a dirty form or active write, and one refresh only when both endpoints serve the same build. A failed version check leaves the current build in place. Do not publish test fixtures or test credentials.

## Notifications script (Apps Script)

The app posts every notification event to one Apps Script web app URL (`NOTIFY_URL` in `index.html`), and that same URL is used by the test build. Never point the deployed script at `tower26-restore-test` and never run experiments on the production deployment:

- the script's `PID` must stay `safwa-towers-b26`; with the test project it verifies production idTokens against the wrong project, answers `err:token`, and the app drops the event silently — no push and no error anywhere;
- the daily dues reminder (`reminderTick`, every 10 minutes, sends between 12:00 and 18:00 Cairo) lives in the same project; replacing the code with an older copy silently removes it and the trigger then fails with `Script function not found`;
- test changes belong in a separate project with a separate deployment, never in the deployed one.

After any change: Deploy → Manage deployments → edit the existing deployment → New version (same URL, so no app publish is needed), then send one real event and confirm `{"ok":true,...,"failed":0}`.
