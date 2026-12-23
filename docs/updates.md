# Updates and releases

## How updates work for users

- Egaku checks the GitHub releases for a newer version a few seconds after it starts, and again every 24 hours while it stays open. A closed app cannot check, so the check happens at the next launch.
- When there is a new version, a dialog names it, shows its notes and offers **Install and restart** or **Later**. **Later** postpones that version until the next launch.
- If the document has unsaved changes, Egaku asks before restarting, using the same prompt as closing the window.
- Settings has **Check for updates**, the current version and an **Automatic update checks** switch (on by default, stored on this computer only).
- Every update is signed. The app only installs a package that matches the public key in `src-tauri/tauri.conf.json`.
- Only the Windows installers and the Linux AppImage replace themselves. A `.deb` or `.rpm` install cannot, so the app points to the releases page to download the new package.
- In a browser preview and during `pnpm tauri dev` the update code does nothing.

## Cutting a release

1. On `develop`, bump the version to `X.Y.Z` in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`. Run `cargo build` in `src-tauri` so `Cargo.lock` follows.
2. Open a pull request from `develop` to `main`. CI runs the tests and the type check. Merge it.
3. Tag the merge commit on `main` and push the tag:

   ```sh
   git checkout main && git pull
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

4. The **Release** workflow builds Linux (`.AppImage`, `.deb`, `.rpm`) and Windows (`.exe` installer, `.msi`), signs the update packages and publishes the release "Egaku vX.Y.Z" with `latest.json`. Installed copies find it through `https://github.com/DanielPuertaBernal/egaku/releases/latest/download/latest.json`.

The version in the tag must match the version in the three files, or installed copies will not see a newer version.

## Signing key and secrets

- The updater key pair was created with `pnpm tauri signer generate -w ~/.tauri/egaku-updater.key`. The private key lives only on the maintainer's computer at `~/.tauri/egaku-updater.key`, never in the repository. The public key is `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.
- The Release workflow needs these repository secrets (Settings, Secrets and variables, Actions):
  - `TAURI_SIGNING_PRIVATE_KEY`: the contents of the private key file.
  - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the key password. The key was generated without a password, so leave this secret unset: an unset secret reaches the build as an empty value, which signs correctly.
- If the private key is lost, installed copies cannot verify new updates. Ship a new release with a new public key by hand, and people must install it manually once.
- Never commit the private key or print it in logs.
