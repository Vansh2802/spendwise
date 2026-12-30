# Privacy and recovery

SpendWise has no account service, analytics SDK, advertising, cloud sync or bank connection. It does not request SMS, contacts, location, accessibility services or financial app access. UPI is a manual label. Never enter bank credentials, payment PINs, authentication codes or full card numbers.

## What stays on the device

**Android** bundles the interface, fonts and charts in the APK. The manifest omits internet permission and disables standard Android backup. The native repository uses SQLCipher with a random database key wrapped by an Android Keystore key. The activity sets FLAG_SECURE to limit screen capture. Optional app PIN and device authentication gate the interface. They do not make a compromised device safe. Debug builds permit developer inspection, so keep them limited to test data.

**Web** stores records in IndexedDB for the current browser profile and origin. The live web database is not encrypted by SpendWise. The PIN gates the interface and the privacy eye masks amounts. The service worker caches application files. Hosting providers may log requests for those files. Only use a trusted host, browser and extensions.

The two stores are independent. User-initiated exports, document providers, sharing apps and screenshots on the web can move information outside the device. Choose a local folder if you want to avoid cloud copies.

## Android permissions

| Access | Purpose |
|---|---|
| Biometric and legacy fingerprint | Optional Android system prompt. SpendWise receives the result without biometric templates. |
| Post notifications | Optional private reminders. Denial leaves manual tracking available. |
| Boot completed and wake lock | Support rescheduling and delivery of local reminders. Timing can vary with battery restrictions. |
| Vibrate | Haptic feedback. |
| App-specific signature permission | Restricts internal AndroidX broadcast receivers. |

No exact-alarm permission or broad file access is needed. The document picker grants access to a selected file. Reopen the app each cycle to refresh dated reminders.

## Back up and restore

1. In the backup screen select encrypted export. Use a strong unique passphrase and keep it separately. Choose a trusted destination and verify the new file.
2. On the destination device choose restore, select the file, enter its passphrase and review the preview. Back up the current records first.
3. Confirm only if you intend to replace the current plan and ledger. Restore validates the file before writing. Device lock settings stay local.

Encrypted exports use Web Crypto AES-256-GCM with a fresh 12-byte IV and PBKDF2-SHA256 with a random 16-byte salt and 600,000 iterations. There is no password recovery service. Plain JSON, CSV and shared recap images may expose sensitive information.

Clearing app data, uninstalling, losing Keystore access, changing browser origins or browser eviction can make data inaccessible. Deleting app records cannot erase previously exported or shared copies. Remove those separately. Never include real records, private keys or backups in a bug report.
