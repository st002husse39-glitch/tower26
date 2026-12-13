# Tower26 release checks

Run `python3 tools/bump-build.py <build-id>` before every publish: it rewrites the `tower26-build` meta in `index.html` and `version.json` together, in the same commit. Do not update only the manifest.

Why it matters: devices reload only when `version.json` differs from the build id of the page they already have. A publish that keeps the old id never reaches an open app or a home-screen icon. The app checks at launch, when the tab becomes visible, and every 5 minutes while visible. Bump the service-worker cache name in `sw.js` (`t26-shell-vN`) when the shell changes so old caches are dropped on activate. A tab running a build that predates the checker needs one ordinary navigation first.

Verify the new version online, offline fallback, deferred navigation during a dirty form or active write, and one refresh only when both endpoints serve the same build. A failed version check leaves the current build in place. Do not publish test fixtures or test credentials.
