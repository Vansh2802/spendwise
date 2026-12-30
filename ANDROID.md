# SpendWise on Android

## Publishing a signed update

From the pushed main commit, build the signed release below with a higher version code and a new stable version name. With GitHub CLI authenticated and the SDK environment configured, run this from the repository root.

```powershell
.\scripts\Publish-Android.ps1 -Publish
```

Omit `-Publish` for an offline check. Pass `-Apk PATH` to use a different signed APK. The command checks the signer, package and build type, reads the version from the APK and includes it as `SpendWise.apk` before the release goes live. It checks the published checksum. No README or QR edits are required.

### Publishing through the GitHub website

Attach one signed universal APK to the GitHub release draft before publishing it as the latest stable release. Use `SpendWise.apk` for an immediately available download, or keep a versioned APK name. The [release workflow](.github/workflows/android-download.yml) verifies the package ID, release flag and public signing certificate fingerprint, then adds a byte-for-byte copy named `SpendWise.apk` if needed. The private signing key stays local.

The README button and QR use [GitHub’s latest release download](https://github.com/Vansh2802/spendwise/releases/latest/download/SpendWise.apk). Prereleases are skipped. If the upload was late, run **Actions → Publish Android download → Run workflow** after attaching the signed APK to the latest release. For immutable releases or releases created by another workflow using the default GitHub token, attach the verified APK as `SpendWise.apk` before publication.

The application ID is `com.spendwise.app`. Minimum API 24, compile and target API 36. Supported ABIs are arm64-v8a, armeabi-v7a and x86_64. Use an up-to-date Android System WebView. The first build downloads dependencies. The installed app includes its own assets.

## Windows setup

Install Node.js 22.12 or later in the 22.x line, JDK 21 and Android Studio with Android SDK Command-line Tools. Set JAVA_HOME to your JDK folder. The commands below assume the default SDK location. Adjust it if needed. Review the [SDK license](https://developer.android.com/studio/terms) when prompted.

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\cmdline-tools\latest\bin;$env:Path"
java -version
node -v
sdkmanager.bat --licenses
sdkmanager.bat "platform-tools" "platforms;android-36" "build-tools;36.0.0" "build-tools;35.0.0"
npm ci
npm run android:sync
npm run android:open
```

Run from the repository root. The Android project is already included. Do not recreate it with `cap add`. Sync again after editing web assets, plugins or Capacitor config. For background see [Capacitor 8](https://capacitorjs.com/docs/updating/8-0) and [sdkmanager](https://developer.android.com/tools/sdkmanager).

## Build and install

```powershell
npm run android:debug
$apk = "android/app/build/outputs/apk/debug/app-debug.apk"
& "$env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat" verify --verbose $apk
Get-FileHash $apk -Algorithm SHA256
adb devices
adb install -r $apk
```

Use a dedicated emulator or enable USB debugging on a test phone and approve its computer prompt. With multiple devices add `-s SERIAL` after adb. For manual installation, copy the APK to the phone and open it with Files. Only allow installation from that source temporarily. Disable USB debugging after testing.

## Testing

Start an API 36 emulator in Device Manager. Turn on airplane mode before the first launch. Run on an isolated test device.

```powershell
npm run android:sync
.\android\gradlew.bat -p android :app:connectedDebugAndroidTest
```

The native tests check offline rendering, resource origins, screenshot protection, SQLCipher, reopening, rollback and schema rejection. For manual verification, skip onboarding, use the Add shortcut, edit an expense and check it after force-stop, reboot and an in-place update. Test Back with the keyboard visible and dismissed. Check both notification decisions, reminder delivery, device lock, biometric cancellation, recovery from backup and invalid passwords on your target hardware. Native import accepts files up to 32 MiB.

## Release signing and updates

Back up before updating. Retain the application ID and signing key and increase the version code. For a first release only, create a key outside the repository and keep a secure offline copy. Use the existing key for an established release.

```powershell
$key = "$HOME\spendwise-release.p12"
if (Test-Path $key) { throw "Key already exists" }
keytool -genkeypair -keystore $key -storetype PKCS12 -alias spendwise -keyalg RSA -keysize 3072 -validity 10000
```

For a PKCS12 key using one password, use PowerShell 7 in a private shell. For a separate key password prompt for it independently. Keep all credentials out of project files.

```powershell
npm run android:sync
$env:SPENDWISE_KEYSTORE = "$HOME\spendwise-release.p12"
$env:SPENDWISE_KEY_ALIAS = "spendwise"
$env:SPENDWISE_STORE_PASSWORD = Read-Host "Store password" -MaskInput
$env:SPENDWISE_KEY_PASSWORD = $env:SPENDWISE_STORE_PASSWORD
try {
  .\android\gradlew.bat -p android --no-daemon :app:assembleRelease -PspendwiseVersionCode=2 "-PspendwiseVersionName=1.0.1"
  if ($LASTEXITCODE) { throw "Build failed" }
  $release = "android/app/build/outputs/apk/release/app-release.apk"
  & "$env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat" verify --verbose --print-certs $release
} finally {
  Remove-Item Env:SPENDWISE_STORE_PASSWORD, Env:SPENDWISE_KEY_PASSWORD
}
```

Without all four variables the release build is unsigned. Verify the signer against your previous release before running `adb install -r $release`. A debug key and release key normally differ. If signatures differ, first verify an encrypted backup on another installation. Uninstalling erases local records. Install the new build and restore the backup manually.
