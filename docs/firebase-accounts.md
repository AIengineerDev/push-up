# Firebase accounts — December 13, 2026

Project: `push-1e508`. Firebase Authentication is initialized and Email/Password is enabled. Firestore `(default)` is created in `us-east1`. Owner-only rules from `firestore.rules` are deployed. The project remains on its existing plan; no billing upgrade was performed.

## User flow

Settings → Account & backup → Create account. Registration sends a Firebase verification email. Users open the link, return to the app and choose “I’ve verified my email.” They can resend the email if delivery fails. Local exercise tracking does not require an account.

Cloud history read/write requires a verified email both in app code and server rules. Authentication tokens refresh after verification. Only the account owner can access `/users/{uid}/private/history`. Cloud history cannot restore spendable minutes. Password reset remains available from the sign-in form.

Delete account requires password reauthentication. The app deletes cloud history before deleting the Firebase account. If either step fails, it reports an error; history failure leaves the account intact for retry. Local progress and device protection are explicitly retained. “Delete my saved data” separately removes local progress and stops protection.

## Owner administration

Manage registrations in [Authentication → Users](https://console.firebase.google.com/project/push-1e508/authentication/users). Email templates are managed under Authentication → Templates. Passwords cannot be viewed; use password reset. Deleting an account directly in the console does not automatically delete its Firestore history, so use the in-app deletion flow or explicitly clean up that user's history when administering deletions.

## Validation

- 21 unit tests passed, including verification gating, token refresh, invalid-password deletion rejection, deletion order, and failure recovery.
- 9 browser tests passed, including registration/reset controls and existing app flows.
- A disposable synthetic account verified real registration, rejection of unverified backup, verified backup/restore, rejection of cross-account reads, reauthentication, history deletion and account deletion. Test data was removed.
- Verification state was set administratively for the synthetic test, without sending email to a nonexistent inbox. Actual inbox delivery and the email-link return flow still need a real-device test with an address you own.
- Included in iOS version 1.0 build 3, alongside the approved athletes logo.
