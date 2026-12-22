# Implementation plan: partner gaps (Oct 2026)

Scope: the known gaps in PROJECT.md, except the paywall (handled separately).
Each phase ends with its own tests, a clean `tsc --noEmit`, and a PROJECT.md update. A phase is not started until the one before it passes.

| Phase | What | DB change | Status |
|---|---|---|---|
| 0 | Test harness (jest-expo) | none | Done |
| 1 | Joining partner gets the wedding's secret | `supabase/partner_secret.sql` | Done; SQL applied and verified 2026-10-12 |
| 2 | Account controls in Settings | none | Done |
| 3 | Sync the whole plan, not just guests | none (reuses `wedding_entities`) | Done |
| 4 | Montage music, video export, stale doc refs | none | Done; video export needs a device test in a dev build |

---

## Phase 0: Test harness

There is no test runner yet.

- Install `jest-expo`, `jest`, `@types/jest` with `npx expo install … -- --dev` (Expo v57 docs).
- `"jest": { "preset": "jest-expo" }`, `"test": "jest"` in package.json, and `"jest"` in tsconfig types.
- Tests live in `__tests__/*-test.ts`. They cover pure logic only (diffing, merging, link decisions), with AsyncStorage mocked.

**Done when:** `npm test` runs a smoke test green.

## Phase 1: Partner secret handoff (highest priority)

**Bug:** joining (or signing in on a new phone) switches `weddingId` but keeps the phone's own `weddingSecret`. Every secret-checked call then fails: guest videos, photos, moments, the QR codes and the AI proxy. A second, quieter case: if `register_wedding_secret` failed offline before `claim_wedding`, the claim stores a *random* secret, and the owner's own phone is broken the same way.

1. **SQL** `supabase/partner_secret.sql`: `get_wedding_secret(p_wedding_id)` is a SECURITY DEFINER function that returns the secret only when `is_wedding_member(p_wedding_id)`. It is granted to `authenticated` only.
2. **auth.ts**: `fetchWeddingSecret(weddingId)`.
3. **Join** (`LinkWeddingScreen`): after `redeemInvite`, fetch the secret and write it in the same `replaceAll` as the new `weddingId`.
4. **Self-heal** (`useWeddingLink`): on every successful membership check, compare the server's secret with the local one and adopt the server's if they differ. This repairs phones that already joined with the bug, and covers sign-in on a new phone. The decision logic is extracted into a pure `planLink()` so it can be tested.
5. **AppDataContext.update**: when `weddingSecret` changes it updates the keychain and the AI identity, but not the Supabase guest client's header (`setWeddingSecret`). Fix that, otherwise step 4 only takes effect after a restart.

**Tests:** `planLink` unit tests (already linked, adopt, not linked, secret mismatch, offline). SQL check in a rolled-back transaction: a member gets the secret, a non-member gets an error.
**Manual check:** Phone A claims, Phone B joins → B's guestbook QR opens and uploads, and B sees A's guest videos.

## Phase 2: Account controls

Today sign-out is only on the link screen, and an invite can only be made once, at claim time.

- A new **Account** card in Settings (shown only when Supabase is configured and someone is signed in):
  - Signed-in email.
  - Partner status: "Your partner has joined" / "Waiting for your partner" (from `wedding_members`).
  - **Invite partner** creates a fresh code (`create_wedding_invite`) and shows it with Share. It is hidden once both partners are in.
  - **Sign out** with a confirmation. It clears the sync queue/cursor and keeps the plan on the phone; signing back in re-links automatically.
- The invite card is extracted from LinkWeddingScreen so both screens share it.

**Tests:** `partnerStatus()` unit tests. Manual: an expired code is replaced from Settings and the partner joins; sign out → sign in returns to the same plan.

## Phase 3: Sync the whole plan

Today only `guests` sync. Also, the owner's existing guests are never uploaded on claim; only later edits are.

**Synced:** tasks, budget categories, transactions, vendors, seating plans, bridal party, lookbook boards, Day-Of timeline, emergency kit, name-change steps, origin story, plus one singleton `plan` row (partner names, dates, total budget, currency).
**Never synced:** the Vault, AI chat, app lock / theme / active seating plan (device prefs), memories (own uploader), and guestbook/photo entries (already pulled per wedding).

1. **Domain registry**: one list in `syncDiff.ts` drives diffing, pushing and merging, instead of `'guests'` hard-coded in three places.
2. **Central `updatedAt` stamping** in `AppDataContext.update`, for every changed synced entity, so no repository can forget it.
3. **No echo:** remote merges go through `update(fn, { fromSync: true })`, which skips diff, stamp and enqueue. This is required by step 2, or a pulled row would be re-stamped and loop forever.
4. **Initial upload on claim:** enqueue every entity in every synced domain.
5. **Join replaces the whole shared plan** (not just guests). The confirmation copy says so and points to Backup first. (Dropped: an automatic snapshot, since a file in the app's private folder isn't something the user could find or restore.)
6. **Upgrade backfill** for weddings linked before this release: a stored sync-schema version. The owner phone uploads the newly synced domains. The partner phone snapshots and then clears them, and pulls the owner's. Owner wins, because both phones were seeded with demo tasks/categories under different ids, and merging would duplicate them.
7. **Local files** (receipt, contract, photo URIs) sync as paths that won't exist on the other phone. Screens must show a placeholder instead of a broken image. Uploading the files themselves is a known gap.

**Tests:** diff across all domains, singleton diff, stamping, merge per domain, "remote apply enqueues nothing", owner-vs-partner backfill decisions.
**Manual check:** edit a task, vendor payment, seating table and wedding date on A → they appear on B within seconds, and the reverse. Offline edit → reconnect → it arrives.

## Phase 4: Montage and cleanup

1. **Stale refs:** 9 comments point to a `PAYWALL_HANDOFF.md` that isn't in the repo. Repoint them to `purchases.ts` / the sheets themselves.
2. **Music:** no tracks are bundled, and bundling commercial music isn't licensable. Add **"Use a song from my phone"**: pick an audio file (expo-document-picker is already installed), copy it into app storage, and play it as the montage track. The bundled-track slots stay as they are.
3. **Video export** (approved 2026-10-12): on-device with `react-native-view-recorder` 0.4.1 (MIT, no FFmpeg, AVAssetWriter on iOS / MediaCodec on Android).
   - Frame-stepped render of a shared timeline (`services/montageTimeline.ts`), so the player and the file match.
   - Video clips become 8 stills a second (`expo-video` thumbnails, shown with `expo-image`), because a playing video can't be stepped frame by frame.
   - Music is muxed on iOS. Android ships silent, because the library's Android audio path doesn't decode MP3/M4A. Voice notes have no sound in exports (one audio source only).
   - Only offered when the native module is present; the exporter is `require`d lazily so Expo Go never evaluates it.
   - **Tests:** timeline mapping, entrance easing, frame counts, still sampling and path conversion (11 tests). Both platforms bundle.
   - **Device check (not done):** export a journal with photos, a video and a voice note in each theme; confirm length, transitions, music (iOS) and that the progress overlay isn't in the file.

**Tests:** music-picker state unit test; manual playback with a picked song.

---

## Status (2026-10-12)

- **Database:** `partner_secret.sql` is applied. A rolled-back test confirmed that a member gets the secret, a non-member is refused, and `anon` cannot execute the function.
- **Automated:** 50 unit tests across 7 suites (`npm test`), `tsc --noEmit` clean, and full Metro bundles for Android and iOS (`expo export`) succeed.
- **Not yet done:**
  - The two-phone manual checks listed under each phase.
- **Extra fix found along the way:** `migrateSeatingPlans` dropped unknown fields on every launch, which would have erased seating plans' sync stamps.

---

# Round 2: backend for the Figma design (2026-10-12)

**Scope:** data, sync, services and database only, with **no UI**. Screens get built later on top of these hooks.
Item numbers refer to the gap list from the design review.
**Skipped by request:** 1 Apple, 2 Google, 4 reset link (the email code stays), 5 Terms/Privacy, 9 Planner/Family, 25 Vera images, 26 Vera voice, 27 `< >` icon, 29 proposal planning.
**Not backend:** 28, the tab bar (decide where Budget and More go when the UI is built).

**Decisions:**
- City: typed, plus a built-in country list.
- Month-only date: plan against the 1st of the month.
- Push: partner changes, guest uploads, partner joins, plus task/payment reminders shown in the bell list.
- Events: name, date and venue.

| Phase | What | Items | DB change | Status |
|---|---|---|---|---|
| A | Wedding details on the shared plan | 6, 8, 10, 11, 13–16, 18, 19, 21, 22 | none | Done |
| B | Your own name and both partners' photos | 3, 7, 22 | `couple_photos.sql` (bucket + policies) | Done; SQL applied and verified 2026-10-12 |
| C | Events list | 17, 21 | none | Done |
| D | "Coming up" tasks with their app area | 24 | none | Done |
| E | Notifications: bell list and push | 20, 23 | `notifications.sql` + `send-push` Edge Function | Done; SQL applied and verified 2026-10-12. Push delivery still needs the function deployed and its secrets set |

## Phase A: Wedding details
- New fields on the synced `plan` row (`syncDomains.ts`):
  - `weddingDatePrecision` (`exact` / `month` / `undecided`)
  - `partner1Role`, `partner2Role` (`bride` / `groom` / `partner`)
  - `city`, `countryCode`, `isDestination`
  - `styles` (max 3), `ceremonyType`
  - `guestEstimate`, `budgetUndecided`
- Month-only dates are stored as the 1st of the month, so task due dates and the countdown keep working. Setting an exact date later shifts tasks as today.
- **"Who am I" on this phone:** a device-only `mySlot` (1 or 2). The owner who claims is 1, the partner who joins is 2. On a new phone it's read from the account's role. This drives "your name" vs "your partner's name" and the Home greeting (#22).
- A built-in ISO country list.
- `useWeddingDetails()` hook with validated setters (e.g. at most 3 styles).
- Older app versions ignore the new plan fields and never erase them (the merge copies only fields that are present).
- **Tests:** plan payload and merge with the new fields, month-precision dates, slot rules, style limit, country lookup.

## Phase B: Your name and photos
- **#3:** sign-up saves the full name on the Supabase account (`user_metadata.full_name`). `useAuth()` exposes `fullName`, and it can be updated. Its first name pre-fills "Your first name".
- **#7:** `partner1Photo` / `partner2Photo` on the plan row, as a storage path. Photos upload to a private `couple-photos` bucket that only wedding members can read or write, and are shown through signed URLs. In local-only mode (no Supabase) the local file is used.
- **Tests:** name parsing, photo path rules; SQL: a member can read, a stranger can't.

## Phase C: Events
- New synced list domain `weddingEvents`: `{ id, name, date, venue, createdAt, updatedAt }`.
- Preset names (Engagement party, Mehndi/Henna, Haldi, Nikkah Ceremony, Walima/Reception, Rehearsal Dinner, Bridal Shower, Bachelor/Bachelorette, After-Party), plus custom names.
- `useWeddingEvents()`: add/remove (with a toggle by name for the onboarding checklist), set date and venue.
- **Tests:** toggling presets, custom names, no duplicates, sync diff and merge for the new domain.

## Phase D: Coming up
- Optional `area` on tasks (`guests`, `vendors`, `budget`, `seating`, `events`, `planning`). When it isn't set, it falls back to a mapping from the category.
- Pure selectors `comingUp(tasks, today, n)` and `planningProgress(tasks)` for Home ("Due tomorrow · Guests", "38 of 50").
- **Tests:** ordering, "Due tomorrow / in 4 days" labels, area fallback, progress.

## Phase E: Notifications
- **Tables:**
  - `push_tokens`: one per phone.
  - `notifications`: one row per recipient, with read/unread.
  - Row-level security means each person only sees their own.
- **Triggers that create notifications:**
  - The partner completes a task, adds a guest, gets an RSVP change, marks a vendor payment paid, or changes the wedding date. Bursts are combined ("Alex added 3 guests") so a busy edit session isn't a flood.
  - A guest uploads a video, photos or a moment.
  - The partner joins (`redeem_wedding_invite`).
- **Sending:** a `send-push` Edge Function delivers new rows through Expo's push service. The app registers its push token after sign-in.
- **Bell list:** server notifications, plus local task/payment reminders computed on the phone, with read state.
- **Tests:** reminder computation, inbox merge and read state; SQL checks in rolled-back transactions (each trigger fires, the burst is combined, a stranger sees nothing).
- **Needs from you later:** push only works in a development or store build, and Android push needs a Firebase (FCM) key added to EAS (`eas credentials`).

## Round 2 status (2026-10-12)

- **Automated:** 85 unit tests across 13 suites, `tsc --noEmit` clean, and Metro bundles for Android and iOS.
- **Found and fixed along the way:** `addDays`, `todayISO` and the date picker converted dates through UTC. Anywhere east of UTC (e.g. Pakistan, UTC+5) that made every computed due date, and every picked date, a day early. A test pinned to Asia/Karachi now covers it.
- **Database:** both files applied. A rolled-back test confirmed: partner joined, folded "Zayn added 3 guests", RSVP, task done, payment paid, date changed, guest video to both partners, tombstones quiet, a stranger sees nothing and can't upload photos, a member can, mark-all-read works, clients can't write notifications directly.
- **Waiting on you:**
  2. Deploy `send-push` and set its secret and the two Vault values (steps at the bottom of `notifications.sql`).
  3. For Android push, add a Firebase (FCM v1) key to EAS: `eas credentials`.
- **Not done (UI):** no screens use the new hooks yet: `useWeddingDetails`, `usePartnerPhotos`, `useWeddingEvents`, `useNotificationInbox`, and `comingUp`/`planningProgress` from `planningSelectors.ts`. #28, the tab bar, is a UI decision.
