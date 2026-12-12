# Tower26 release checks

Update the build ID in `index.html` (the `tower26-build` meta and `update.js` version) and `version.json` in the same commit before any future Pages release. Do not update only the manifest. The app checks at launch and when an existing tab becomes visible; it does not poll. A tab running a build that predates the checker needs an ordinary navigation first.

Verify the new version online, offline fallback, deferred navigation during a dirty form or active write, and one refresh only when both endpoints serve the same build. A failed version check leaves the current build in place. Do not publish test fixtures or test credentials.
