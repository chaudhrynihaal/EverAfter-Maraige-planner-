# The Wedding Journal

An all-in-one wedding planning companion for iOS and Android, from engagement to "I do." Built with React Native / Expo. The plan lives on the device; Supabase backs the parts that need a server: guest uploads, partner accounts and sync, memory uploads, and the AI proxy.

_Last checked against the code: 2026-10-05._

## Elevator pitch

The Wedding Journal helps an engaged couple plan a wedding end-to-end on their phones: tasks and deadlines, vendor budgets and payments, a drag-and-drop seating chart, a guest list with RSVP tracking, an AI wedding assistant, a shared memory journal, and guest-facing pages (video guestbook, photo sharing, "share a moment") that guests open in their own phone's browser with no app install. The two partners can each sign in and share one wedding. The whole plan syncs between their phones; the Vault and chats with the AI stay on the phone that wrote them.

## Tech stack

- **Framework**: React Native 0.86 + Expo SDK 57, React 19.2, TypeScript 6
- **Navigation**: React Navigation 7 (bottom tabs + a native stack per tab)
- **Local storage**: AsyncStorage behind a single `AppDataContext`: one JSON blob holding the whole plan, normalized on every load by `src/storage/migrate.ts`. Secrets (app-lock PIN, wedding secret, AI and Unsplash keys) live in `expo-secure-store` instead.
- **Backend**: Supabase. Postgres + Storage for guest uploads and memories, Auth for partner accounts, a `wedding_entities` table + Realtime for partner sync, and an Edge Function (`ai-proxy`) in front of OpenRouter. All of it is optional: with no Supabase env vars the app runs fully local with no sign-in.
- **AI**: OpenRouter, through the `ai-proxy` Edge Function by default, or directly with the user's own key from Settings
- **Payments**: RevenueCat (`react-native-purchases`), iOS only so far
- **Guest-facing web pages**: three static pages in `guestbook-web/`, deployed separately on Vercel
- **Notable libraries**: `expo-camera` / `expo-video` / `expo-audio` (video guestbook kiosk, venue preview, voice notes), `react-native-view-shot` (invitation PNGs), `react-native-reanimated` 4 + `react-native-worklets`, `expo-linear-gradient`, `expo-local-authentication` (biometric unlock), `expo-contacts` (guest and bridal-party import), `expo-notifications`, `expo-location` (currency detection, memory geotags), `@react-native-community/netinfo` (sync triggers), `react-native-qrcode-svg`, `expo-print` (seating chart), `expo-document-picker` + `react-native-webview` (vendor contracts, backup import)
- **Fonts**: Cormorant Garamond (serif), DM Sans (sans) and Great Vibes (script) load app-wide in `App.tsx` and are referenced through `src/theme/tokens.ts`. The invite generator also loads Playfair Display and Cormorant.

## Architecture

- **Local-first store**: `src/storage/AppDataContext.tsx` is the single source of truth. Screens read and write it through small per-domain hooks in `src/storage/repositories/` (`useGuests`, `useVendors`, `useBudget`, `useMemories`, ...) and never touch AsyncStorage directly. Writes are debounced (250 ms). `seed.ts` fills a first launch with demo content.
- **Launch gates** (`src/navigation/RootNavigator.tsx`), outermost first: App Lock → sign-in (only when Supabase is configured) → link the account to a wedding → onboarding (Welcome, Names, Dates, Origin Story) → main tabs. The memory capture button (`MemoryFab`) floats over the main app from the root and hides on full-screen routes.
- **Two Supabase clients, kept apart on purpose**:
  - `src/services/supabase.ts` is anonymous. It serves guest-facing data (video guestbook, guest photos, memories). Each wedding is isolated by its `wedding_id` plus a per-wedding secret, sent as the `x-wedding-secret` header and checked by RLS (`supabase/wedding_secrets.sql`). The app registers its secret on every launch; the first registration for a `wedding_id` wins and later ones are no-ops. A partner's phone gets the shared wedding's secret from the server when it joins, and every link check re-syncs it (`get_wedding_secret`, `src/storage/repositories/useWeddingLink.ts`), so a phone whose secret disagrees with the server repairs itself.
  - `coupleClient` in `src/services/auth.ts` is signed in. It serves partner membership and synced plan data; RLS checks `auth.uid()` membership.
- **Account controls** (Settings ▸ Account, `src/components/account/AccountSection.tsx`): the signed-in email, whether the partner has joined, a fresh invite code while they haven't (codes expire after three days), and sign-out. Signing out clears the sync queue and keeps the plan on the phone.
- **Secrets stay out of the blob**: `appLockPin` and `weddingSecret` are stripped before every AsyncStorage write and kept in Keychain/Keystore (`src/storage/secureProfile.ts`).
- **Currency**: one-time, silent, location-based detection right after onboarding (`src/services/currencyDetection.ts`), overridable in Settings. It drives all money formatting through `profile.currencyCode`.
- **App Lock**: optional 4-digit PIN plus biometrics. It re-locks after 5 minutes in the background, and the wrong-PIN lockout survives restarts.
- **Notifications**: payment reminders, a daily overdue critical-task check, and a post-wedding vendor-review prompt (`src/services/notifications.ts`).
- **Deep linking**: `everafter://guestbook/:mode` relaunches the Video Guestbook straight into kiosk recording, so a reception device can recover after its screen locks.

## Partner accounts & sync

- **Sign-in**: Supabase Auth with email + password or an emailed one-time code; one account can use both. "Forgot password" is sign in with a code, then set a new password (`src/screens/auth/`).
- **Linking** (`src/screens/auth/LinkWeddingScreen.tsx`): one partner picks "Use this phone's plan", which claims the phone's local `wedding_id` and shows an 8-character invite code (single-use, expires after 72 hours) before continuing into the app. Claiming queues the whole local plan for upload. The other partner enters the code to join, which replaces their phone's shared plan with the partner's and skips onboarding. Signing in on a new phone adopts the wedding the account already belongs to and replaces its plan the same way (`useWeddingLink`).
- **Sync engine** (`src/services/entitySync.ts`, driven by `useEntitySync`): local writes are diffed and stamped with `updatedAt` in one place (`src/storage/syncDomains.ts`, called from `AppDataContext.update`), queued in an AsyncStorage outbox, pushed in chunks of 200, then pulled in pages of 1,000. There is one row per entity in `wedding_entities`. The last write wins per entity, decided by `updatedAt`. Pulled rows are applied with `update(fn, { fromSync: true })`, which skips the diff so they are never pushed back. Deletes are tombstones, and the pull cursor uses the server-stamped `server_at`. Sync runs after a local edit, on reconnect, on foreground, every 20 s, and when Realtime reports a change from the partner.
- **What syncs** (`SYNCED_LISTS` in `syncDomains.ts`): guests, tasks, budget categories, transactions, vendors, seating plans, bridal party, lookbook boards, Day-Of timeline, emergency kit, name-change steps and origin story. The couple's names, dates, currency and total budget sync as a single `plan` row. Kept off on purpose: the Vault, the AI chat history, device preferences (theme, app lock, active seating plan) and memories and guest media, which have their own uploaders.
- **Conflicts are per entity.** A seating plan (with all its tables) or a lookbook board (with its items and both partners' votes) is one entity, so two simultaneous edits to the same plan or board keep only the later one.
- **Upgrade backfill**: weddings linked when only guests synced are upgraded once. The owner's phone uploads everything else and writes a `meta`/`schema-2` marker row. The partner's phone holds back its own edits to those domains until the marker appears, then drops its copy and pulls the owner's.

## Wedding details, events and notifications (backend only; no screens yet)

- **Wedding details** (`src/storage/weddingDetails.ts`, `useWeddingDetails`): the onboarding answers from the Figma design. Date precision (exact / month / undecided; a month-only date is stored as the 1st), each partner's role, city and country (`src/utils/countries.ts`), destination flag, up to 3 styles, ceremony type, guest estimate and "budget not sure yet". All of them ride on the synced `plan` row.
- **You vs. your partner:** `profile.mySlot` (device-only) says which partner holds this phone. Whoever claims the wedding is 1, whoever joins is 2. `partnersFromHere()` turns the shared partner1/partner2 fields into "me" and "partner".
- **Name and photos:** sign-up can store a full name on the account (`user_metadata.full_name`, `useAuth().fullName`). Partner photos upload to the private `couple-photos` bucket and are shown via signed URLs (`usePartnerPhotos`); without Supabase they stay on the phone.
- **Events** (`src/storage/weddingEvents.ts`, `useWeddingEvents`): Mehndi, Nikkah, Walima and so on, each with an optional date and venue. A synced `weddingEvents` domain, separate from the Day-Of run sheet.
- **Home selectors** (`src/storage/planningSelectors.ts`): `comingUp()` ("Due tomorrow · Guests") and `planningProgress()`. Tasks have an optional `area`, which falls back to a mapping from their category.
- **Notifications** (`supabase/notifications.sql`, `supabase/functions/send-push`, `useNotificationInbox`):
  - **What notifies:** the partner completing a task, adding a guest, changing an RSVP, paying a vendor or changing the date; guest uploads; the partner joining. A burst from one person folds into one unread row and one push.
  - **The bell list** merges those rows with task and payment reminders computed on the phone.
  - **Push** registers after sign-in once notifications are allowed, and only works in a development or store build.

## Memories

- **Capture** (`MemoryFab` → `MemoryCaptureFlow`): photo, video or voice note, with a caption, a mood (funny, emotional, chaos, sweet, surprising) and a privacy setting. "Private" means "just for you two, never exported": it still uploads to the shared wedding but is left out of every journal and export. Captures are auto-tagged with the Day-Of run-sheet event happening at the time, and can be geotagged.
- **Upload queue** (`src/services/memorySync.ts`, `useMemorySync`): the file goes up first, then the row, keyed on the local id so a retry can't duplicate. Two uploads run at a time. Retries back off 5 s → 30 s → 2 min → 10 min, then wait for a manual retry. Videos over 25 MB wait for Wi-Fi. Local files are kept so the timeline works offline.
- **Pull**: guest moments and the partner's captures come down from the `memories` table on launch, foreground and reconnect.
- **Guest moments** arrive as `pending` and only reach the timeline once approved in More ▸ Guest moments.
- **Wedding journal / montage** (`src/services/montage.ts`, `MontageScreen`): builds a timed plan from shareable memories in one of three code-drawn themes (`src/config/montageThemes.ts`) and plays it in the app. "Auto-curate highlights" asks the AI to choose moments from captions, moods, event tags and dates only; no media is sent. Voice notes get a best-effort transcript for subtitles (`src/services/transcription.ts`).
- **Save as video** (`src/components/memory/MontageExporter.tsx`, `src/services/montageExport.ts`, `src/services/montageTimeline.ts`): renders the journal into a 1080×1920 H.264 MP4 on the phone with `react-native-view-recorder`. Time is stepped by hand (frame N shows the journal at N/24 s), so the file is frame-exact on any phone. The player and the exporter share one timeline (`buildFrames`, `frameAt`, `entranceAt`). The button only appears when the native module exists, so Expo Go never loads it. The finished file can be saved to Photos or shared.

## Guest-facing web pages

Guests scan a QR code shown in the app and open a plain page in their own phone's browser. Each URL carries `?w=<weddingId>&k=<weddingSecret>`, and the page sends the secret as `x-wedding-secret` on every Supabase request. Base URLs live in `src/config/guest*.ts` (deployed at `everafter-gilt.vercel.app`).

| Page | What guests do | Where it lands |
|---|---|---|
| `index.html` | Record a video message (up to 60 s, front/back camera, mirror choice) | `guestbook_submissions` + `guestbook-videos` bucket → Video Guestbook |
| `photos.html` | Share up to 10 photos | `photo_submissions` + `guest-photos` bucket → Guest Photos |
| `moment.html` | Send one photo or short video (up to 60 MB) with a note | `memories` (`source: 'guest'`, `pending`) → Guest moments |

## AI

- Ask Vera (planning chat) and the Disagreement Mediator both go through `callAI()` in `src/services/aiService.ts`.
- **Default path**: the `ai-proxy` Edge Function holds the real OpenRouter key, checks the wedding id + secret, and caps usage at 30 requests per wedding per day and 2,000 per day overall (`supabase/ai_proxy.sql`). The model is fixed server-side (`openai/gpt-4o-mini`).
- **Own key**: a key pasted into Settings is stored in `expo-secure-store` and calls OpenRouter directly, using the model set in Settings (default `EXPO_PUBLIC_OPENROUTER_MODEL`).
- When neither path answers (offline, capped, no Supabase), Ask Vera shows a short canned reply and the Mediator shows a fixed list of compromise tips.
- Voice-note transcription only runs with the user's own key; the proxy handles text only.

## Paywall (RevenueCat)

- `src/services/purchases.ts` defines six entitlements (`vera_ai`, `guest_media`, `montage`, `ar_preview`, `invite_templates`, `guest_capacity`) and seven products. `useEntitlements` exposes live entitlement state.
- Six upgrade sheets exist (`src/components/paywall/`), but **none of them gates a feature yet**. The only way in is More ▸ "Upgrade sheets", a QA screen that opens each sheet and can run a real purchase. The free-tier limits in the sheet copy (75 guests, 50 guest photos, a watermarked Classic Elegance invite) aren't enforced anywhere.
- iOS only; there is no Android key yet. The current key is a RevenueCat Test Store key, so no real charges. Prices fall back to placeholder GBP amounts until products load.

## App structure (bottom tabs)

1. **Dashboard**: wedding countdown, critical-path tasks, quick links, and Zen Mode (a calmer, decluttered view).
2. **Planning**: Checklist (subtasks, dependencies, critical path; due dates shift with the wedding date), Vendors (several categories each, quotes, contracts, payments), Seating (multiple floor plans with tables, stage and sofas, "do not seat with" conflicts, print/PDF), Bridal Party (roles, mission briefs, WhatsApp), Lookbook (boards, like/dislike votes from each partner, Unsplash search, image from any pasted link), Generate Invites, Day-Of run sheet (timeline + emergency kit), Post-Wedding (thank-you notes, name-change checklist, vendor reviews).
3. **Budget**: overview, transactions (with receipts), reimbursements, payment scheduler. Marking a vendor payment paid creates the matching budget transaction (`src/storage/vendorBudgetLink.ts`).
4. **Guests**: RSVP status, meal choice, plus-ones, gifts, "do not seat with", contact import and a sync-status badge. Guest Detail links into seating and "Send save-the-date".
5. **Vera AI**: Ask Vera. The Mediator lives under More.
6. **More**: Memories, Wedding journal, Guest moments, Ask Vera, Mediator, Video Guestbook (guest QR + on-device kiosk recording), Guest Photos, Venue Preview (a camera overlay mock-up), Backup (export, import, reset), Upgrade sheets (QA only), Settings (names, dates, currency, account and partner invite, AI and Unsplash keys, theme, app lock), and The Vault.

**The Vault** is a private area behind its own PIN (ring budget, ring size, secret notes) that never syncs. Decoy mode relabels it "Notes" in the menu and shows an empty notes screen instead of the PIN pad.

## Generate Invites

Planning ▸ Generate Invites, also opened from Guest Detail ("Send save-the-date"). Fully code-drawn, with no template image assets:
- Fills in both names, the wedding date and the venue (the first vendor tagged `Venue`) from app data. Venue, time and an on-card message are editable.
- 5 templates (Classic Elegance, Modern Minimalist, Rustic, Vintage, Geometric), each built from a gradient background, an accent palette, Google Fonts and a decoration treatment.
- Tap-to-edit text with a font-size stepper per field.
- **Download image** saves a PNG to the photo library. **Send via WhatsApp** opens the native share sheet with the PNG. **Send to all guests** opens each guest's WhatsApp chat in turn, prefilled with the invite *text* (WhatsApp's URL scheme can't attach an image), and the user taps Send in each one.

## Data model (high level; see `src/storage/types.ts`)

One `AppData` object, normalized by `migrate.ts` on every load:
- `CoupleProfile`: names, dates, onboarding and app-lock state, theme, currency, plus `weddingId` and `weddingSecret` (the secret lives in SecureStore, not the blob)
- Tasks (category, priority, subtasks, dependencies, critical path; `originalOffsetDays` lets due dates follow the wedding date)
- Vendors (several categories, quotes, contract, payments, review)
- Guests (RSVP, meal, plus-one, gift, thank-you sent, table, do-not-seat-with; `updatedAt` settles sync conflicts)
- Seating plans (several layouts; tables, stage and sofas with shape, rotation and capacity), budget categories and transactions, bridal party, lookbook boards, origin story, Day-Of timeline and emergency kit, name-change steps, the Vault, Ask Vera chat history
- `VideoGuestbookEntry` / `GuestPhotoEntry`: guest submissions pulled down from Supabase, plus kiosk recordings made on the device
- `Memory` / `MontagePlan`: Memory Capture entries (with sync and moderation status) and a planned reel

## Supabase setup

There is no migrations folder. Each SQL file in `supabase/` is idempotent and is run by hand in the Supabase SQL editor. Run `wedding_secrets.sql` first, since the others depend on it:

1. `wedding_secrets.sql`: the `weddings` table, `register_wedding_secret()` and `wedding_secret_matches()`
2. `guestbook_isolation.sql`: `guestbook_submissions`, `photo_submissions` and their buckets
3. `memories.sql`: the `memories` table and bucket
4. `ai_proxy.sql`: `ai_usage` and `check_and_increment_ai_usage()`
5. `collaboration.sql`: `wedding_members`, `wedding_invites`, `wedding_entities`, the claim/invite functions, and Realtime on `wedding_entities`
6. `partner_secret.sql`: `get_wedding_secret()`, which gives a signed-in member the wedding's secret so a joined partner's phone can use guest uploads, QR codes and the AI proxy
7. `couple_photos.sql`: the private `couple-photos` bucket for the partners' photos, readable and writable only by the wedding's members
8. `notifications.sql`: `notifications` (the bell list), `push_tokens`, the triggers that write notifications, and the push dispatch to the `send-push` Edge Function (it needs two Vault secrets; steps are at the bottom of the file)

The `supabase/functions/ai-proxy` Edge Function needs the `OPENROUTER_API_KEY` secret. All three storage buckets are public-read, because media is shown by public URL; inserts and deletes are checked against the wedding secret.

## Tests

`npm test` runs Jest (`jest-expo` preset) over `__tests__/*-test.ts`. The tests cover pure logic plus sync I/O against a fake Supabase client: diff, stamping, merge, push chunking, pull paging, link decisions, partner status, montage music, the video-export timeline, wedding details, events, the Home selectors, the bell list and date handling (pinned to Pakistan time). Shared mocks are in `__tests__/setup.ts`. Run `npx tsc --noEmit` alongside it.

## Environment variables (`.env.local`, not committed)

- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`: everything server-side (guest uploads, accounts and sync, memories, the AI proxy). Without them the app is local-only with no sign-in, and AI falls back to canned replies unless the user adds their own key.
- `EXPO_PUBLIC_REVENUECAT_IOS_KEY`: currently a Test Store (`test_`) key; swap in the real `appl_` key before a production build.
- `EXPO_PUBLIC_OPENROUTER_MODEL`: default model for the bring-your-own-key path only.
- `EXPO_PUBLIC_UNSPLASH_ACCESS_KEY`: optional Lookbook image search; can also be pasted in Settings. Not set in the current `.env.local`.
- `EXPO_PUBLIC_OPENROUTER_API_KEY` is gone. The shared key now exists only as the Edge Function's `OPENROUTER_API_KEY` secret.

## Known gaps (as of 2026-10-12)

- **The Figma onboarding and Home have backend support but no screens yet** (see above). Push still needs the `send-push` deploy, its secret, and an FCM key for Android.
- **Photos, receipts and contracts sync as file paths**, not files, so on the partner's phone they're blank (avatars fall back to initials, and opening a contract explains where it is). Uploading the files is not built yet.
- **Restoring a backup or resetting while linked** (`replaceAll`) changes only this phone; nothing is pushed to the partner.
- Edits a partner's phone makes to tasks, budget and the rest while it waits for the owner's upgrade are dropped when the owner's copy arrives.
- Paywall sheets aren't wired to any feature, the free-tier limits aren't enforced, and Android purchases aren't set up.
- Montage: no music tracks are bundled (add files to `assets/music/` and register them in `src/config/montageMusic.ts`); couples can pick a song from their phone instead.
- **Video export is untested on a device.** It's built and unit-tested, but needs a development build (`eas build --profile development`) to try. In exports, voice notes have no sound (the recorder takes one audio source, the music), video clips play as 8 stills a second, and Android exports have no music: react-native-view-recorder 0.4.1 feeds compressed audio to its Android encoder undecoded, which would come out as noise.

## Known constraints worth remembering

- **Expo Go compatibility shaped several features**: video export only works in a development or store build, since it needs a native module (`react-native-view-recorder`; ffmpeg-kit was retired), no true background upload, and the venue preview is a screen-space overlay rather than ARKit/ARCore. `eas.json` defines `development` (dev client), `preview` and `production` profiles for when native modules are needed.
- **Expo Go on the iOS App Store** has no "Enter URL manually" option, so connecting a physical device means scanning the QR code with the phone's Camera app.
- **WhatsApp** has no public API for attaching media to a specific chat outside its paid Business API. Images go through the OS share sheet; per-guest sends prefill text through the `whatsapp://send` URL.
- **`wedding_id` is not a secret.** Every guest-facing Supabase call must carry the wedding secret header, which is why there are two clients.
- **Backup files contain the wedding secret** (so a restore on a new phone keeps guest uploads working). Treat exports as sensitive. The app-lock PIN is never exported.
- **Bulk replacements go through `replaceAll`, not `update`.** `update()` diffs every change and queues synced entities, so clearing a list through it would push a tombstone for each item to the partner. `LinkWeddingScreen` uses `replaceAll` for this reason.
- Read `AGENTS.md` before touching Expo APIs: it points at the versioned SDK 57 docs, which differ significantly from older versions.

## Repo layout

```
App.tsx              Root providers (fonts, theme, app data, auth, navigation); configures RevenueCat
src/
  components/        Shared UI primitives, plus memory/ (capture flow, FAB, montage player) and paywall/ (upgrade sheets)
  config/            Guest page URLs, montage themes and music
  navigation/        RootNavigator (lock → auth → link → onboarding → tabs) and one navigator per tab
  screens/           One folder per feature area (auth, checklist, budget, guests, seating, vendors, memories, more, vault, ...)
  services/          supabase (guest client), auth (couple client), entitySync, memorySync, memoryStorage, montage,
                     memoryCuration, transcription, aiService, purchases, notifications, currencyDetection,
                     imageSearchService, linkPreviewService, mediaDownload
  storage/           AppDataContext, AuthContext, repositories/ (per-domain hooks), types, migrate, seed, defaults,
                     syncDiff, secureProfile, vendorBudgetLink
  theme/             Theme provider and tokens (light/dark)
  utils/             Date/currency formatting, ids, memory event matching and permissions
supabase/            Hand-run SQL schema files and the ai-proxy Edge Function
guestbook-web/       Static guest pages (video, photos, moment), deployed to Vercel
eas.json             EAS build profiles
QA_REPORT.md         Point-in-time audits from July and September; both predate accounts, sync and SDK 57
UI_AUDIT.md
```
