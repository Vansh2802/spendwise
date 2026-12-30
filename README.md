# SpendWise

**Your money. Your rules.** Plan a month, record everyday spending and see how a purchase would affect your savings. SpendWise runs locally on Android and as an installable web app. No account, subscription or banking connection is required.

<p align="center">
  <a href="https://github.com/Vansh2802/spendwise/releases/download/v1.0.1/SpendWise-1.0.1-release.apk"><img src="docs/images/download-android.svg" width="268" alt="Download SpendWise v1.0.1 APK for Android"></a><br>
  <a href="https://github.com/Vansh2802/spendwise/releases/tag/v1.0.1">v1.0.1 release notes</a> · Android 7.0+ · 7.2 MiB
</p>
<p align="center">
  <a href="https://github.com/Vansh2802/spendwise/releases/download/v1.0.1/SpendWise-1.0.1-release.apk"><img src="docs/images/SpendWise-1.0.1-QR.png" width="228" height="228" alt="Scan to download the signed SpendWise v1.0.1 APK"></a><br>
  Tap the button on your phone or scan the code with your Android camera.
</p>

Open the downloaded APK in Files and tap **Install**. If prompted, allow installs from that source temporarily.

**Switching from a debug build?** [Export and verify an encrypted backup](PRIVACY.md#back-up-and-restore) before uninstalling it. Uninstalling erases local records. Restore your backup after installing the signed release.

| Welcome | Today | Purchase preview |
|:---:|:---:|:---:|
| ![Start with a blank plan or try the demo](docs/images/mobile.png) | ![Today dashboard in demo mode](docs/images/today.png) | ![Comparing a fictional purchase against a budget](docs/images/purchase.png) |

Mobile web screenshots use fictional records. **Get started** leaves financial fields empty. **Try demo** opens a separate sample plan.

## Features

- Log expenses, income, refunds, transfers and investments. Search history, edit entries and reuse templates.
- Plan recurring bills, debt payments, savings goals and one-time purchases. Track expected payments separately from confirmed cash.
- Compare buying now with waiting, set a cooldown and explore suggested budget adjustments.
- Review spending trends and completed cycles. Export an encrypted backup for manual transfers between devices.
- On Android, use launcher shortcuts, a quick-entry widget, optional device authentication and local reminders.

## Build an Android debug APK

Build from this checkout with Node.js 22.12+ (22.x), JDK 21 and Android SDK 36 on Windows. The [Android guide](ANDROID.md) covers prerequisites, signing, updates and testing.

```powershell
npm ci
npm run android:debug
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Alternatively, transfer the APK to your phone and open it in Files. Allow installs from that source if prompted, then turn that permission off. Debug builds are for testing. Use a privately signed release for everyday records. Back up before changing builds.

## Run the web app

```powershell
npm ci
npm run dev
```

For offline use, run `npm run build` and serve `dist/` on HTTPS or localhost. Open once online to cache the shell. Keep the same origin to access existing records.

## Architecture

The React and TypeScript interface shares integer money calculations, validation and rollover rules across platforms. A repository interface selects Dexie over IndexedDB on the web or a Capacitor bridge to SQLCipher on Android. Vite bundles the UI, icons and fonts locally.

See [architecture and money rules](ARCHITECTURE.md) and [privacy, permissions and recovery](PRIVACY.md). The Android package omits internet access. Browser storage is separate and does not have the Android database encryption layer. Only export or share records with destinations you trust.

## Verification

```powershell
npm test
npm run build
npm run e2e
```

The browser suite uses installed Chrome and starts a local preview on port 4173. It checks onboarding, accessibility, responsive layouts, financial workflows, offline reload and backup recovery. See the [Android test instructions](ANDROID.md#testing) for native checks.
