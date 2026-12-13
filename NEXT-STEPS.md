# Highkey: steps to launch

Highkey is the App Store version of the Snag website. It uses the same Supabase project (called "snag"), so people, events and chats are shared with https://lavanya0493.github.io/snag/.

**Safety rules (always):** never paste or photograph secrets (tokens, `.p8` keys, `sb_secret` / service_role keys, webhook secrets). Only `sb_publishable_...` keys are OK to share. All code work happens in a GitHub codespace or in Claude's workspace.

## Step 1: Database (Supabase project "snag" > SQL Editor)
1. Run `supabase/02_highkey_extras.sql` (account deletion, two-way blocking).
2. Supabase > Authentication > Users > Add user: `tamilvibe.support+highkeyreview@gmail.com`, numbers-only password, tick Auto Confirm.
3. Run `supabase/03_review_account.sql` (review profile, demo people, fresh events, a match with Maya).

## Step 2: Email sign-in codes (Supabase project "snag")
The app signs people in with a 6-digit code. In Authentication > Email Templates, edit both **Magic Link** and **Confirm signup** so they show `{{ .Token }}`. The free Supabase email sender only allows a few emails an hour, so before launch set up SMTP (Authentication > Emails > SMTP settings), the same way as TamilVibe.

## Step 3: Pages (Terms, Privacy, Support)
GitHub > highkey > Settings > Pages > Deploy from a branch > main > `/docs` > Save. The pages will be at https://lavanya0493.github.io/highkey/ (terms.html, privacy.html, support.html).

## Step 4: Build and TestFlight
1. expo.dev: create a project called `highkey` under the lavanya2704 account, add its ID to `app.json` under `extra.eas.projectId`.
2. GitHub > highkey > Settings > Secrets > Actions: add `EXPO_TOKEN` (same token as TamilVibe).
3. Actions > "Build iPhone app" > Run workflow.

## Step 5: App Store Connect (app "Highkey")
Age rating (dating, user-generated content, chat), privacy answers, support URL and privacy URL (from Step 3), screenshots, review notes with the review login (email + code = password), then submit.

## After Apple approves
Run `supabase/04_remove_test_profiles.sql`, then press Release.

## Events: people posting, and Ticketmaster concerts
1. Supabase (project "snag") > SQL Editor: run `supabase/05_events_posting.sql`.
2. Get a free Ticketmaster key: developer.ticketmaster.com > sign up > My Apps > copy the **Consumer Key**.
3. GitHub > highkey > Settings > Secrets > Actions: add `TICKETMASTER_API_KEY` (that key) and `SUPABASE_SECRET_KEY` (Supabase > Project Settings > API Keys > the `sb_secret_...` key). Never paste either key into chat or code.
4. Actions > "Get Ticketmaster events" > Run workflow. After that it runs by itself every day.
5. Actions > "Build iPhone app" > Run workflow, to get the new Events screen into TestFlight.

## Version 1.1 (branch `v1.1`, includes Premium)
Perks: see who likes you, and 3 roses a week (free: 1). The app code is done; these setup steps are still needed:
1. Supabase (project "snag") → SQL Editor → run `supabase/06_premium.sql`.
2. RevenueCat → project "Highkey": add the App Store app, product `highkey_premium_monthly`, an entitlement called `premium`, and a current offering with a Monthly package.
3. Paste RevenueCat's Apple API key (starts `appl_`) into `REVENUECAT_IOS_KEY` in `src/lib/config.ts`.
4. Supabase → Edge Functions → create `revenuecat-webhook` from `supabase/functions/revenuecat-webhook/index.ts` (Verify JWT off), add secret `REVENUECAT_WEBHOOK_AUTH`, and add the webhook in RevenueCat (instructions at the top of that file).
5. After Apple approves 1.0: set version to 1.1.0 in app.json, merge this branch, build (EAS free builds reset on 1 January), and attach the subscription to version 1.1 in App Store Connect before submitting.

### Other 1.1 features (all on branch `v1.1`)
Selfie verification and ✓ badge, safety admin (approve selfies, handle reports, ban), date check-in with a reminder,
opening lines in new chats, report reasons, Aussie prompts and categories (Footy, Festival, Markets, Culture),
24-hour stories for matches (Plans tab), dating and safety tips, double date invites.

Database, in this order, AFTER Apple approves 1.0 (Supabase "snag" → SQL Editor):
`06_premium.sql`, `07_verification_admin.sql`, `08_stories.sql`, then make yourself admin (line at the top of 07).
New native modules in this version: react-native-purchases, expo-notifications, so it needs a new EAS build.

Event sources checked (Dec 2026): Eventbrite closed its public event search in 2019; the national tourism events
database (ATDW) costs from $165/month. So for now: Ticketmaster (includes festivals it sells) plus events posted by people and venues.

### Premium setup status (13 Dec 2026): DONE except the database step
RevenueCat project "Highkey": App Store app (bundle com.lavanya0493.snag, existing in-app purchase key 3G987CC5QQ),
product highkey_premium_monthly, entitlement `premium`, offering `default` with a Monthly package. Apple API key is in config.ts.
Supabase edge function is named `quick-function` (same code as supabase/functions/revenuecat-webhook), Verify JWT off,
secret REVENUECAT_WEBHOOK_AUTH set. RevenueCat webhook "Supabase" points to .../functions/v1/quick-function; test event returned 200.
Still to do after Apple approves 1.0: run 06, 07, 08 SQL; build 1.1; attach the subscription to version 1.1 in App Store Connect.

### 14 Dec 2026: 1.0 rejected (2.1 information needed), so 1.1 work merged into main for the resubmission
Version stays 1.0.0 in App Store Connect (1.0 was never released). Run SQL 05 (if not yet), 06, 07, 08 before Apple reviews,
attach the Premium subscription to version 1.0 in App Store Connect, then reply to App Review with the screen recording.
New workflow "Build iPhone app (free Mac)" builds on GitHub's Mac while Expo's free builds are used up.
