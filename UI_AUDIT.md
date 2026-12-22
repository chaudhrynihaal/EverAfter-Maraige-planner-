# 🎨 UI Inventory & Redesign Audit

**Project**: The Wedding Journal (React Native / Expo SDK 54, TypeScript, React Navigation — bottom tabs + native stacks per tab)
**Scope**: Every screen/route in the app (`src/screens/`, routed via `src/navigation/`) plus the two standalone guest-facing web pages (`guestbook-web/`). Read-only audit — no source files were modified.
**Purpose**: A structured, per-screen inventory to plan a visual redesign against — inputs, interactive elements, data sources, navigation, shared vs. screen-specific UI, and which screens carry complex state or custom-drawn UI that'll need special care.

---

## How to read this document

Each screen entry follows the same shape:

- **Purpose** — one line on what the user does here
- **Inputs** — every text field, dropdown, date picker, toggle, slider, with label + data type
- **Interactive elements** — buttons, swipes, drag-and-drop, modals/bottom sheets triggered from here
- **Data displayed** — lists/cards/charts/counters/images and where the data comes from
- **Navigation** — what this screen links to / is reached from
- **Shared components used** — which `src/components/*` primitives appear
- **Notes** — complexity flags, custom-drawn UI, anything needing special redesign care

**Data source legend** used throughout:
- **AppDataContext** (or "local storage") — the single persisted AsyncStorage JSON blob, read/written via a per-domain hook in `src/storage/repositories/` (e.g. `useTasks`, `useGuests`, `useBudget`). This is the source for almost everything in the app.
- **Supabase** — the one true backend; holds guest-submitted video/photo guestbook data (`src/services/supabase.ts`), synced down into the app.
- **OpenRouter** — AI calls for Ask Vera / Mediator (`src/services/aiService.ts`), degrades to canned offline copy without an API key.
- **Device APIs** — `expo-contacts`, `expo-image-picker`, `expo-camera`, `expo-local-authentication`, `expo-secure-store`, etc. — native/device-local, not app storage.
- **External API** — Unsplash image search (`src/services/imageSearchService.ts`) and link-preview fetching (`src/services/linkPreviewService.ts`).
- **Static** — hardcoded in the component, no dynamic source.

---

## Design tokens (centralized)

Fully centralized in `src/theme/tokens.ts`, exposed app-wide via `src/theme/ThemeProvider.tsx`'s `useTheme()` hook (no screen hardcodes raw color/spacing values — everything pulls from this). Theme mode (`light` / `dark` / `system`) is user-overridable in Settings and persisted to AsyncStorage independently of the main data blob.

- **Colors** (`lightColors` / `darkColors`, same primary/secondary across modes): primary `#B76E79` (rose gold), primaryLight `#E8C7CD`, secondary `#1A2A3A` (deep navy), background/surface/textPrimary/textSecondary/border/success/error/overlay — each has a light and dark value. This is the "Rose Gold / Deep Navy — romantic luxury" system referenced directly in the tokens file's own header comment.
- **Spacing scale**: `xs 4, sm 8, md 16, lg 24, xl 32, xxl 48, xxxl 64`.
- **Radii**: `sm 8, md 16, lg 24, pill 999`.
- **Typography scale**: h1 (32/700), h2 (24/600), h3 (18/500), body (16/400, 1.6 line-height), caption (13/600, uppercase, letter-spaced), number (40/700 — used for big stats like the countdown).
- **Shadows**: `card`, `cardPressed`, `fab` — three elevation presets (shadow + Android `elevation`).
- **Springs**: two Reanimated spring presets (`default`, `snappy`) reused for button-press and other micro-interactions.
- **Category colors** (`categoryColors`): a fixed color per budget/task category (Venue, Catering, Attire, Invites, Decor, Legal, Transport, Honeymoon, Misc) — drives the Budget donut chart and category chips app-wide.

This is a clean foundation for a redesign — a new visual system can likely just redefine `tokens.ts` and `ThemeProvider` values and have most of the app follow along, **except** the handful of screens flagged below that draw custom UI outside the token system (gradients, SVG, hand-built decorations).

---

## Shared component library (`src/components/`)

25 reusable primitives. Everything below is used by multiple screens unless noted "single-use" in a screen's Notes.

| Component | Role |
|---|---|
| `Screen` | Standard page wrapper — `SafeAreaView` + optional `ScrollView`, themed background, standard padding |
| `Header` | Title bar — back chevron, title, right-side slot. **Not used** by `PlanningHubScreen` (renders its own `Text` title instead) — a redesign inconsistency to fix |
| `Button` | Primary/secondary/tertiary variants, animated press (Reanimated spring + haptics) |
| `Card` | Bordered/shadowed content container, the base building block for most list rows and sections |
| `TextField` | Standard labeled text input |
| `Select` | Labeled dropdown |
| `DateField` | Labeled date picker |
| `Toggle` | Labeled boolean switch |
| `Chip` | Filter/selection pill — used for single-select (category filters) and multi-select (e.g. vendor categories) interchangeably |
| `BottomSheet` | Modal sheet wrapper — nearly every "Add X" flow in the app is a `BottomSheet` |
| `ListRow` | Generic tappable list row (icon/label/subtitle/chevron) — used for menus and data rows alike |
| `EmptyState` | Standard "nothing here yet" placeholder, used consistently across nearly every list screen |
| `Fab` | Floating action button, bottom-right, opens the screen's primary "Add" sheet |
| `Avatar` | Photo-or-initials circle (guests, bridal party, contacts) |
| `GuestRow` | Guest-list-specific row (name + `RsvpDot` presumably) |
| `RsvpDot` | Small colored dot indicating RSVP status |
| `TaskRow` | Checklist-specific row (title, category, due date, done state) |
| `CriticalTaskCard` | Dashboard-specific card — urgency badge + checkmark button, wraps `Card` |
| `CountdownWidget` | Live Days/Hrs/Min/Sec countdown to the wedding date, pulsing animation, wired to `profile.weddingDate` |
| `ProgressRing` | Hand-rolled SVG circular progress ring (`react-native-svg`, stroke-dasharray math) — used for emergency-kit completion, name-change progress, thank-you-note progress |
| `DonutChart` | Custom-drawn segment chart — Budget's spend-by-category visualization |
| `LineChart` | Custom-drawn chart (not seen in detail this pass — confirm usage before redesign) |
| `SwipeableRow` | Swipe-to-reveal-action row — used for vendor delete |
| `SwipeCard` | Tinder-style swipe-left/right card — powers the Thank-You Notes queue |
| `StarRating` | Tap-to-rate star row — task priority, vendor reviews |
| `PinPad` | Custom numeric keypad + dot-progress indicator — App Lock, Vault gate, Settings PIN setup |

---

## Navigation map

Bottom tab bar (`MainTabNavigator`, `headerShown: false` throughout, each tab is its own native stack):

```
Root (RootNavigator)
├─ Onboarding stack        (shown until profile.onboardingComplete)
│   Welcome → Names → Dates → OriginStory  → flips into Main
├─ AppLockScreen            (conditional full-screen overlay, not a stack — shown when PIN/biometric lock is engaged)
└─ Main (MainTabNavigator — 6 bottom tabs)
    ├─ Dashboard tab   → DashboardHome, TaskDetail, ZenMode
    ├─ Planning tab    → PlanningHub, Checklist, TaskDetail, Vendors, VendorDetail, Seating,
    │                    BridalParty, Lookbook, LookbookBoard, ImageSearch, InviteGenerator,
    │                    DayOf, PostWedding, ThankYou, NameChange, VendorReview
    ├─ Budget tab      → BudgetOverview, Transactions, Reimbursements, PaymentScheduler
    ├─ Guests tab      → GuestList, GuestDetail, InviteGenerator
    ├─ Vera AI tab     → AskVera, Settings   (dedicated tab entry to the same AskVeraScreen used from More)
    └─ More tab        → MoreMenu, Settings, VaultGate, VaultHome, AskVera, Mediator,
                         VideoGuestbook, GuestPhotos, ArPreview, Backup
```

Notable cross-tab reuse: **`InviteGeneratorScreen`** is registered in both the Planning stack and the Guests stack (optional `guestId` param). **`AskVeraScreen`** and **`SettingsScreen`** are registered in both the dedicated AI tab and the More tab. **`TaskDetailScreen`** is registered in both the Dashboard stack and the Planning stack. Deep link `everafter://guestbook/:mode` routes straight into `VideoGuestbook` (used to relaunch a locked reception kiosk).

---

## Screen inventory, by feature area

### Dashboard

#### Dashboard Home — `src/screens/dashboard/DashboardScreen.tsx`
- **Purpose**: Home screen — greets the couple, shows the wedding countdown, surfaces critical-path tasks needing attention.
- **Inputs**: None.
- **Interactive elements**: Pressable "Switch to Zen Mode" card → ZenMode; per-task checkmark on each `CriticalTaskCard` (blocked-by-prerequisite gating shows a native `Alert`); tap a task card → TaskDetail.
- **Data displayed**: Greeting from `profile.partner1Name`/`partner2Name`; `CountdownWidget` driven by `profile.weddingDate`; critical-path task list from `useTasks().criticalPath`; `EmptyState` when none. All **AppDataContext**.
- **Navigation**: → ZenMode, → TaskDetail. Initial route of the Dashboard tab.
- **Shared components**: Screen, Card, EmptyState, CountdownWidget, CriticalTaskCard.
- **Notes**: Straightforward. The "blocked by prerequisite" alert-based gating logic is worth preserving but could become an in-app message component instead of a native `Alert` in redesign.

#### Zen Mode — `src/screens/dashboard/ZenModeScreen.tsx`
- **Purpose**: A calming full-screen break — random affirmation, 5-minute guided breathing timer, single most-important task.
- **Inputs**: None (text-link-style "Start"/"Breathe again" triggers).
- **Interactive elements**: Start/replay breathing exercise.
- **Data displayed**: Random affirmation (**Static** local array); one critical-path task title (**AppDataContext** via `useTasks`).
- **Navigation**: Reached only from Dashboard's "Zen Mode" card; back only.
- **Shared components**: Header, Card. Does **not** use `Screen` — custom `LinearGradient` + `SafeAreaView` instead.
- **Notes**: ⚠️ **Custom/complex** — Reanimated-driven breathing-circle pulse (`withRepeat`/`withTiming`/`cancelAnimation`) running alongside an independent `setInterval` countdown (two separate clocks, could drift). Three-state machine (`idle`/`running`/`completed`) tracked as separate booleans rather than one enum — simplification opportunity.

### Onboarding

#### Welcome — `src/screens/onboarding/WelcomeScreen.tsx`
- **Purpose**: First screen — brand intro, "Get Started."
- **Inputs**: None. **Interactive**: single Button → Names.
- **Data displayed**: Fully **Static** (emoji, title, tagline).
- **Navigation**: Root of onboarding stack → Names.
- **Shared components**: Button only (custom `LinearGradient` + `SafeAreaView`, not `Screen`).
- **Notes**: Simplest screen in the app — good baseline reference.

#### Names — `src/screens/onboarding/NamesScreen.tsx`
- **Purpose**: Collect both partners' first names, live decorative preview.
- **Inputs**: "Her Name" TextField (string), "His Name" TextField (string).
- **Interactive elements**: Continue Button (disabled until both filled) → writes profile, → Dates.
- **Data displayed**: Live "{name} & {name}" preview in a custom Google Font (`GreatVibes_400Regular`, loaded async via `useFonts`, silently falls back to system font — non-blocking). Seeded from **AppDataContext** (`useProfile`).
- **Navigation**: ← Welcome, → Dates.
- **Shared components**: Screen, Header, Card, TextField, Button.
- **Notes**: Async font-loading pattern here (decorative-only, never blocks progress) is worth replicating carefully anywhere else custom fonts appear (e.g. Invite Generator).

#### Dates — `src/screens/onboarding/DatesScreen.tsx`
- **Purpose**: Collect engagement + wedding date; warns if the wedding is very close.
- **Inputs**: "Engagement Date" DateField, "Wedding Date" DateField.
- **Interactive elements**: Continue Button → writes profile + schedules a local notification (`scheduleVendorReviewPrompt`) → OriginStory.
- **Data displayed**: Conditional "Buckle Up! 🎢" card if wedding is 0–29 days away (derived, not stored).
- **Navigation**: ← Names, → OriginStory.
- **Shared components**: Screen, Header, DateField, Button, Card.
- **Notes**: Hidden side effect on Continue (schedules a notification) — not visible in UI, worth documenting explicitly for redesign.

#### Origin Story — `src/screens/onboarding/OriginStoryScreen.tsx`
- **Purpose**: Final onboarding step — add a first shared-timeline memory (photo + story) before entering the app.
- **Inputs**: Photo picker (device library, **Device API**), "Title" TextField, "Date" DateField (defaults today), "Description" TextField (multiline).
- **Interactive elements**: Tap-to-pick photo (native library UI); "Enter The Wedding Journal" Button → conditionally saves entry, always completes onboarding.
- **Data displayed**: Selected photo preview (device-local URI).
- **Navigation**: ← Dates; "Enter The Wedding Journal" swaps the whole navigator (Onboarding → Main), not a normal push. Terminal screen of onboarding.
- **Shared components**: Screen, Header, TextField, DateField, Button.
- **Notes**: Silent no-op if title is left empty (photo/description discarded, no validation error shown) — flag for redesign.

### App Lock

#### App Lock — `src/screens/AppLockScreen.tsx`
- **Purpose**: PIN/biometric lock gating the entire app at launch or after 5 min backgrounded.
- **Inputs**: 4-digit PIN via `PinPad` (not a text field).
- **Interactive elements**: Numeric keys, backspace, optional biometric key (**Device API**, `expo-local-authentication`, auto-attempted on mount).
- **Data displayed**: Header text toggles "Enter your PIN" / "Incorrect PIN"; 4-dot progress indicator. Compares against `profile.appLockPin`/`biometricEnabled` (**AppDataContext**).
- **Navigation**: Not in any stack — rendered directly by `RootNavigator` in place of the whole nav tree when locked; `onUnlock()` callback reveals the app.
- **Shared components**: PinPad only (custom `SafeAreaView` layout, no Screen/Header).
- **Notes**: Wrong-PIN 500ms reset timer is now cleaned up on unmount (a fixed bug per `QA_REPORT.md` P2-003). Inactivity re-lock threshold logic lives in `RootNavigator`, not here — coupled but defined far apart; worth co-locating in redesign docs.

### Tasks (Checklist)

#### Checklist — `src/screens/checklist/ChecklistScreen.tsx`
- **Purpose**: Browse, search, filter, and toggle-complete tasks.
- **Inputs**: Search TextField (free text); category filter Chips (single-select, `'All' | TaskCategory`).
- **Interactive elements**: Tap checkbox to toggle done (dependency-blocked, native `Alert`); tap row → TaskDetail; Fab → `AddTaskSheet`.
- **Data displayed**: `TaskRow` list, sorted by due date (nulls last); `EmptyState` when filtered empty. **AppDataContext** (`useTasks`).
- **Navigation**: → TaskDetail. Reached from PlanningHub; entry screen of the Checklist flow.
- **Shared components**: Header, Chip, TaskRow, EmptyState, Fab, + `AddTaskSheet` (BottomSheet).
- **Notes**: Plain `ScrollView`, not virtualized — possible perf concern for large lists. Dependency-blocked completion alert logic duplicated with TaskDetail.

#### Task Detail — `src/screens/checklist/TaskDetailScreen.tsx`
- **Purpose**: View/fully edit a single task including subtasks.
- **Inputs**: Title, Description (multiline), Category (Select), Priority (StarRating 1–5), Due Date (DateField), "Is Critical Path?" (Toggle), Assigned To, Notes (multiline), "Add a subtask" (raw TextInput).
- **Interactive elements**: Trash icon (confirm-delete `Alert` → goBack); tappable subtask rows (checkbox); "Mark as Done" Button (dependency-blocked). **Every field writes to storage on change — no explicit Save.**
- **Data displayed**: Single Task record; read-only dependency list with ✅/⏳ status; subtasks list. **AppDataContext** (`useTasks`), resolved via `route.params.taskId`.
- **Navigation**: Reached from Checklist (`{taskId}`) and from Dashboard's TaskDetail route. Leaf screen.
- **Shared components**: Screen, Header, Card, TextField, Select, DateField, Toggle, StarRating, Button.
- **Notes**: No local "draft" state — every keystroke writes immediately (no debounce). Redesign should consider optimistic local editing to reduce write volume.

#### Add Task Sheet — `src/screens/checklist/AddTaskSheet.tsx`
- **Purpose**: Quick-create modal (subset of fields; rest default, edited later in detail).
- **Inputs**: Title (required), Description, Category (Select, defaults 'Misc'), Due Date (DateField), Assigned To — plus quick-pick Chips of bridal-party names (**AppDataContext**, `useBridalParty`).
- **Interactive elements**: "Add Task" Button (disabled until title filled).
- **Navigation**: Modal only, from ChecklistScreen.
- **Shared components**: BottomSheet, TextField, Select, DateField, Button, Chip.
- **Notes**: New tasks get hardcoded defaults (priority 3, not critical path, no dependencies) — silently skipped at creation, decide in redesign whether to surface upfront.

### Vendors

#### Vendors — `src/screens/vendors/VendorsScreen.tsx`
- **Purpose**: Browse/filter vendors by category, booked status.
- **Inputs**: Category filter Chips (single-select).
- **Interactive elements**: Swipe-to-delete (`SwipeableRow`, **no confirmation** — inconsistent with VendorDetail's confirmed delete); tap row → VendorDetail; Fab → `AddVendorSheet`.
- **Data displayed**: `ListRow` list (name, categories + booked status, colored booked-dot). **AppDataContext** (`useVendors`).
- **Navigation**: → VendorDetail. Reached from PlanningHub.
- **Shared components**: Header, Chip, ListRow, EmptyState, Fab, SwipeableRow, + AddVendorSheet.
- **Notes**: Delete-confirmation inconsistency (swipe = no confirm here vs. Alert-confirmed elsewhere) worth reconciling.

#### Vendor Detail — `src/screens/vendors/VendorDetailScreen.tsx`
- **Purpose**: Edit vendor contact info, booking status, quotes, payment schedule, contract document.
- **Inputs**: Name, Phone (phone-pad), Booked (Toggle); in Add Quote sheet: Price (decimal), Description, Includes (comma-separated → array); in Add Payment sheet: Amount (decimal), Due Date (DateField).
- **Interactive elements**: Trash icon (confirm-delete); "+ Add Quote"/"+ Add Payment" sheets; tap payment row toggles paid/unpaid; contract upload (**Device API**, `expo-document-picker`), preview via `Image` or an embedded `WebView` for non-image files (e.g. PDFs), "Open in another app" (**Device API**, `expo-sharing`).
- **Data displayed**: Vendor fields; quote cards (currency-formatted); payment cards; contract preview. **AppDataContext** (`useVendors`), `useProfile` for currency code.
- **Navigation**: Leaf, reached from Vendors.
- **Shared components**: Screen, Header, Card, TextField, Toggle, Chip, Button, BottomSheet, DateField.
- **Notes**: ⚠️ Most complex screen in the Vendors area — document picking, native share, and conditional embedded `WebView` PDF preview (extension-sniffed). Also triggers `schedulePaymentReminders` as a side effect on payment creation — preserve in redesign. Fields write directly to storage on change, same pattern as TaskDetail.

#### Add Vendor Sheet — `src/screens/vendors/AddVendorSheet.tsx`
- **Purpose**: Quick-create modal (name, categories, phone; email/address deferred to detail).
- **Inputs**: Name (required), Categories (multi-select Chip, ≥1 required), Phone (phone-pad).
- **Interactive elements**: "Add Vendor" Button (disabled until valid).
- **Shared components**: BottomSheet, TextField, Chip, Button.

### Bridal Party

#### Bridal Party — `src/screens/bridalParty/BridalPartyScreen.tsx`
- **Purpose**: Manage the wedding party roster — roles, contact info, delegated "mission brief" tasks, WhatsApp messaging.
- **Inputs** (in add/edit sheet): Name, Phone (for WhatsApp), Role (Select, `BridalPartyRole` enum), Mission Brief (multiline); implicit photo picker.
- **Interactive elements**: Header "Import from contacts" icon (**Device API**, `expo-contacts`, prefills name/photo/phone); tap member → edit sheet; long-press → confirm-delete; WhatsApp icon per member (deep-link `whatsapp://send` with prefilled message, or Alert if unavailable); in sheet: tap avatar to pick photo (**Device API**, `expo-image-picker`, square crop), "Import from Contacts" link, Save/Add Button; Fab → add sheet.
- **Data displayed**: Member cards (`Avatar`, name, colored role, 2-line mission-brief preview). **AppDataContext** (`useBridalParty`) — also read cross-screen by `AddTaskSheet` for quick task-assignment chips.
- **Navigation**: Leaf, reached from PlanningHub.
- **Shared components**: Header, Card, Avatar, EmptyState, Fab, BottomSheet, TextField, Select, Button.
- **Notes**: ⚠️ Two external integrations needing special care — `expo-contacts` picker (with an Android-specific re-fetch-by-id branch for reliable photo/name) and `whatsapp://` URL-scheme deep link (fails silently to Alert if app missing/no phone). Add/edit sheet is dual-purpose (create vs. edit via `editingId`), with manual pre-fill/reset logic duplicated across the two open paths.

### Seating Chart

#### Seating Chart — `src/screens/seating/SeatingScreen.tsx` (+ `HallBackground.tsx`, `TableNode.tsx`, `ZoomableCanvas.tsx`, `TableCapacitySheet.tsx`, `TableDetailSheet.tsx`)
- **Purpose**: Drag-and-drop floor-plan editor — arrange tables/sofas/stage on a zoomable hall canvas and assign guests.
- **Inputs**: "Plan Name" TextField (new/rename plan sheet); in TableDetailSheet — Label TextField, Seating Capacity (number-pad), Width/Height (number-pad), rotation ±15°/reset (button-driven, not a slider), guest-assignment checkboxes; in TableCapacitySheet — capacity stepper (+/-).
- **Interactive elements**: Horizontal Chip row of plans (tap to switch, long-press → Alert action sheet Rename/Delete); "New Plan"; element palette Chips (+Round/Square/Rectangle Table, +Sofa, +Stage); "Check Conflicts" Chip → `Alert`; **pan/rotate/pinch-resize gestures directly on each table node** (drag to move, two-finger twist to rotate, two-finger pinch to resize, tap-vs-drag disambiguated); **pinch-to-zoom** on the canvas + on-screen Zoom In/Out/Fit buttons; Share (header icon + full-width button) exports a captured PNG wrapped in a one-page PDF (`expo-print` + `expo-sharing`).
- **Data displayed**: Plans list (Chips); table/sofa/stage nodes with position/rotation/size/seated-count/conflict highlight; conflict list (guest name pairs). **AppDataContext** (`useSeating` for tables/plans, `useGuests` for seated-guest counts and do-not-seat-with conflicts).
- **Navigation**: Reached only from PlanningHub; leaf (back only).
- **Shared components**: Header, Chip, BottomSheet, TextField, Button.
- **Notes**: 🔴 **The most complex, custom-drawn screen in the app.** `ZoomableCanvas` is a hand-built pinch-to-zoom viewport (`react-native-gesture-handler` + Reanimated shared values, center-anchored scaling math, hard min/max scale rails, a plain ref exposed specifically for `react-native-view-shot` capture). `TableNode` composes three simultaneous gestures (pan + rotation + pinch) as worklets, committing to storage only on gesture-end, with a `moved` shared value to disambiguate tap vs. drag, and callbacks routed through refs to keep gesture objects referentially stable. `HallBackground` is a purely decorative hand-drawn grid. `SeatingScreen` itself juggles ~10 pieces of interlocking state (selected table, detail-mode, conflicts, exporting, plan-create/rename via ref, 3 shared values, bounds, two init refs for one-time viewport-fit). Any redesign must preserve gesture semantics, zoom/pan math, and plan-switch re-fit behavior — high regression risk.

### Lookbook

#### Lookbook — `src/screens/lookbook/LookbookScreen.tsx`
- **Purpose**: Grid of mood boards, entry point for the feature.
- **Inputs**: "Board Name" TextField (new-board sheet).
- **Interactive elements**: Tap board card → LookbookBoard; Fab → New Board sheet.
- **Data displayed**: 2-column board grid (icon, name, item count). **AppDataContext** (`useLookbook`).
- **Navigation**: → LookbookBoard. Reached from PlanningHub.
- **Shared components**: Header, Card, EmptyState, Fab, BottomSheet, TextField, Button.
- **Notes**: Low complexity — good reference pattern for board-style screens.

#### Lookbook Board — `src/screens/lookbook/LookbookBoardScreen.tsx`
- **Purpose**: View/vote on saved inspiration images; add new ones via three different paths.
- **Inputs**: "Link" TextField (URL), "Caption" TextField — in Add Inspiration sheet.
- **Interactive elements**: Fab → Add Inspiration sheet with 3 paths — (1) "Search for Images" → ImageSearch, (2) tap placeholder → device library picker (**Device API**), (3) paste link + Fetch (**External API**, `linkPreviewService`); per-item dual heart/like toggle (per-partner vote); tap image → custom full-screen `Modal` viewer.
- **Data displayed**: 2-column item grid (image/placeholder, caption, "TOP CHOICE" badge, per-partner colored like icons). **AppDataContext** (`useLookbook`, `useProfile` for partner initials).
- **Navigation**: → ImageSearch. Reached from Lookbook.
- **Shared components**: Header, Card, EmptyState, Fab, BottomSheet, TextField, Button.
- **Notes**: Three converging "add image" paths — consider consolidating visually in redesign. Custom-built full-screen image viewer and bespoke dual-heart voting UI (no shared component covers this pattern).

#### Image Search — `src/screens/lookbook/ImageSearchScreen.tsx`
- **Purpose**: Search Unsplash, multi-select photos to add to a board.
- **Inputs**: Free-text search (raw `TextInput`, **not** the shared TextField).
- **Interactive elements**: Search Button; tap thumbnail to multi-select (checkmark + border); sticky "Add N Photos" Button; "Go to Settings" link when no API key configured.
- **Data displayed**: 2-column result grid with attribution text. **External API** (Unsplash via `imageSearchService.ts`; key in `expo-secure-store` or env fallback). Re-checks key on every screen-focus event, not just mount.
- **Navigation**: Reached only from LookbookBoard's Add Inspiration sheet; terminal (Add → goBack).
- **Shared components**: Header, Button, EmptyState.
- **Notes**: The only screen pulling from a live external API rather than local storage — needs first-class loading/error/rate-limit/no-key states in redesign.

### Generate Invites (Invitations)

#### Invite Generator — `src/screens/guests/InviteGeneratorScreen.tsx`
- **Purpose**: Fully code-drawn invitation designer — fill details, pick from 5 templates, tap-to-edit text directly on the canvas, export as an image.
- **Inputs**: Form card (pre-generation) — Bride's Name / Groom's Name (prefilled from profile), Venue (prefilled from a booked Venue-category vendor), Date (prefilled, formatted), Time, Message (multiline, canned default). Post-generation, the **same fields become tap-to-edit** in per-field BottomSheets, plus a live inline `TextInput` for the message directly on the canvas. Each field (names, venue/date, time, message) has its own **font-size stepper** (−/value/+, independently clamped ranges).
- **Interactive elements**: "Generate Invites" Button (reveals canvas + template picker); tap any canvas text → BottomSheet editor for that field; horizontal template picker (5 mini-gradient swatches, tap to select); "Download Image" (captures canvas via `react-native-view-shot` → saves via device media library); "Send via WhatsApp" (captures → native share sheet via `expo-sharing`); both export actions show busy/spinner states and are mutually exclusive.
- **Data displayed**: The live invitation canvas itself — `LinearGradient` background + `TemplateDecoration` overlay + positioned text, not a static image. Reads `useGuests` (optional `guestId` → header shows guest name), `useProfile` (names/date defaults), `useVendors` (venue default). **AppDataContext**.
- **Navigation**: Reachable from **both** Planning stack and Guests stack (`{ guestId? }`). Entry points: GuestListScreen (generic), GuestDetailScreen ("Send Save-the-Date", per-guest). Terminal/leaf screen.
- **Shared components**: Screen, Header, Card, TextField, Button, BottomSheet. (Font-size stepper and template swatches are bespoke.)
- **Notes**: 🔴 **The most custom-drawn screen in the app**, alongside Seating Chart. 5 hardcoded templates (Classic Elegance, Modern Minimalist, Rustic, Vintage, Geometric), each with its own accent/text colors, 2-color gradient, per-template Google Fonts (`useFonts` from `@expo-google-fonts/great-vibes`, `/playfair-display`, `/cormorant` — screen blocks on a spinner until fonts load or error, per the fixed P1-002 bug), and a `decoration` variant (`TemplateDecoration` switches on the key to hand-draw corner glyphs, double borders, ribbon bars, or rule lines — all absolute-positioned `StyleSheet`, zero image assets). 11 local `useState` hooks. The "tap directly on the live design to edit" metaphor is the core UX decision a redesign needs to explicitly keep or replace — it's unusual relative to every other screen's standard form pattern.

### Day-Of Run Sheet

#### Day-Of Run Sheet — `src/screens/dayOf/DayOfScreen.tsx` + `AddTimelineEventSheet.tsx`
- **Purpose**: Wedding-day timeline builder plus an emergency-kit checklist.
- **Inputs**: "Add custom item" TextField (emergency kit); in Add Event sheet — Time (free-text, e.g. "14:30" — **not** the shared DateField), Title, Location, Responsible Person, Description (multiline).
- **Interactive elements**: Per-event reorder via chevron-up/down buttons (**not** drag-and-drop); per-event delete ("×"); emergency-kit rows tap-to-toggle-checked; "+ Add Item"; header share icon → native `Share.share()` plain-text run sheet; Fab → Add Event sheet.
- **Data displayed**: Timeline event cards (time, title, location, responsible person), `EmptyState` when none; emergency-kit checklist with `ProgressRing` completion. **AppDataContext** (`useTimeline`, `useEmergencyKit`).
- **Navigation**: Reached only from PlanningHub; leaf.
- **Shared components**: Header, Card, EmptyState, ProgressRing, Fab, TextField (+ Button/BottomSheet in the child sheet).
- **Notes**: Reordering is button-driven, not drag gesture — a natural upgrade candidate for redesign (the app already has drag gesture code in Seating to draw on). The Time field is unconstrained free text despite a shared `DateField` component existing — worth reconciling. Export is a plain-text share, not the PDF export Seating has.

### Post-Wedding

#### Post-Wedding — `src/screens/postWedding/PostWeddingScreen.tsx`
- **Purpose**: Hub linking to Thank-You Notes, Name Change, Vendor Reviews.
- **Data displayed**: Static menu only. **Shared components**: Screen, Header, Card, ListRow.
- **Navigation**: → ThankYou, NameChange, VendorReview. Reached from PlanningHub.

#### Thank-You Notes — `src/screens/postWedding/ThankYouScreen.tsx`
- **Purpose**: Swipeable card queue to mark gift-giving guests as thanked.
- **Inputs**: None — entirely swipe-driven.
- **Interactive elements**: `SwipeCard` — swipe right marks `thankYouSent: true` and advances; swipe left re-queues to the back ("Skip").
- **Data displayed**: One guest at a time (Avatar, name, gift + currency-formatted value). Queue built once from `useGuests()` (**AppDataContext**) filtered to gifted-but-not-thanked, held in local state; `ProgressRing` in header shows sent/total.
- **Navigation**: Leaf, reached from PostWedding.
- **Shared components**: Header, Card, Avatar, EmptyState, ProgressRing, SwipeCard.
- **Notes**: Queue is seeded once and not re-synced live — can drift if `guests` changes externally mid-session. Skip order resets on remount (not persisted).

#### Name Change Assistant — `src/screens/postWedding/NameChangeScreen.tsx`
- **Purpose**: Step-by-step legal name-change checklist wizard.
- **Inputs**: Country selector — 3 Chips (US/UK/Canada), single-select.
- **Interactive elements**: Tap step rows to toggle complete (strikethrough).
- **Data displayed**: `ProgressRing` with %; step list. **AppDataContext** (`useNameChange`).
- **Navigation**: Leaf, from PostWedding.
- **Notes**: ⚠️ The country Chip selection is **not wired to anything** — the steps list doesn't change based on country selected. Flag as either dead UI or an incomplete feature to clarify with product before redesign.

#### Vendor Reviews — `src/screens/postWedding/VendorReviewScreen.tsx`
- **Purpose**: Draft, save, and share star-rating reviews per booked vendor.
- **Inputs**: `StarRating` (0–5) + Review TextField (multiline) per vendor, held as local drafts until saved.
- **Interactive elements**: "Save" (persists draft), "Copy & Share" (clipboard + native `Share.share`).
- **Data displayed**: One card per booked vendor. **AppDataContext** (`useVendors`, filtered to booked).
- **Navigation**: Leaf, from PostWedding.
- **Notes**: "Save" has no validation (can save empty/0-star silently). `Button` component is imported but **not actually used** — Save/Share render as raw `Pressable`+`Text`, inconsistent with the rest of the app's primary-action pattern.

### Budget / Vendors

#### Budget Overview — `src/screens/budget/BudgetOverviewScreen.tsx`
- **Purpose**: Top-level budget dashboard — total budget, spend, category breakdown.
- **Inputs**: "Amount" (edit total budget, decimal-pad, in a sheet); "Name" + "Allocated Amount" (Add/Edit Category sheet).
- **Interactive elements**: "Edit total budget" link; "+ Add Category"; category rows (tap → Transactions filtered by category; long-press → native Alert action sheet Rename/Delete, blocks delete of the last category); three nav rows (Transactions, Reimbursements, Payment Scheduler); Fab → `AddTransactionSheet`.
- **Data displayed**: `DonutChart` spend-by-category (colored via the `categoryColors` token map), Total Budget/Spent stats, category list. **AppDataContext** (`useBudget`, `useProfile` for currency).
- **Navigation**: → Transactions (with/without categoryId), → Reimbursements, → PaymentScheduler. Tab root of Budget.
- **Shared components**: Screen, Card, DonutChart, ListRow, TextField, Button, BottomSheet, Fab.
- **Notes**: `DonutChart` is custom-drawn — the visual centerpiece of this screen, needs special redesign attention. Category edit/delete goes through native `Alert` rather than in-app UI (UX inconsistency to flag). Two nested BottomSheets share overlapping manually-reset state — moderately fragile.

#### Transactions — `src/screens/budget/TransactionsScreen.tsx`
- **Purpose**: List all transactions, optionally filtered to one category (deep-linked).
- **Interactive elements**: Tap row → native Alert with vendor/amount + destructive Delete; Fab → AddTransactionSheet (pre-filled category if filtered).
- **Data displayed**: `ListRow` list (vendor/category, amount, date, "Paid by X"; receipt icon vs. price-tag icon). **AppDataContext** (`useBudget`, filtered client-side by nav param).
- **Navigation**: Reached from Budget Overview; no further nav.
- **Shared components**: Header, ListRow, EmptyState, Fab.
- **Notes**: Delete via Alert rather than the `SwipeableRow` component that already exists in the shared kit (used elsewhere for Vendors) — inconsistency/redesign opportunity.

#### Reimbursements — `src/screens/budget/ReimbursementsScreen.tsx`
- **Purpose**: Track/settle reimbursable expenses, grouped by who's owed.
- **Interactive elements**: "Mark Paid" per pending row.
- **Data displayed**: "Owed Totals" card (per-payer, only if non-empty); pending list; `EmptyState` ("All settled up"). **AppDataContext** (`useBudget`).
- **Navigation**: Reached from Budget Overview; no further nav.
- **Shared components**: Header, Card, ListRow, EmptyState.

#### Payment Scheduler — `src/screens/budget/PaymentSchedulerScreen.tsx`
- **Purpose**: Upcoming vendor payments due; mark paid.
- **Interactive elements**: "Mark Paid" per row.
- **Data displayed**: `ListRow` list (vendor, amount, due date); `EmptyState`. **AppDataContext**, but notably via **`useVendors()`**, not `useBudget` — a cross-domain dependency despite living under the Budget tab.
- **Navigation**: Reached from Budget Overview; no further nav.
- **Shared components**: Header, Card, ListRow, EmptyState.

#### Add Transaction Sheet — `src/screens/budget/AddTransactionSheet.tsx`
- **Purpose**: Log a new transaction, optionally with a receipt photo.
- **Inputs**: Category (Select), Vendor (optional text), Amount (decimal-pad), Date (DateField, defaults today), Paid By (Select — hardcoded list `['Partner 1','Partner 2','Family A','Family B']`), "Is Reimbursable?" (Toggle), Receipt (image-picker tile, **Device API**).
- **Interactive elements**: Receipt tile opens library picker (with permission prompt); "Add Transaction" Button (validated).
- **Navigation**: Modal, from BudgetOverview and Transactions (with optional default category).
- **Shared components**: BottomSheet, TextField, Select, DateField, Toggle, Button.
- **Notes**: Richest input surface in Budget (6 distinct input types) — good redesign focus screen. `PAYERS` list is hardcoded rather than derived from the couple's actual profile names — data-modeling gap worth flagging.

### Guest List

#### Guest List — `src/screens/guests/GuestListScreen.tsx`
- **Purpose**: Browse, search, filter, multi-select, and manage the guest list.
- **Inputs**: Search TextField (free text); RSVP filter Chips (All/Accepted/Pending/Declined/Waiting).
- **Interactive elements**: Header icons — mail (→ InviteGenerator), person-add (→ ImportContactsSheet), checkmark-circle (enter multi-select mode); in select mode: back icon exits, trash bulk-deletes (confirm Alert); row tap → GuestDetail (or toggle selection); row long-press → confirm-delete single; Fab (hidden in select mode) → AddGuestSheet.
- **Data displayed**: `GuestRow` list (RSVP via `RsvpDot`); filter chip counts (`rsvpCounts`). **AppDataContext** (`useGuests`).
- **Navigation**: → GuestDetail, → InviteGenerator. Tab root of Guests.
- **Shared components**: Header, Chip, GuestRow, EmptyState, Fab.
- **Notes**: Multi-select mode (`Set<string>`) is meaningfully complex — header content, Fab visibility, and row behavior all branch on `selectMode`. Delete confirmations use native Alert (consistent app-wide convention, but a candidate for in-app confirmation UI).

#### Guest Detail — `src/screens/guests/GuestDetailScreen.tsx`
- **Purpose**: View/edit a guest's full profile — contact, RSVP, meal, plus-one, gift tracking, seating, conflicts.
- **Inputs**: Full Name, Email (email-address keyboard), Phone (phone-pad), Address; RSVP Status (Chip group, single-select); Meal Choice (Chip group: Beef/Chicken/Vegan/Gluten-Free/Kids Meal); Plus-One (Toggle, clears name field when off) + Plus-One Name (conditional); Gift Item + Gift Value (decimal-pad); Thank-You Note Sent (Toggle); "Do Not Seat With" (multi-select checklist of all other guests, in a BottomSheet).
- **Interactive elements**: Trash icon (confirm-delete); "Available Plus-Ones" card (claim another guest's unclaimed plus-one); "Seating" card (read-only, cross-references `useSeating`); "Do Not Seat With" card → BottomSheet; "Send Save-the-Date" → InviteGenerator. All fields auto-save on change.
- **Data displayed**: Guest fields; assigned table label (via `useSeating().tables`); conflict count. **AppDataContext** (`useGuests` + cross-domain `useSeating` read).
- **Navigation**: Reached from GuestList; → InviteGenerator (`{guestId}`).
- **Shared components**: Screen, Header, Card, TextField, Chip, Toggle, BottomSheet.
- **Notes**: 🔴 **Most state-dense guest screen** — many independent auto-saving fields, two Chip groups, two toggles, a cross-guest "claim plus-one" relationship, and an ID-array multi-select conflict list. No `Select`/`DateField` used despite categorical fields (RSVP/meal use Chips instead) — a consistency point for redesign.

#### Add Guest Sheet — `src/screens/guests/AddGuestSheet.tsx`
- **Purpose**: Quick-add modal — name, email, phone only (no RSVP/meal; edited later in detail).
- **Interactive elements**: "Add Guest" Button (disabled until name filled).
- **Shared components**: BottomSheet, TextField, Button.
- **Notes**: Simplest screen in the Guests area — good baseline pattern.

#### Import Contacts Sheet — `src/screens/guests/ImportContactsSheet.tsx`
- **Purpose**: Browse device contacts, multi-select which to import as guests.
- **Inputs**: Search TextField (filters device contacts); per-contact checkbox.
- **Interactive elements**: Permission request on open (denial closes sheet + directs to device settings via Alert); "Import N Guest(s)" Button.
- **Data displayed**: Device contact list (`ListRow` + `Avatar`). **Device API** (`expo-contacts`) — the only screen here reading an external device API rather than AppDataContext directly (result is handed to `useGuests().importGuests`).
- **Navigation**: Modal, from GuestListScreen.
- **Shared components**: BottomSheet, ListRow, Avatar, Button, EmptyState.
- **Notes**: Needs explicit loading/empty/permission-denied states in redesign, not just the happy path. Contacts missing a `name`/`id` are silently dropped from import candidates.

### Ask Vera (Vera AI)

#### Ask Vera — `src/screens/more/AskVeraScreen.tsx`
- **Purpose**: Chat interface with AI wedding assistant "Vera" (OpenRouter), offline canned-response fallback.
- **Inputs**: Free-text chat input (bottom bar).
- **Interactive elements**: Send button; horizontal quick-prompt Chips (auto-send canned questions); trash "Clear conversation" (confirm Alert); tappable offline banner → Settings; auto-scroll on new message/focus.
- **Data displayed**: Chat bubbles (`useChat()`, **AppDataContext**), "Vera is thinking…" loading bubble, offline-mode banner when no key stored. Replies from **OpenRouter** (`callAI()`) or a hardcoded offline fallback string.
- **Navigation**: → Settings. Dual entry point: dedicated "Vera AI" tab (primary) and via More tab / Settings' "Open Ask Vera" link — same screen instance reused across two navigators.
- **Shared components**: Header, Chip (chat bubbles/input bar are custom-built).
- **Notes**: Be aware this screen is genuinely shared across two navigators when redesigning — changes apply in both places automatically, which is good, but entry-point context (tab bar state) differs.

#### Disagreement Mediator — `src/screens/more/MediatorScreen.tsx`
- **Purpose**: AI-assisted compromise suggestion between two partners' non-negotiables + a constraint.
- **Inputs**: "{Partner1}'s Non-Negotiable" (multiline), "{Partner2}'s Non-Negotiable" (multiline), "Key Constraint" (single-line) — labels dynamically pull partner names from `useProfile()`.
- **Interactive elements**: "Mediate" Button (disabled while loading or if both fields empty).
- **Data displayed**: Result card — "VERA'S COMPROMISE" (**OpenRouter**) or "OFFLINE SUGGESTIONS" (**Static** fallback tips).
- **Navigation**: Leaf, from MoreMenu.
- **Shared components**: Header, Card, TextField, Button.
- **Notes**: Simple, no persistence of past mediations — low-complexity redesign target.

### More / Settings / Onboarding-adjacent

#### More Menu — `src/screens/more/MoreMenuScreen.tsx`
- **Purpose**: Entry-point hub for the More tab.
- **Data displayed**: Static menu (**Static** array), except the Vault row's label/icon which swaps to "Notes" when `vault.decoyMode` is on (**AppDataContext**, `useVault`).
- **Navigation**: → Settings, AskVera, Mediator, VideoGuestbook, GuestPhotos, ArPreview, Backup, VaultGate. Root of the More tab.
- **Shared components**: Screen, Card, ListRow.
- **Notes**: Decoy Mode relabeling is a security/privacy feature, not cosmetic — preserve carefully.

#### Settings — `src/screens/more/SettingsScreen.tsx`
- **Purpose**: Central settings — profile names/dates, currency, AI/Unsplash keys + model, theme, app-lock/biometric security.
- **Inputs**: Her Name / His Name (TextField), Engagement/Wedding Date (DateField, wedding-date change also shifts task due dates + reschedules notifications), Currency (Select), OpenRouter API Key (TextField, masked, shown only when unset), Model (TextField), Unsplash Access Key (TextField, masked, shown only when unset), Appearance (3 Chips: Light/Dark/System), App Lock (Toggle — enabling with no PIN set opens a PinPad BottomSheet), Biometric Unlock (Toggle, gated by hardware/enrollment check).
- **Interactive elements**: Save Key/Remove per API key; "Open Ask Vera" link; PIN-creation BottomSheet (PinPad + Save, disabled until 4 digits).
- **Data displayed**: Saved-key status indicators (**Device API**, `expo-secure-store`-backed, separate from AppDataContext). Everything else **AppDataContext** (`useProfile`) + theme mode.
- **Navigation**: → AskVera. Reached from MoreMenu and from AskVera's offline banner; also registered on the AI tab.
- **Shared components**: Screen, Header, Card, TextField, DateField, Toggle, Chip, Select, BottomSheet, PinPad, Button.
- **Notes**: Mixes **three storage backends** on one visually-uniform screen (AppDataContext, secure-store keys, local component state) — worth calling out explicitly since persistence differs even though the UI looks the same. PIN-creation flow here duplicates PinPad usage in VaultGateScreen.

### Vault

#### Vault Gate — `src/screens/vault/VaultGateScreen.tsx`
- **Purpose**: PIN gate for "The Vault" (or a decoy "Notes" view in Decoy Mode) — first-time setup (enter+confirm) and subsequent unlock.
- **Inputs**: 4-digit PIN via `PinPad`.
- **Interactive elements**: Digit buttons; automatic stage transitions (enter → confirm → set, or enter → unlock) driven by pin-length effect; shake/error state with 500ms auto-clear.
- **Data displayed**: Stage-dependent title text. `vault.pin`/`isSetUp`/`decoyMode` (**AppDataContext**, `useVault`) — the Vault PIN itself is plain app-data state, not `expo-secure-store` (a different trust model than App Lock's PIN, worth flagging to engineering).
- **Navigation**: `navigation.replace('VaultHome')` on success. Reached from MoreMenu's Vault/Notes row. Decoy mode short-circuits to a static "no notes yet" view instead of the real gate.
- **Shared components**: Screen, Header, PinPad.
- **Notes**: Genuinely fiddly state machine (stages, error timers, unmount cleanup) — preserve behavior carefully in redesign.

#### Vault Home — `src/screens/vault/VaultHomeScreen.tsx`
- **Purpose**: Private area — ring budget, ring-size photo + notes, secret proposal notes, Decoy Mode toggle.
- **Inputs**: Ring Budget — Slider (0–50,000, step 100, `@react-native-community/slider` — **not** a shared component) + linked "Exact Amount" TextField; ring-size photo picker (**Device API**); "Notes" (ring size, multiline); "Proposal Plan" (multiline); Decoy Mode (Toggle).
- **Data displayed**: Currency-formatted ring budget; ring-size photo preview or placeholder. **AppDataContext** (`useVault`, `useProfile`).
- **Navigation**: Reached only via VaultGate (`replace`); back only.
- **Shared components**: Screen, Header, Card, TextField, Toggle.
- **Notes**: Highest-sensitivity data in the app (secret proposal notes, ring budget) — the entire reason the PIN gate exists; redesign should not introduce any back-navigation leak.

### Video Guestbook & Guest Photos (guest-facing, Supabase-backed)

#### Video Guestbook — `src/screens/more/VideoGuestbookScreen.tsx`
- **Purpose**: In-app video guestbook — couple can record messages directly (incl. a kiosk-loop mode), shows a QR code for guests to record from their own phone, syncs submissions from Supabase.
- **Inputs**: "Guest Name" TextField (post-recording label).
- **Interactive elements**: "Start Kiosk Mode" (record → thank-you → record loop until Exit); "Record a Message Now" (opens sheet); record/stop button over a live `CameraView` (front camera, 15s max, **Device API**); "Save to Guestbook"; list rows (tap → playback BottomSheet via `expo-video`; long-press → delete, Alert confirm); "Download Video" (device library save); header "Exit Kiosk" while in kiosk mode.
- **Data displayed**: QR code (`react-native-qrcode-svg`, shown only if Supabase configured); message list (name + duration) merged from **AppDataContext** (`useVideoGuestbook`) + **Supabase** table `guestbook_submissions` via `syncFromCloud()` + a Realtime subscription.
- **Navigation**: Reached from MoreMenu; also via deep link `everafter://guestbook/record` (kiosk recovery). No further screen nav.
- **Shared components**: Header, Card, ListRow, TextField, Button, BottomSheet, EmptyState.
- **Notes**: 🔴 High complexity — kiosk loop state, live camera recording, dual local/cloud merge with Realtime cleanup, and a guest-set "mirrored" playback flag that must be respected on playback (set on the guest's own device, not inferred). Flag for careful redesign due to camera/recording UX.

#### Guest Photos — `src/screens/more/GuestPhotosScreen.tsx`
- **Purpose**: Gallery of guest-submitted photos (≤10/guest), synced live from Supabase; QR code for guest upload.
- **Inputs**: None (viewer/manager only — no in-app capture).
- **Interactive elements**: Grid thumbnail tap → fullscreen `Modal` viewer (Download/Delete/Close); long-press → delete confirm.
- **Data displayed**: QR code (shown if Supabase configured); 2-column grid with guest-name captions. **AppDataContext** (`useGuestPhotos`) synced from **Supabase** table `photo_submissions` + Realtime.
- **Navigation**: Reached from MoreMenu; no further nav.
- **Shared components**: Header, Card, EmptyState.
- **Notes**: Mirrors VideoGuestbookScreen's cloud-sync pattern — treat as a matched pair for redesign consistency.

### AR Venue Preview

#### AR Venue Preview — `src/screens/more/ArPreviewScreen.tsx`
- **Purpose**: Screen-space (not true AR) floor-plan mockup — drag venue-object icons over a live camera feed or captured photo, save the composite.
- **Inputs**: None text-based — object placement via drag gestures.
- **Interactive elements**: Fab → BottomSheet object-type picker (5 options: table, stage, dance floor, bar, DJ booth); draggable overlays (`PanResponder`-driven, custom "×" remove button per object); "Save Mockup" (takes a real photo via `takePictureAsync`, since `CameraView` can't be screenshotted live); post-capture "Retake"/"Save to Photos" (`react-native-view-shot` capture + `MediaLibrary.saveToLibraryAsync`); camera-permission gate screen if not yet granted.
- **Data displayed**: Live back-camera feed or captured photo (**Device API**), overlaid colored object icons (purely in-memory state, **not persisted** — resets on leaving the screen).
- **Navigation**: Reached from MoreMenu; no further nav.
- **Shared components**: Header, Chip, Fab, BottomSheet.
- **Notes**: Explicitly documented in-code as overlay-only, not true world-anchored AR (would need ARKit/ARCore + custom dev client). Custom `Animated`+`PanResponder` drag UI, plus a non-obvious two-step capture workaround. High complexity; placed objects are ephemeral unless exported.

### Backup & Sync

#### Backup — `src/screens/more/BackupScreen.tsx`
- **Purpose**: Manual full-data export/import/reset for the entire AppDataContext blob.
- **Interactive elements**: "Export & Share" (writes JSON via `expo-file-system`, native share sheet); "Choose File to Import" (`expo-document-picker`, JSON only, destructive-confirm Alert before overwrite); "Delete All Data & Restart Onboarding" (two-step confirmation Alert chain).
- **Data displayed**: No list/chart — descriptive Card text per action. **AppDataContext** (`useBackup`).
- **Navigation**: Reached from MoreMenu; no further nav (reset triggers app-level flow back to onboarding).
- **Shared components**: Screen, Header, Card, Button.
- **Notes**: Destructive-action screen — preserve the double-confirmation reset and overwrite-warning flows carefully; otherwise straightforward.

### Guestbook web pages (standalone, `guestbook-web/`)

These are **plain HTML/CSS/JS**, not React Native — opened by guests in their own mobile browser via a QR code shown on `VideoGuestbookScreen`/`GuestPhotosScreen`. No shared RN components apply.

#### Video Guestbook web page — `guestbook-web/index.html`
- **Purpose**: Record and submit a video message straight into the couple's guestbook, no app install.
- **Inputs**: "Your name" text input (max 60 chars).
- **Interactive elements**: "Continue" (advances to camera, requests camera+mic via `getUserMedia`); "⇋ Flip View" (mirrors preview + review video, persisted as a `mirrored` boolean with the submission); "Start/Stop Recording" (`MediaRecorder`, auto-stop at 60s, countdown + pulsing record dot); "Submit Message" (uploads to Supabase); "Retake"; "Record Another".
- **Data displayed**: Live camera preview, recorded-video review playback, countdown/recording indicator. Write-only — no read-back. **Supabase** storage bucket `guestbook-videos` + table `guestbook_submissions` (`guest_name`, `video_path`, `duration_seconds`, `mirrored`), via `@supabase/supabase-js` from esm.sh with a hardcoded project URL/anon key.
- **Navigation**: Standalone — triggered by QR scan (`GUEST_RECORD_URL`, `src/config/guestGuestbook.ts`); submissions appear back in VideoGuestbookScreen via sync.
- **Notes**: Simple 4-section state machine (name → record → review → done) via a `hidden` class toggle, not routing. Mirror-flip is a deliberate UX workaround for inconsistent front-camera mirroring — keep conceptually in sync with the RN `GuestbookVideoPlayer`'s handling of the same flag.

#### Guest Photos web page — `guestbook-web/photos.html`
- **Purpose**: Upload up to 10 photos (camera capture or file picker) into the shared gallery.
- **Inputs**: "Your name" text input (max 60 chars); hidden native `<input type="file" accept="image/*" capture="environment">` behind a "Take a Photo" button.
- **Interactive elements**: "Continue" (saves name to `localStorage`, advances); "Take a Photo" (disabled at 10); per-photo optimistic upload with spinner overlay.
- **Data displayed**: Progress label + bar ("N of 10 photos shared"); 3-column thumbnail grid of the guest's own uploads (from `localStorage`-persisted session, a soft per-browser cap — intentional tradeoff, not a bug). **Supabase** storage bucket `guest-photos` + table `photo_submissions` (`guest_name`, `photo_path`).
- **Navigation**: Standalone — QR-triggered (`GUEST_PHOTO_URL`, `src/config/guestPhotos.ts`); uploads appear back in GuestPhotosScreen via sync.
- **Notes**: Structurally the simpler sibling of `index.html` (no live video/mirroring). The `localStorage`-only session cap resets if a guest switches devices/browsers — document this as accepted behavior, not a bug to "fix" in redesign.

---

## 🚩 Screens needing special redesign care

Ranked roughly by complexity/regression risk:

1. **Seating Chart** (`src/screens/seating/*`) — hand-built pinch-zoom canvas, simultaneous pan/rotate/pinch gestures per table, tap-vs-drag disambiguation, PDF export capture pipeline, plan-switch re-fit logic. Highest regression risk in the app.
2. **Invite Generator** (`src/screens/guests/InviteGeneratorScreen.tsx`) — 5 hand-drawn templates (gradients + custom decoration glyphs, no image assets), per-template custom fonts, tap-to-edit-on-canvas UX, image-capture export. Second-highest complexity, and the screen most likely to need an explicit product decision (keep vs. replace the "edit directly on the design" metaphor).
3. **Video Guestbook** (`src/screens/more/VideoGuestbookScreen.tsx`) — live camera recording, kiosk-loop mode, dual local/Supabase-Realtime data merge, guest-set mirroring flag.
4. **AR Venue Preview** (`src/screens/more/ArPreviewScreen.tsx`) — live camera + `PanResponder` drag overlays + two-step photo-capture-then-composite export workaround.
5. **Zen Mode** (`src/screens/dashboard/ZenModeScreen.tsx`) — Reanimated breathing animation running alongside an independent `setInterval` countdown (two unsynced clocks).
6. **Vendor Detail** (`src/screens/vendors/VendorDetailScreen.tsx`) — document picking + native share + conditional embedded `WebView` PDF preview.
7. **Guest Detail** (`src/screens/guests/GuestDetailScreen.tsx`) — most state-dense form screen (10+ independently auto-saving fields, cross-guest plus-one claiming, multi-select conflict list).
8. **Vault Gate** (`src/screens/vault/VaultGateScreen.tsx`) / **App Lock** — PIN state machines with stage transitions and timed error-clearing; low visual complexity but easy to regress silently.
9. **Settings** (`src/screens/more/SettingsScreen.tsx`) — visually uniform but spans three different storage backends (AppDataContext, secure-store, local state).
10. **DonutChart / ProgressRing / LineChart** (`src/components/*`) — hand-rolled SVG/stroke-math chart primitives used across Budget, Day-Of, Thank-You, Name Change. Any visual redesign of "chart" styling needs to touch these shared primitives, not individual screens.

---

## Deep dive: Seating Chart architecture

Files: `SeatingScreen.tsx` (409 lines, orchestrator), `ZoomableCanvas.tsx` (114, viewport zoom/pan), `TableNode.tsx` (198, per-element gestures), `HallBackground.tsx` (76, decorative grid), `TableCapacitySheet.tsx` (83, quick editor), `TableDetailSheet.tsx` (136, full editor).

### Component tree

```
SeatingScreen
├─ Header (title + share icon)
├─ Plans row (horizontal Chip scroll, long-press → rename/delete Alert; "New Plan")
├─ Palette row (horizontal Chip scroll: +Round/+Square/+Rectangle/+Sofa/+Stage, Check Conflicts)
├─ ZoomableCanvas (owns pinch-to-zoom viewport)
│   ├─ HallBackground (decorative grid, non-interactive)
│   └─ TableNode × N (each owns its own pan+rotate+pinch gesture)
├─ Zoom controls (+ / − / fit-to-screen, floating bottom-right)
├─ "Share Plan" button (full-width, bottom)
├─ TableCapacitySheet (quick capacity stepper)
├─ TableDetailSheet (full editor: rename/capacity/guests/rotation/size/delete)
└─ New/Rename Plan BottomSheet
```

### State inventory (all lives in `SeatingScreen`, the sole orchestrator)

| State | Kind | Purpose |
|---|---|---|
| `selectedTableId` | `useState` | which table has a sheet open |
| `detailMode` | `useState<'capacity'\|'full'>` | which of the two sheets |
| `conflicts` | `useState` | last "Check Conflicts" result |
| `exporting` | `useState` | PDF export in flight |
| `newPlanOpen`, `newPlanName` | `useState` | plan create/rename sheet |
| `renamingPlanId` | **`useRef`** | distinguishes create vs. rename without a re-render; read directly during render (works only because `newPlanOpen`/`newPlanName` changes force a re-render anyway) |
| `scale`, `translateX`, `translateY` | Reanimated `useSharedValue` | canvas transform, shared between button-zoom, pinch-zoom (in `ZoomableCanvas`), and per-table pan speed compensation |
| `bounds` | `useState<{min,max}>` | current zoom clamp range, recomputed per hall size |
| `viewportRef` | `useRef` | last-measured viewport pixel size (imperative, not reactive — read by `zoomBy`/`handleFitPress`) |
| `initializedRef` | `useRef` | guards the one-time "fit to viewport" on mount / re-arms it on plan switch |
| `contentRef` | `useRef<View>` | plain, unanimated ref to the full-size hall content — this is what gets captured for PDF export |

### Zoom/pan math (the trickiest part to preserve)

Both the on-screen +/−/fit buttons (`zoomBy`/`fitToViewport` in `SeatingScreen`) and the pinch gesture (in `ZoomableCanvas`) implement **the same center-anchored scaling formula independently**, because the content's `transformOrigin` is `'0% 0%'` (top-left):

```
ratio = nextScale / currentScale
translateX' = anchorX - (anchorX - translateX) * ratio
translateY' = anchorY - (anchorY - translateY) * ratio
```

where `anchor` is the viewport's center in screen space. This keeps the hall growing/shrinking in place around the viewport center instead of drifting off-screen. `ZoomableCanvas` also enforces hard safety rails (`HARD_MIN_SCALE = 0.05`, `HARD_MAX_SCALE = 6`) independent of the computed `bounds.min/max` from `fitToViewport`, in case the fit math ever produces a degenerate (0 or `NaN`) value. **If a redesign changes the zoom UI, this formula must be kept in sync in both places** — a mismatch would make button-zoom and pinch-zoom feel inconsistent.

`fitToViewport` computes `fit = min(viewportW/hallWidth, viewportH/hallHeight) * 0.94` and derives `bounds = { min: fit*0.5, max: fit*4 }` — so the zoom range is always relative to what "fit" looks like for the current hall, not an absolute scale.

### Per-table gestures (`TableNode.tsx`)

Three gestures run **simultaneously** on every table (`Gesture.Simultaneous(pan, rotation, pinch)`):
- **Pan** (1 finger) — moves the table. Divides screen-space translation by `canvasScale` so a finger-drag feels 1:1 regardless of current zoom level. Uses a `moved` shared value (threshold >2px) to disambiguate a **tap** (fires `onPress` → opens the sheet) from a **drag** (commits a move) — this only resolves on `onEnd`.
- **Rotation** (2 fingers) — twist gesture, radians→degrees, commits on end.
- **Pinch** (2 fingers) — resizes width/height together (clamped 30–500px), commits on end.

All three commit to storage **only on gesture-end**, via `runOnJS`, never per-frame — an intentional perf choice (per-frame `AsyncStorage` writes would be very expensive). **A redesign must preserve "commit on end only"** if table manipulation gestures are touched.

Callback stability trick: the `Gesture.*()` builders are created once via `useMemo` with **empty dependency arrays**, and the actual current `onMove`/`onRotate`/`onResize`/`onPress` props are routed through refs (`onMoveRef`, etc., updated every render) rather than closed over directly — the code comment explains this avoids native gesture-handler churn/instability from rebuilding gesture objects every render. **If `TableNode` is redesigned, keep this ref-indirection pattern** rather than inlining callbacks into the gesture builders.

Three `useEffect`s keep the gesture-owned shared values in sync when a table is changed from *outside* the gesture (e.g. typing a new width in `TableDetailSheet`, or `updateTable` from elsewhere) — this is a bidirectional sync point worth being careful with if the data flow changes.

### Two-tier editing UX (deliberate)

Tapping a table/sofa opens `TableCapacitySheet` first — just a capacity +/− stepper, the single most common edit. "Edit Details" goes one tap deeper to `TableDetailSheet` (rename, capacity, per-guest seat checklist filtered to `rsvpStatus === 'Accepted'`, rotation ±15°/reset, width/height number fields, delete). The **stage** element skips the capacity sheet entirely (`openTable` routes `kind === 'stage'` straight to `detailMode: 'full'`) since it can't seat guests. A redesign could consolidate to one sheet, but should preserve the "fast common case" this two-tier split optimizes for.

### Export pipeline

`shareAsPdf` captures `contentRef` — the **plain, unanimated, full-size** View (not the `Animated.View` that carries the pan/zoom transform) — via `react-native-view-shot`'s `captureRef` (base64 PNG), embeds it in inline HTML, converts to a one-page PDF via `expo-print`, then shares via `expo-sharing`. This is why `ZoomableCanvas` exposes a separate plain `contentRef` distinct from its Reanimated-transformed wrapper: **capturing always grabs the whole hall at full size regardless of current zoom/pan.** Any redesign of the canvas wrapper structure must preserve an equivalent plain, `collapsable={false}` ref at the true full-size content root.

### Plan switching

`handleSwitchPlan` clears selection, resets `initializedRef`, and re-fits the viewport via `requestAnimationFrame` (since a different plan can have a different `hallWidth`/`hallHeight`) — this re-fit-on-switch behavior is easy to silently break if the initialization refs are refactored.

---

## Deep dive: Invite Generator architecture

File: `src/screens/guests/InviteGeneratorScreen.tsx` (547 lines, single file — no sub-components split out).

### Template system (fully data-driven — good redesign leverage point)

`TEMPLATES`: an array of 5 plain objects (`classic`, `modern`, `rustic`, `vintage`, `geometric`), each with `accent`/`text`/`subtext` colors, a 2-stop `gradient` tuple (rendered via `expo-linear-gradient`), a `nameFontFamily` + `bodyFontFamily` (mix of Google Font names and `'System'`), and a `decoration` key. **Adding, removing, or reskinning a template only requires editing this array plus (if a new decoration style is wanted) the `TemplateDecoration` switch — no interaction logic needs to change.** This is the one part of the screen that's already redesign-friendly.

`TemplateDecoration` is a pure function component that switches on `decoration` and renders absolutely-positioned, non-interactive (`pointerEvents="none"`) overlays with **zero image assets**:
- `classic` — 1px border frame (inset 14) + 4 corner "✦" glyphs
- `vintage` — double border frame (inset 10 and 16) + 4 smaller corner "◆" glyphs
- `rustic` — two `Ionicons` "leaf-outline" glyphs, top and bottom (bottom one rotated 180°)
- `geometric` — two colored diagonal "ribbon" bars (45° rotated Views), one full-opacity, one at 0.6 opacity
- `minimal` (default/fallback) — two thin horizontal rule lines, top and bottom

### Editable content — one-way prefill, not a synced field

`brideName`/`groomName`/`venue`/`dateText`/`time`/`message` are **plain local `useState` strings**, seeded once from `profile.partner1Name`/`partner2Name`, a matched Venue-category vendor, and `formatDateLong(profile.weddingDate)` — but **editing them here does not write back** to the profile/vendor/guest data. This is the single most important architectural fact for a redesign to know: **the Invite Generator has no "save" concept at all** — the only thing that persists anything is the exported image (Download/WhatsApp). Navigating away silently discards all edits, same as every other unsaved-changes gap flagged elsewhere in this app, but more pronounced here since there's no underlying record being edited.

### Two distinct editing interaction patterns on the same canvas

- **Names, Venue, Date, Time** — tapping the rendered text on the canvas opens a per-field `BottomSheet` (`editingField: 'names' | FieldKey | null` discriminates which). Each sheet contains the field's `TextField`(s) plus its own `FontSizeStepper` (−/value/+ , independently clamped via `MIN_FONT`/`MAX_FONT` maps, step 2px) and a "Done" button.
- **Message** — uniquely edited **live, inline**, via a raw `TextInput` sitting directly in the canvas layout (not gated behind a sheet); only its font-size adjustment opens a (text-only) sheet, via a small icon button next to it.

This inconsistency (4 fields sheet-edited, 1 field inline-edited) is a deliberate but non-obvious asymmetry — a redesign should decide whether to unify all 5 fields to one pattern or keep message as a deliberately different "type-directly-on-the-card" affordance.

### State inventory

11 `useState` hooks total: 6 content fields, `generated` (one-way form→canvas reveal, no "un-generate"), `templateId`, `namesFontSize`, `fieldFontSizes` (a `Record<FieldKey, number>`), `editingField`, `busy` (`'download' | 'share' | null'`, mutually excludes the two export actions while either runs). Plus `previewRef` (plain `useRef<View>`, `collapsable={false}`) — the capture root.

### Font loading gate

`const [fontsLoaded, fontError] = useFonts({...5 custom weights...}); const fontsReady = fontsLoaded || !!fontError;` — the screen renders **only a spinner, no Header, nothing** until `fontsReady`. This is the fixed version of `QA_REPORT.md`'s P1-002 bug (previously ignored `fontError` and could spin forever); **any redesign that adds a new custom font to a template must add it to this same `useFonts()` call**, and must not regress the `fontError` fallback.

### Export pipeline

`captureImage()` → `captureRef(previewRef, { format: 'png', quality: 1, result: 'tmpfile' })` — captures the **entire live component tree** (gradient + decoration + positioned text, exactly as currently rendered, including any in-progress unsaved edits) to a temp PNG file. `handleDownload` → `saveMediaToLibrary` (device photo library). `handleWhatsApp` → `expo-sharing`'s `shareAsync` after an `isAvailableAsync()` check. Both share the `busy` state so only one export can run at a time. **`previewRef` must stay a plain, `collapsable={false}` View wrapping exactly the visual card root** — anything added outside it (e.g. a shadow or border wrapper) will be excluded from or misalign the exported image.

### Redesign guidance specific to this screen

The core product decision for a redesign is whether to **keep the "tap directly on the live invitation to edit" metaphor** (current: `editingField` + per-field `BottomSheet`s layered over the rendered card) **or replace it with a conventional side-panel/persistent form editor**. Switching to the latter would let most of the `editingField`/per-field-sheet machinery be deleted in favor of a single always-visible form bound to the same state — a genuine simplification opportunity, not just a stylistic swap, since the template/decoration system underneath is already cleanly data-driven and wouldn't need to change either way.

---

## Cross-cutting UX/consistency notes surfaced during the audit

- **Delete confirmation is inconsistent**: native `Alert` confirmation is used in most places (Vendor Detail, Guest List, Budget categories, Task Detail), but **VendorsScreen's swipe-to-delete has no confirmation at all**, and **TransactionsScreen uses Alert instead of the `SwipeableRow` component** that already exists and is used elsewhere. Worth standardizing on one pattern.
- **`Header` component skipped in one place**: `PlanningHubScreen` renders its own plain `Text` title instead of the shared `Header` — the only screen in the audit that does this.
- **`Button` component imported-but-unused** in `VendorReviewScreen` — Save/Share use raw `Pressable`+`Text` instead.
- **Category/status fields inconsistently use Chips vs. Select**: Guest Detail's RSVP/Meal are Chip groups, while Budget/Task screens use `Select` dropdowns for comparable categorical data — Reimbursement/Transaction "Paid By" is a hardcoded Select list, not derived from the couple's actual names.
- **Free-text time field**: Day-Of's Add Event sheet uses a raw text field for time ("14:30") instead of the shared `DateField`/time picker pattern.
- **Dead/unwired UI**: Name Change Assistant's country selector (US/UK/Canada) doesn't affect the displayed steps — confirm with product whether this is a stub for future work or should be removed.
- **No "unsaved changes" guard anywhere** — every add/edit sheet silently discards input if dismissed mid-fill (per `QA_REPORT.md`'s appendix); several detail screens (Task Detail, Vendor Detail, Guest Detail) auto-save every keystroke directly to storage with no debounce.

---

## Appendix: full screen → file path reference

| Screen | File |
|---|---|
| Dashboard Home | `src/screens/dashboard/DashboardScreen.tsx` |
| Zen Mode | `src/screens/dashboard/ZenModeScreen.tsx` |
| Welcome (onboarding) | `src/screens/onboarding/WelcomeScreen.tsx` |
| Names (onboarding) | `src/screens/onboarding/NamesScreen.tsx` |
| Dates (onboarding) | `src/screens/onboarding/DatesScreen.tsx` |
| Origin Story (onboarding) | `src/screens/onboarding/OriginStoryScreen.tsx` |
| App Lock | `src/screens/AppLockScreen.tsx` |
| Planning Hub | `src/screens/PlanningHubScreen.tsx` |
| Checklist | `src/screens/checklist/ChecklistScreen.tsx` |
| Task Detail | `src/screens/checklist/TaskDetailScreen.tsx` |
| Add Task Sheet | `src/screens/checklist/AddTaskSheet.tsx` |
| Vendors | `src/screens/vendors/VendorsScreen.tsx` |
| Vendor Detail | `src/screens/vendors/VendorDetailScreen.tsx` |
| Add Vendor Sheet | `src/screens/vendors/AddVendorSheet.tsx` |
| Bridal Party | `src/screens/bridalParty/BridalPartyScreen.tsx` |
| Seating Chart | `src/screens/seating/SeatingScreen.tsx` |
| — Hall Background | `src/screens/seating/HallBackground.tsx` |
| — Table Node | `src/screens/seating/TableNode.tsx` |
| — Zoomable Canvas | `src/screens/seating/ZoomableCanvas.tsx` |
| — Table Capacity Sheet | `src/screens/seating/TableCapacitySheet.tsx` |
| — Table Detail Sheet | `src/screens/seating/TableDetailSheet.tsx` |
| Lookbook | `src/screens/lookbook/LookbookScreen.tsx` |
| Lookbook Board | `src/screens/lookbook/LookbookBoardScreen.tsx` |
| Image Search | `src/screens/lookbook/ImageSearchScreen.tsx` |
| Invite Generator | `src/screens/guests/InviteGeneratorScreen.tsx` |
| Day-Of Run Sheet | `src/screens/dayOf/DayOfScreen.tsx` |
| Add Timeline Event Sheet | `src/screens/dayOf/AddTimelineEventSheet.tsx` |
| Post-Wedding | `src/screens/postWedding/PostWeddingScreen.tsx` |
| Thank-You Notes | `src/screens/postWedding/ThankYouScreen.tsx` |
| Name Change Assistant | `src/screens/postWedding/NameChangeScreen.tsx` |
| Vendor Reviews | `src/screens/postWedding/VendorReviewScreen.tsx` |
| Budget Overview | `src/screens/budget/BudgetOverviewScreen.tsx` |
| Transactions | `src/screens/budget/TransactionsScreen.tsx` |
| Reimbursements | `src/screens/budget/ReimbursementsScreen.tsx` |
| Payment Scheduler | `src/screens/budget/PaymentSchedulerScreen.tsx` |
| Add Transaction Sheet | `src/screens/budget/AddTransactionSheet.tsx` |
| Guest List | `src/screens/guests/GuestListScreen.tsx` |
| Guest Detail | `src/screens/guests/GuestDetailScreen.tsx` |
| Add Guest Sheet | `src/screens/guests/AddGuestSheet.tsx` |
| Import Contacts Sheet | `src/screens/guests/ImportContactsSheet.tsx` |
| Ask Vera | `src/screens/more/AskVeraScreen.tsx` |
| Disagreement Mediator | `src/screens/more/MediatorScreen.tsx` |
| More Menu | `src/screens/more/MoreMenuScreen.tsx` |
| Settings | `src/screens/more/SettingsScreen.tsx` |
| Vault Gate | `src/screens/vault/VaultGateScreen.tsx` |
| Vault Home | `src/screens/vault/VaultHomeScreen.tsx` |
| Video Guestbook (app) | `src/screens/more/VideoGuestbookScreen.tsx` |
| Guest Photos (app) | `src/screens/more/GuestPhotosScreen.tsx` |
| AR Venue Preview | `src/screens/more/ArPreviewScreen.tsx` |
| Backup & Sync | `src/screens/more/BackupScreen.tsx` |
| Video Guestbook (guest web) | `guestbook-web/index.html` |
| Guest Photos (guest web) | `guestbook-web/photos.html` |

Shared components: `src/components/*` (25 files — see table above).
Design tokens: `src/theme/tokens.ts`, `src/theme/ThemeProvider.tsx`.
