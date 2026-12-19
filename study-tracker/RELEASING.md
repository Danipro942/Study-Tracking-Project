# Shipping Study Tracker for Apple Silicon

Users install once from a DMG, drag **Study Tracker** into **Applications**, then launch it from there. The app checks GitHub Releases ten seconds after launch. **Study Tracker → Check for Updates…** checks on demand. Choose **Later** to skip the download or accept it, finish your session and quit with **⌘Q** once the update is ready. Closing the window alone leaves the Mac app running.

## Build for local testing

Follow the [development setup](README.md) through environment configuration. Use native arm64 Node and Python. Confirm that the API URL points to the intended HTTPS service and the camera URL points to the local service. All Vite client variables are public.

```sh
cd study-tracker  # from the repository root
venv/bin/python -m pip install PyInstaller==6.21.0
npm run build:mac
```

The local installer is `dist/local/Study-Tracker-arm64.dmg`. It includes the Python camera service. Keep this build local. It can direct you to GitHub for a newer version but cannot install an update in place. Never upload files from this folder to a public release.

## Prepare the first public build

1. Review the [prototype warnings](README.md). Remove credential and token logging from the deployed server, restrict access to the local camera service and restore Electron web security before distributing to other people.
2. Enroll in the Apple Developer Program. Install a **Developer ID Application** certificate with its private key in your login keychain. Install Xcode with the notarization tools. Keep the same app ID and signing team across versions.
3. Run `xcrun notarytool store-credentials StudyTracker` once. Follow Apple's prompts. Keep the credentials in Keychain and out of the repository.
4. From this directory, run the following for version 1.0.0.

```sh
APPLE_KEYCHAIN_PROFILE=StudyTracker npm run release:mac
```

This command sends the app to Apple for notarization. It does not publish to GitHub. Only use the output after the script reports success. Test the DMG on a separate Apple Silicon Mac, including login, camera permissions, timer and quit.

## Publish on GitHub

Push the reviewed source for the build. [Create a draft release](https://github.com/Danipro942/Study-Tracking-Project/releases/new) on that commit with tag `v1.0.0`, describe the changes and attach these five files from `dist/release/1.0.0/` without renaming them.

| Asset | Purpose |
| --- | --- |
| Study-Tracker-arm64.dmg | First install |
| Study-Tracker-1.0.0-arm64.zip | macOS update payload |
| latest-mac.yml | Version, filenames and hashes |
| Both .blockmap files | Differential download data |

Publish as a stable release and mark it latest. A draft or prerelease will not reach stable clients. Link the website's download button to the following URL once the first release is live.

```text
https://github.com/Danipro942/Study-Tracking-Project/releases/latest/download/Study-Tracker-arm64.dmg
```

## Ship the next update

For a fix, run `npm version patch --no-git-tag-version` once (1.0.0 → 1.0.1). Review and commit the version and lockfile changes with the source. Repeat the signed build and release steps with the new version, matching tag and all five new assets. Keep the previous release available. Never replace published files in place.

Verify from the previous signed version in Applications. Check manually, decline once, then check again and accept. Wait for confirmation, quit, reopen and verify the new version under **About Study Tracker**. Confirm your study data is intact. If a release needs a correction, ship a higher patch version.

[Electron updates](https://www.electron.build/docs/features/auto-update/) · [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution) · [GitHub release links](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases)
