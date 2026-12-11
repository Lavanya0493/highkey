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
