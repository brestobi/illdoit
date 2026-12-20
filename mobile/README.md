# I'll Do It mobile

The mobile app uses the Supabase project configured in `.env.local` for accounts, listings, applications, messages, notifications and the wallet.

## Wallet

Open Profile → Wallet. The wallet shows available and held funds in rand. Activity lists ledger entries, including fees. Deposits shows recent checkout attempts. Withdrawals shows requests with masked account numbers. Escrow lists active holds. A client can review and release a job payment once the work is complete. An open or under-review dispute blocks release.

The four-digit PIN unlocks a session for up to five minutes. Leaving the screen or putting the app in the background locks it. Five incorrect attempts lock the wallet for 15 minutes. Password accounts can reset a PIN by signing in again. The reset revokes all wallet tickets and biometric registrations for that user.

Web and Expo Go use PINs. Rebuild the native client for optional biometrics. [Expo SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/) protects a random device credential with system authentication. A new Supabase session requires a new enrollment.

## Wallet rollout

**Coordinate the switch from Flutter before applying these migrations.** They move existing PIN hashes into a private table, disable the old hiring APIs and close direct withdrawal inserts. Older Flutter builds cannot use these flows after the switch. Existing PINs are upgraded to bcrypt on the first successful unlock.

1. Start with a separate staging project containing the existing schema and the December application, inbox and alert migrations. Review legacy admin accounts, duplicate checkout IDs, pending checkouts and pending withdrawals. Complete or reconcile outstanding payments before replacing the webhook. Back up the database before migration.
2. Apply [wallet access](../supabase/migrations/20261218000003_wallet_access.sql), [ledger](../supabase/migrations/20261218000004_wallet_ledger.sql) and [summary](../supabase/migrations/20261218000005_wallet_summary.sql) in order. For any remaining legacy withdrawal, verify the original hold against the ledger and link its transaction via `withdrawal_id` before deciding it. The migration never guesses the match. Keep the root migrations authoritative for `approve_withdrawal_v1`.
3. Check active banks in `supported_banks` and the two amount minimums in `platform_config`. Defaults are R10 for deposits and R50 for withdrawals. Job release uses the fee saved on the order. Withdrawal approval records the payout decision. The actual bank transfer is handled separately. Rejection returns the held funds. Optional email hooks read `supabase_url` and `webhook_secret` from `app_secrets`. Match the latter to the email functions' `WEBHOOK_SECRET`.
4. Configure [Yoco Checkout](https://developer.yoco.com/guides/online-payments/accepting-a-payment) using Edge Function secrets `YOCO_SECRET_KEY`, `YOCO_MODE` and `YOCO_WEBHOOK_SECRET`. Keep them out of the app. Use `test` only on an isolated database because test credits affect its balances. Use matching `live` credentials for production.
5. Deploy `yoco_checkout` and `yoco_webhook` together. Register `https://<project-ref>.supabase.co/functions/v1/yoco_webhook` with Yoco and store its signing secret including the `whsec_` prefix. The webhook accepts calls without a Supabase JWT and [checks Yoco's signature](https://developer.yoco.com/guides/online-payments/webhooks/verifying-the-events). Browser redirects never credit funds. A [successful payment event](https://developer.yoco.com/api-reference/checkout-api/webhook-events/payment-notification) must match the saved checkout, currency, amount and mode.
6. Verify a test deposit and duplicate event, failed checkout, approved and declined withdrawal, disputed and completed job, and PIN recovery on staging. Check balances on both sides of each transaction before switching projects.

## Identity verification and disputes

Apply the [identity and dispute migration](../supabase/migrations/20261218000006_identity_disputes.sql) after the wallet migrations. Use the updated wallet summary with the `disputed` flag. Coordinate this rollout with the Flutter retirement because older clients submit identity data directly. Keep the root dispute functions authoritative over the older admin SQL scripts.

Profile → Identity verification uses the active document types in `id_types`. A user reviews their name, document number, document photos and a recent selfie before submitting. Cards and licences require both sides. This is manual review, with no automated liveness check. The admin console reads private paths in `verification-docs` via signed URLs. Rejected users can see the reviewer’s reason and resubmit.

Wallet → Escrow → Report a problem opens a case for either participant. Active cases pause release. Wallet → Disputes shows both parties the report and decision. Admins can mark a case under review, close it without moving funds, refund the buyer, or pay the worker. The last two actions settle the original hold. A missing or inconsistent hold requires reconciliation.

Before rollout, use synthetic documents on staging to check owner isolation, admin signed links, rejection, resubmission and approval. Check device photo selection and file limits with JPEG and PNG images up to 5 MiB. Storage uploads and database submissions are separate operations. Interrupted submissions and replaced documents can leave private objects behind. Set a retention and cleanup schedule before accepting real IDs. Exercise disputes from both accounts and verify balances after each decision.

## Job conversations and notifications

The client and hired worker share one conversation per job while it is in progress. The inbox depends on `jobs.worker_id` being populated when a bid is accepted. In-person chats allow sending from 07:00 until 16:00 South African time. Remote jobs have no time window. The plus button prepares quick replies, progress updates and, for in-person work, a location. The sender can review the update before sending.

The bell opens notifications. A chat alert links to the conversation and an application alert links to the job. Reading the alert alone leaves the message unread until the chat opens. When the latest message is visible, the chat acknowledges messages through that point and clears their matching alerts.

Apply the [job inbox migration](../supabase/migrations/20261218000001_job_inbox.sql) after the job application migration. It updates the existing conversation RPC, enables Realtime on jobs, messages and notifications, adds scoped read receipts and enforces job participants, blocks and chat hours for both clients. In-app updates run on web and native. Reconnecting refreshes cached data.

### Optional push alerts

The [Expo alerts migration](../supabase/migrations/20261218000002_expo_alerts.sql) uses the existing pg_net extension and the Expo Push API. It binds each opt-in to a Supabase session and removes it when that session is deleted. Flutter keeps its own FCM registration. Device alerts use generic text and an opaque notification ID. The app retrieves the matching notice with the signed-in user's permissions.

Configure the native project following the [Expo push setup guide](https://docs.expo.dev/push-notifications/push-notifications-setup/). Set `EXPO_PUBLIC_EAS_PROJECT_ID` or link the EAS project. On Android, point `GOOGLE_SERVICES_JSON` to a Firebase client file for `com.hungryapps.illdoit.dev` and configure FCM credentials in EAS. Configure APNs credentials for iOS. Rebuild the native client after these changes. The notification screen offers an opt-in switch in configured builds.

The database queues delivery using the [Expo Push API](https://docs.expo.dev/push-notifications/sending-notifications/) with its default authentication settings. Projects with enhanced push security need a server-side authorization header. Push receipts and automatic cleanup of invalid tokens are not implemented.

## Jobs and applications

The feed lists unexpired open jobs. Select a city to include matching towns and remote jobs, or choose South Africa to browse nationwide. Explore filters by category and work type and can sort by budget. Personal application and hiring history cover all locations.

### Account dashboards

* **Job seekers** can tap a saved skill to search, open saved jobs and track sent applications. The Applied total includes all submissions. Pending counts only applications for jobs that are still open. Accepted includes historical hires.
* **Individual employers** can review open jobs, pending offers and hires, find services or open their service orders. Open an offer to compare bids by submission date, lowest amount or distance from the posted budget.
* **Organisations** see their three latest pending applications across active openings. Select **See all** to review the complete queue. It covers the signed-in representative’s own posts.

Selecting a dashboard count opens the matching list. Use the status menu beside the list title to filter applications. Expired listings with outstanding bids appear as **Closed** in the full history. Selecting an application places it above the job description. The owner sees only details available through `public_profiles` alongside each submitted bid. Sorting and opening a bid have no effect on hiring or escrow.

Open **Hiring** from Jobs or **Browse jobs** from Hiring to see the other side of the same account. These views use the existing Supabase policies and need no new dashboard migration.

Verified accounts can post from Jobs. The editor stores an account-specific draft locally, including the map point for physical jobs. Reattach the optional photo after reopening a draft. The review step shows the public coordinates rounded to two decimal places. Photos upload to the `job-images` bucket. Unverified accounts can open identity verification directly from the editor.

Applicants can send a bid, track its status and withdraw a pending bid. Physical jobs require identity verification. Owners can review bids on their listings. Confirming a hire reserves the agreed amount in escrow.

The [application migration](../supabase/migrations/20261218000000_job_applications.sql) adds the hiring RPC, validates applications and restricts status changes. It depends on the existing escrow function, balance triggers, user verification fields and `jobs.worker_id`. Expo calls `wallet_hire` with a wallet ticket and the amount shown at confirmation. This requires the [wallet migrations](#wallet-rollout).

## Accounts

Guests can browse freely. Open Profile → Sign in or create an account. Email users choose a starting profile during registration. New Google users choose one after sign-in.

* **Job seekers** add skills and work preferences, discover jobs and track applications.
* **Individual employers** post personal jobs and review applicants.
* **Organisations** use a business or group name and work email. One representative manages hiring. Identity checks apply to the representative. Shared team access and organisation verification are separate features outside this flow.

Profile → Edit profile lets users change their focus without losing their history. All three profiles share the same ownership and identity checks. The [signup migration](../supabase/migrations/20261219000000_marketplace_signup.sql) limits registration metadata to these three profile types. Other values start with an incomplete viewer profile. New profiles start private. The contact phone is independent of the verified phone used for SMS sign-in. Accounts with inactive status cannot open the signed-in tabs. Sign out ends the session on this device.

### Supabase Auth settings

The local redirect URLs are in `supabase/config.toml`. For a hosted project, add the matching entries under Authentication → URL Configuration → Redirect URLs.

* Web development uses `http://localhost:8081/auth-callback` or `http://127.0.0.1:8081/auth-callback`, matching the browser origin.
* Native development builds use `illdoit-dev://auth-callback`. Expo Go uses a server-specific URL. Use a native development build for a stable callback.

Email confirmation, recovery, email sign-in links and Google sign-in on the web return through `src/app/auth-callback.tsx`. Open the link in the same browser or app that started the request so the PKCE verifier is available. Email templates can include a numeric token or a confirmation link. Google and SMS require their corresponding providers in Supabase. Email and SMS code requests are for existing accounts.

### Google sign-in

Android uses [Credential Manager](https://developer.android.com/identity/sign-in/credential-manager-siwg-implementation) through the local Expo module in `modules/illdoit-google`. It presents Google's account picker and exchanges the ID token with Supabase directly. There is no browser fallback. The web build uses redirect-based OAuth. Expo Go and iOS hide the Google option because they lack the Android module. This flow requires no Firebase configuration.

1. In [Google Auth Platform for illdoit-platform](https://console.cloud.google.com/auth/clients?project=illdoit-platform), configure branding, audience and the email, profile and OpenID scopes. Add test users if required by the audience settings.
2. Create a **Web application** OAuth client for the [Supabase Google provider](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). Register `https://growfmmvfcagdnhvmjqv.supabase.co/auth/v1/callback` as the authorised redirect URI.
3. Create an **Android** client in the same project. The current development APK uses package `com.hungryapps.illdoit.dev` and SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Verify each distributed APK with `apksigner verify --print-certs`. Register each distinct package and signing certificate pair, including the Play App Signing certificate for Play builds.
4. In [Supabase Auth providers](https://supabase.com/dashboard/project/growfmmvfcagdnhvmjqv/auth/providers), enable Google. Enter both client IDs separated by a comma, web first, and the web client secret. Leave **Skip nonce checks** off. Keep the secret out of Expo, source control and chat.
5. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `mobile/.env.local` to the **web client ID** and rebuild Android. Credential Manager requests an ID token for this audience. The app sends a per-request nonce hash to Google and the original nonce to Supabase.
6. On a device with Google Play services, choose **Sign in with Google**. Check that cancelling returns to sign-in, first-time users get the profile choices, returning users retain their profiles and signing out permits account switching.

The Android and web button uses the light pill asset from [Google’s sign-in branding guidelines](https://developers.google.com/identity/branding-guidelines).

## Design and navigation

Choose a city on Home, open a category and filter by remote or in-person work. Tap a job for details or use the bookmark to save it directly. Jobs → Saved includes listings from every city. The selection and bookmarks persist locally through AsyncStorage.

* `src/theme.ts` defines the DM Sans type scale, colours, spacing, corners and motion timings.
* `src/components/ui.tsx` provides page layouts, typography, press feedback, buttons and empty states.
* `src/components/Hero.tsx` draws the scalable home illustration. `Jobs.tsx` and `Choices.tsx` provide the marketplace controls.
* `src/app/(tabs)/` holds six visible tabs. Services → My orders opens the separate order list. The city picker and job details sit above the tabs.
* [Artwork and motion](../design/ILLDOIT_DESIGN_SYSTEM.md) documents the vector sources, component library and exports. Open `/preview` to try sample jobs and services without creating a booking.
* `src/marketplace/` contains the feed queries, job editor logic, application actions and local preferences. Bookmarks use a dedicated storage key independent of Supabase sessions.

## Sharing jobs

Use the share icon below the bookmark or **Share** on an open job. Link sharing uses the platform share sheet when available. Copying works independently. Image sharing renders a PNG locally with a QR code for the same job. The browser offers a download when file sharing is unavailable. Native builds need the clipboard, view capture and sharing modules in this package.

Links use `https://illdoit.space/job/<uuid>` by default. Set `EXPO_PUBLIC_JOB_LINK_ORIGIN` to another site serving that route if needed. The website in this repo includes a landing page for those links. Deploy it with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the public job summary, using the same project as the app. It reads only open, unexpired jobs with anonymous access. Without configuration, the page still offers a link to the installed app. The button targets the current `illdoit-dev` scheme in `app.json`. Update the website and app together when changing the scheme for release.

Samples use the running Expo address and `/preview?job=sample0` through `sample3`. A localhost QR code only works on the host running Expo. Use a reachable preview address for cross-device demos.

## First checkout

Run these commands from the repository root. The Node version used for setup is pinned in `.nvmrc`. Skip `nvm install` if you already have that version.

```sh
cd mobile
nvm install
npm ci
cp -n .env.example .env.local
```

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` using the same Supabase project as the admin console and website. The linked project URL is `https://growfmmvfcagdnhvmjqv.supabase.co`. Expo includes these values in the client bundle. Keep service role and secret keys on the server.

## Development

Run `npm start` from `mobile/`. For a physical device, connect the phone and computer to the same network and scan the QR code with a compatible Expo Go client. For browser development, press **w**. To restrict access to this machine, run `npm start -- --localhost`.

| Command | Purpose |
| --- | --- |
| `npm run android` | Start Expo and open Android on a connected device or emulator |
| `npm run ios` | Start Expo and open the iOS Simulator on macOS |
| `npm run web` | Start a browser preview |
| `npm run typecheck` | Check TypeScript without emitting files |

Expo Router reads screens from `src/app/`. The root layout sets up gestures, TanStack Query and session refresh. Import the shared Supabase client from `@/lib/supabase`.

Native development builds use `com.hungryapps.illdoit.dev` and the `illdoit-dev` URL scheme so they can coexist with Flutter. They still access whichever backend is configured in `.env.local`. The release identifiers and signing configuration need to be set before distributing an update to existing users.
