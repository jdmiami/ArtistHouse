# Artist House: App Store & Google Play launch guide

The apps are a native shell (Capacitor 9) around the live site
`https://artist-house-work-exchange.vercel.app`. **Every web deploy reaches
phones instantly.** Only native changes (icon, splash, plugins) need a new store build.

| | iPhone (App Store) | Android (Google Play) |
|---|---|---|
| App name | Artist House | Artist House |
| Bundle / package id | `com.makeartisthousegreatagain.app` | `com.makeartisthousegreatagain.app` |
| Version | 1.0 (build 1) | 1.0 (versionCode 1) |
| Targets | iOS 16+, iPhone only, built with Xcode 26 / iOS 26 SDK | min Android 8.0 (API 26), target API 37 |
| Build | GitHub Actions macOS runner → TestFlight | Already built: `app-release.aab` (signed) |

> The id can't change after the first upload. To use your own domain instead
> (e.g. `com.yourname.artisthouse`), change `appId` in `mobile/capacitor.config.ts`,
> `namespace`/`applicationId` in `mobile/android/app/build.gradle` and
> `PRODUCT_BUNDLE_IDENTIFIER` in the Xcode project **before** step 1. Then rebuild.

---

## Costs

| Item | Price | Notes |
|---|---|---|
| Apple Developer Program | **$99 / year** | https://developer.apple.com/programs/enroll/ |
| Google Play Console | **$25 one-time** | https://play.google.com/console/signup |
| GitHub Actions (iOS builds on macOS) | $0 to start | Private repos: the free plan's minutes are billed at 10× on macOS, so roughly 200 macOS minutes a month. One build takes about 15 min. https://docs.github.com/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions |
| Vercel Hosting, Supabase | $0 (current free tiers) | Upgrade only if usage grows |
| AI Oracle (AI Gateway) | Free credit, then pay-as-you-go | Needs a card on Vercel: https://vercel.com/jdmiamis-projects/~/ai-gateway?modal=add-credit-card. Without it the Oracle still runs its built-in offline commands. |
| **Total to launch on both stores** | **$124** | |

---

## Before either store: 3 must-dos

1. **Support email.** In Vercel → Project → Settings → Environment Variables, add
   `NEXT_PUBLIC_SUPPORT_EMAIL` = the address people should write to. Then redeploy
   (`vercel deploy --prod`). Without it, /privacy and /support only say "ask your house admin".
   Both stores want a real contact.
2. **GitHub repo** (for the iOS cloud build): create it at
   https://github.com/new?name=artist-house-work-exchange&visibility=private
   and tell me. I'll push the code.
3. **Reviewer access.** Reviewers need to sign in. Create a resident named
   **App Review** with PIN **2468** (or give reviewers the invite code so they can join). Delete that
   resident (Menu → Delete my account) after approval.

---

## Android: Google Play

### 1. Account
- Sign up at https://play.google.com/console/signup ($25). Choose **Personal** or **Organization**.
- **Personal accounts created after Nov 13, 2023** must run a **closed test with at least 12 testers,
  opted in for 14 days in a row**, before they can apply for production.
  https://support.google.com/googleplay/android-developer/answer/14151465
  Your housemates are the 12 testers.
- **Organization** accounts skip that rule but need a **D-U-N-S number** (free, takes days to weeks):
  https://support.google.com/googleplay/android-developer/answer/13628312

### 2. Create the app
Play Console → **Create app** → name "Artist House", App, Free. Accept the declarations.

### 3. Upload the bundle
Testing → **Closed testing** → Create track → **Create new release** →
- Accept **Play App Signing** (Google keeps the real signing key, and yours is only the *upload key*.
  If you ever lose it, Google can reset it: https://support.google.com/googleplay/android-developer/answer/9842756)
- Upload `artist-house-1.0.aab`.
- Add testers (an email list of housemates). Share the opt-in link, then start the 14 days.

### 4. App content (Policy → App content)
| Form | Answer |
|---|---|
| Privacy policy | `https://artist-house-work-exchange.vercel.app/privacy` |
| App access | "Restricted": give the **App Review / 2468** login, or the invite code + instructions |
| Ads | No ads |
| Content rating | Questionnaire → Utility/Productivity. Users interact: **Yes** (comments, kudos inside a private group). No violence, etc. → expect **Everyone / PEGI 3** |
| Target audience | **18+** |
| News app | No |
| Data safety | See the table below |
| Government / financial / health | No |
| Account deletion URL | `https://artist-house-work-exchange.vercel.app/support` (explains Menu → Delete my account) |

**Data safety answers**
- Data collected: **Yes**. Shared with third parties: **No** (hosting and AI processors count as "service providers", not sharing).
- Encrypted in transit: **Yes**. Users can request deletion: **Yes** (in-app).
- Types collected:
  - **Personal info → Name** (app functionality, account management)
  - **Personal info → User IDs** (handle) (account management)
  - **App activity → Other user-generated content** (quests, comments, kudos, hours) (app functionality)
  - **App activity → App interactions** (activity feed) (app functionality)
  - **Photos and videos → Photos** (optional before/after proof on quests and chat photos; collected, not shared, optional) (app functionality)
  - **Messages → Other in-app messages** (house chat and quest chat; collected, not shared, required for chat) (app functionality)
  - **Device or other IDs** (push token, only if the person turns notifications on; optional) (app functionality)
- Not collected: location, contacts, email, phone, financial, health, crash logs, analytics.
- **Audio: No.** Hold-to-talk uses the phone's own speech recognition; only the resulting text reaches the server (same as a typed command). No audio is sent or stored.
- Camera: used for quest photos (declared above) and for scanning room QR tags (decoded on the phone, nothing sent).
- Fingerprint / face unlock: nothing biometric is collected. The phone checks the fingerprint itself and only releases a random key; answer **No** for biometric data.

### 5. Store listing (Grow → Store presence → Main store listing)
Copy from `listing.md`. Assets:
- App icon: `play-icon-512.png`
- Feature graphic: `play-feature-graphic-1024x500.png`
- Phone screenshots: `screenshots/android-phone-*.png` (1080×1920, upload 4 to 8)

### 6. Production
After 14 days with 12+ opted-in testers: Dashboard → **Apply for production** → answer the
questions about your test. Then Production → Create release (reuse the same AAB or a newer one).
Review usually takes 1 to 7 days.

### Later updates (only for native changes)
Raise `versionCode` in `mobile/android/app/build.gradle`, then
`cd mobile && npx cap sync android && cd android && ./gradlew bundleRelease`,
or run the **Android → AAB** GitHub Action (secrets: `AH_KEYSTORE_BASE64`, `AH_KEYSTORE_PASSWORD`, `AH_KEY_PASSWORD`).

---

## iPhone: App Store

No Mac needed. The **iOS → TestFlight** GitHub Action builds and uploads on Apple-silicon macOS
runners with Xcode 26. Since April 28, 2026, uploads must be built with Xcode 26 / the iOS 26 SDK:
https://developer.apple.com/news/upcoming-requirements/

### 1. Account
Enroll at https://developer.apple.com/programs/enroll/ ($99/yr). An individual enrollment takes
about 1 to 2 days. An organization needs a D-U-N-S number.

### 2. Register the app
- https://developer.apple.com/account/resources/identifiers → **+** → App IDs → App →
  Bundle ID **explicit** `com.makeartisthousegreatagain.app`, capabilities ticked:
  **Push Notifications**, **Associated Domains** (room-tag links open the app) and **App Groups** with group
  `group.com.makeartisthousegreatagain.app` (shares numbers with the home screen widget).
  Then a second App ID for the widget: `com.makeartisthousegreatagain.app.HouseWidget`, capability **App Groups**
  with the same group. (The cloud build's automatic signing usually creates these itself; doing it by hand first
  avoids a failed first run.)
- In Vercel add `APPLE_TEAM_ID` = your Team ID and redeploy, so `/.well-known/apple-app-site-association` goes live
  (room-tag QR links then open straight in the app instead of Safari).
- https://appstoreconnect.apple.com → Apps → **+ New App** → iOS, name "Artist House" (if taken, try
  "Artist House: Work Exchange"), language English, that bundle ID, SKU `artisthouse001`.

### 3. API key for the cloud build
App Store Connect → Users and Access → **Integrations → App Store Connect API** → Team Keys → **+**,
role **App Manager**. Download the `.p8` (only once!). Note the **Key ID** and **Issuer ID**.

### 4. GitHub secrets (repo → Settings → Secrets and variables → Actions)
| Secret | Value |
|---|---|
| `APPLE_TEAM_ID` | Team ID from https://developer.apple.com/account → Membership details |
| `ASC_KEY_ID` | Key ID |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8_BASE64` | Output of `base64 -i AuthKey_XXXX.p8` (Mac) or `base64 -w0 AuthKey_XXXX.p8` (Linux) |

### 5. Build
GitHub → Actions → **iOS → TestFlight** → Run workflow. About 15 min later the build appears in
App Store Connect → TestFlight (plus about 10 to 30 min of processing). Add yourself and housemates as
testers and try it on real iPhones.

### 6. App Store listing
| Field | Value |
|---|---|
| Privacy Policy URL | `https://artist-house-work-exchange.vercel.app/privacy` |
| Support URL | `https://artist-house-work-exchange.vercel.app/support` |
| Category | Productivity (secondary: Lifestyle) |
| Age rating | Questionnaire: all "None". Messaging/user-generated content: yes, private group → **4+** or 9+ |
| Price | Free |
| Screenshots | `screenshots/ios-6.9-*.png` (1320×2868, the required 6.9" size, up to 10) |
| App Review → Sign-in | Name **App Review**, PIN **2468** (must-do #3 above). Notes: see below |
| Export compliance | Already answered in the app (`ITSAppUsesNonExemptEncryption = NO`: standard HTTPS only) |

**App Privacy (nutrition label):** Data Linked to You →
**Name**, **User ID**, **Photos** (optional quest proof and chat photos), **Other User Content** (incl. chat messages), **Product Interaction**, and
**Identifiers → Device ID** (the push token, only if notifications are on). All "App Functionality" only.
**No tracking.** Nothing else collected. Face ID data never leaves the phone, so it is not declared.
Audio is not collected: speech is turned into text on the phone by Apple's speech recognition; only the text is sent.

**Notes for the reviewer (paste):**
> Artist House is a private, invite-only app for residents of a shared artist house to split
> maintenance chores ("quests"), log work-exchange hours, and plan house projects. Sign in by
> tapping "App Review" and entering PIN 2468. Native features: haptic feedback on swipes and
> completions (Taptic Engine), offline mode (cached pages + hours logged offline sync later),
> pull-to-refresh, swipe gestures on quest cards, Face ID unlock (offered after first sign-in),
> push notifications (character page → Notifications), Home Screen quick actions (long-press the
> icon), a Home Screen widget (hours this week, next quest), snap-a-quest with the camera,
> hold-to-talk to the Oracle (speech recognition), room QR tags (Menu → Scan a room tag), a work
> timer shown as a Live Activity on the Lock Screen / Dynamic Island (Hours → Start a timer), house
> chat with photos and @mentions, and a light/dark theme that follows the system. Account deletion: Menu → Delete my account.
> Content is only visible to members of the same house. Admins can deactivate members.

### 7. Submit
Version page → select the TestFlight build → **Add for Review** → Submit. Reviews usually take 1 to 3 days.

### Known review risks (and what's already done)
| Guideline | Risk | Already handled |
|---|---|---|
| **4.2 Minimum functionality** ("just a website") | Medium: the most common rejection for web-shell apps. https://developer.apple.com/app-store/review/guidelines/#minimum-functionality | Native haptics, offline mode with offline hour logging, swipe and pull gestures, splash, app-only UI (no "add to home screen" tip). Now also: push notifications, Face ID / fingerprint unlock, Home Screen quick actions, system light/dark theme and text size. |
| **5.1.1(v) Account deletion** | Required | Done: in-app, with PIN, permanent. https://developer.apple.com/support/offering-account-deletion-in-your-app |
| **1.2 User-generated content** | Low (private invite-only group) | Admins can deactivate members, contact info is in /support. If asked, add "report" and "block" buttons. |
| **2.1 App completeness** | Reviewer can't sign in | Provide the App Review login (must-do #3 above) |

---

## Push notifications in the store apps (optional, do once)
Notifications already work in the browser and the installed web app. The store apps need one key
each. Until a key is set, the app's Notifications card says it needs a one-time setup; nothing breaks.

**Android (Firebase Cloud Messaging)**
1. https://console.firebase.google.com → Add project → add an **Android app** with package
   `com.makeartisthousegreatagain.app`. Download `google-services.json` and send it to me (it goes in
   `mobile/android/app/`; it holds no secrets but I'll keep it out of the repo anyway).
2. Project settings → **Service accounts** → Generate new private key (a JSON file; private).
3. In Vercel → Settings → Environment Variables (Production) add, from that JSON:
   `FCM_PROJECT_ID` = `project_id`, `FCM_CLIENT_EMAIL` = `client_email`, `FCM_PRIVATE_KEY` = `private_key`
   (paste it whole, with the BEGIN/END lines). Redeploy.

**iPhone (Apple Push Notification service)**
1. https://developer.apple.com/account/resources/authkeys → **+** → tick **Apple Push Notifications
   service (APNs)** → download the `.p8` (only once). Note the **Key ID**.
2. In Vercel add: `APNS_KEY_ID`, `APNS_TEAM_ID` (your Team ID), `APNS_PRIVATE_KEY` (the whole .p8 text).
   For TestFlight and App Store builds that's all. Redeploy.

Each person turns alerts on themselves (character page → Notifications) and picks which ones:
quest given to me, perks to vote on, hours approved, kudos. There are no streak or "come back" pings.

## Room tags, widgets, voice
- **Room tags:** Menu → Room tags (QR / NFC) → Print. Stick one in each room. Scanning opens that room's page
  (open quests, snap a quest there, log hours). On Android with an NFC phone, Chrome can also write the link to an NFC sticker.
- **Android App Links** (tags open the app, not Chrome): `/.well-known/assetlinks.json` already lists the upload key.
  After Play App Signing is on, copy Play Console → Setup → App signing → **SHA-256 of the app signing key** into Vercel
  as `ANDROID_CERT_SHA256` (comma-separate several) and redeploy.
- **Widgets:** long-press the Home Screen → Widgets → Artist House. It shows hours this week, next quest and the Entropy
  Beast, refreshes itself about every 30 minutes, and right away whenever the app is used. Signing out clears it.
- **Voice:** hold the Oracle button (bottom bar) and speak. Uses the phone's own speech recognition; free, no setup.

## Timer, chat, invites
- **Work timer:** Hours → Start a timer (or on any quest, or say "start timer" to the Oracle). It runs on the server,
  so it's the same on every device. iPhone shows it as a Live Activity (Lock Screen + Dynamic Island); Android shows an
  ongoing notification with a live clock. Stop → adjust the minutes → it becomes a normal hours entry.
- **Chat:** the Chat tab is the house chat; every quest has its own chat. @name pings that person (notification topic
  "Someone @mentions me or writes on my quest"). Admins can delete any message.
- **Invite by QR:** Residents → Invite (admins, owner, leader). The new person scans it with their camera and joins without
  the house code. Links expire after 24 h or 7 days; "Cancel all invite links" stops every one handed out.

## Face ID / fingerprint
Nothing to set up. After someone's first PIN sign-in in the store app, it offers "Unlock with Face ID"
(or fingerprint). Resetting a person's PIN (admin) also removes their saved phones.

---

## Files
| File | What |
|---|---|
| `mobile/android/app/build/outputs/bundle/release/app-release.aab` | Signed Play bundle (upload this) |
| `mobile/android/app/build/outputs/apk/release/app-release.apk` | Signed APK to sideload on an Android phone for a quick try |
| `mobile/signing/artist-house-upload.jks` + `keystore.properties.txt` | **Upload key + passwords. Keep them safe and private (password manager). Never commit them.** |
| `store/listing.md` | Store text |
| `store/screenshots/`, `store/*.png` | Store graphics |
| `.github/workflows/ios-testflight.yml` | iPhone cloud build → TestFlight |
| `.github/workflows/android-release.yml` | Android cloud build → AAB |
