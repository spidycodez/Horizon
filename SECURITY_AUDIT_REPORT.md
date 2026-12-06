# END OF HORIZON — Pre-Launch Security Audit & Hardening Report

**Audit Date:** 2026-12-06  
**Scope:** Full project repository (`index.html`, `home.html`, `racinggame.html`, `src/appState.js`, `src/screens/*.js`, `database.rules.json`, `vercel.json`, `.gitignore`, `firebase-config.example.js`, and live Firebase RTDB endpoint read-only check).

---

## 1. Executive Summary

End of Horizon has been consolidated into a Single-Page Application (`index.html` + `src/`) and hardened for deployment, **with critical database access-control gaps identified on the live Firebase Realtime Database**.

While client-side XSS, input validation, `.gitignore` coverage, and Vercel HTTP security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) have been hardened in this repository, **live production testing confirmed that the Firebase Realtime Database currently allows public unauthenticated reads at the root (`/.json`) and `/users.json`**, and lacks Firebase Authentication (`auth != null`).

---

## 2. Security Inventory

| Component / Service | Data Accessed | Credentials Involved | Data Classification | Status | Required Action |
|---|---|---|---|---|---|
| Static Frontend (`index.html`, `src/*`) | UI, Three.js 3D models, audio | None (uses public Firebase web config) | Public | Hardened | Deploy updated `vercel.json` & `index.html` |
| `firebase-config.js` | Firebase Web SDK config | Public Web API key & RTDB URL | Intentionally Public (needs referrer restriction) | Gitignored locally | Restrict API key in Google Cloud Console |
| Firebase Realtime Database | `/leaderboard`, `/users` (`passwordHash`, `highestScore`, `gamesPlayed`) | None (unauthenticated client SDK) | `/leaderboard`: Public<br>`/users`: **Private/Sensitive** | **VULNERABLE in prod** | Deploy `database.rules.json` & migrate to Firebase Auth |
| Vercel Hosting (`vercel.json`) | Static files, `.glb`, `.mp3`, `.png` | None | Public | Hardened | Deploy updated `vercel.json` |
| External CDNs | Three.js r128, Firebase 10.8.0, Google Fonts | None | Public | Medium (no SRI) | Add SRI hashes or bundle locally post-launch |

---

## 3. Security Findings

### [EOH-001] CRITICAL — Live Firebase RTDB Allows Public Unauthenticated Read of Root & `/users`
- **Affected Service:** Firebase Realtime Database (Production)
- **Evidence:** Non-destructive `GET` requests to `/.json?shallow=true` and `/users.json?shallow=true` both returned HTTP `200 OK` without authentication.
- **Potential Impact:** Any unauthenticated user on the internet can enumerate all registered pilot usernames and read `passwordHash` values (enabling offline dictionary/cracking attacks) and profile data.
- **Fix / Action:** `database.rules.json` has been updated locally, **but must be deployed in Firebase Console**, and user authentication must be migrated to **Firebase Authentication** (`auth != null`) so `/users/$uid` is readable/writable only by `auth.uid === $uid`.
- **Verification Status:** Confirmed vulnerable in production (`200 OK`).

### [EOH-002] HIGH — Unauthenticated Writes & Score Manipulation on `/leaderboard` and `/users`
- **Affected File / Service:** `database.rules.json` & Firebase RTDB
- **Evidence:** Current rules allow any unauthenticated client to write to `/leaderboard/$pilotId` (up to `1,000,000` points) and overwrite `/users/$pilotId` (`".write": "!data.exists() || (data.exists() && newData.exists())"`). Client-side `SecurityGuard` in `GameplayScreen.js` can be bypassed via DevTools or direct REST `PUT` calls.
- **Potential Impact:** Attackers can forge top leaderboard scores, overwrite other players' `highestScore`/`gamesPlayed`, or hijack accounts by overwriting `passwordHash`.
- **Fix Applied:** Hardened `database.rules.json` validation to disallow plain-text `password` fields and enforce alphanumeric regex on leaderboard `name`.
- **Recommended Action:** Migrate pilot login to Firebase Authentication + validate scores server-side (Cloud Functions or Vercel Serverless Function) if competitive anti-cheat integrity is required.

### [EOH-003] HIGH — Stored XSS via Unescaped Leaderboard Pilot Names (`innerHTML`)
- **Affected File:** `src/screens/HomeScreen.js`
- **Evidence:** Previously `row.innerHTML` interpolated `${entry.name}` directly from Firebase/localStorage without HTML escaping.
- **Potential Impact:** An attacker injecting `<img src=x onerror=...>` into `/leaderboard` could execute arbitrary JavaScript in every player's browser.
- **Fix Applied:** Escaped `&`, `<`, `>`, `"`, `'` in `HomeScreen.js` before rendering and enforced `/^[A-Z0-9_-]{2,15}$/` on username registration/login. Also enforced `matches(/^[A-Za-z0-9_ -]{1,20}$/)` in `database.rules.json`.
- **Verification Status:** Fixed in `src/screens/HomeScreen.js` and `database.rules.json`.

### [EOH-004] MEDIUM — Weak Client-Side Password Hashing with Static Salt
- **Affected File:** `src/screens/HomeScreen.js`
- **Evidence:** `hashPassword()` uses `SHA-256(password + "_EOH_SALT_99")` client-side.
- **Potential Impact:** Combined with public `/users` reads, a static global salt allows precomputed/fast offline cracking of weak passwords.
- **Recommended Action:** Replace custom RTDB password storage with **Firebase Authentication** (Email/Password or Anonymous + Username mapping).

### [EOH-005] MEDIUM — Missing Security Headers & CSP on Deployment
- **Affected File:** `vercel.json`
- **Evidence:** `vercel.json` previously only set `cleanUrls` and asset caching/CORS headers.
- **Fix Applied:** Added `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, and a tailored `Content-Security-Policy` (`frame-ancestors 'self'`, `object-src 'none'`, `base-uri 'self'`) allowing Three.js, Firebase, Google Fonts, audio, gyro, and fullscreen.

### [EOH-006] LOW / INFORMATIONAL — Hardcoded Obfuscated Firebase Web Config in Client JS & Git History
- **Affected Files:** `src/appState.js`, `src/screens/GameplayScreen.js`, `home.html`, `racinggame.html` (and commits `2e8e2f6`, `7dc9a8f`).
- **Evidence:** Runtime fallback uses char-code arrays (`_k`, `_u`, `_p`) for the Firebase Web API key, RTDB URL, and project ID.
- **Clarification:** Firebase Web API keys and project IDs are intentionally public browser identifiers (not private Admin SDK secrets). No Firebase Admin SDK credentials, private keys, or service-account JSON files exist in the repo or git history.
- **Required Action:** Restrict the Firebase Web API key in **Google Cloud Console** using HTTP Referrer restrictions (allow only your production domain + `localhost`).

### [EOH-007] LOW — External CDN Scripts Without Subresource Integrity (`integrity`)
- **Affected Files:** `index.html`, `racinggame.html`
- **Evidence:** `three.min.js` (cdnjs), postprocessing shaders (`unpkg.com`), and Firebase SDK (`gstatic.com`) load without `integrity="..."` SRI attributes.
- **Recommended Action:** Pin exact versions with SRI hashes or serve Three.js postprocessing scripts locally alongside `three.min.js` and `GLTFLoader.js`.

---

## 4. Secret Exposure Report

- **Exposed Private Secrets / Admin Keys:** None found in current files or Git history (`serviceAccountKey*.json`, private keys, OAuth secrets, JWT secrets = 0).
- **Public Web Config Found:** Firebase Web API key & RTDB URL in gitignored `firebase-config.js` and char-code fallback in client JS (`src/appState.js`, `src/screens/GameplayScreen.js`, `home.html`, `racinggame.html`, commits `2e8e2f6`, `7dc9a8f`).
- **Credential Rotation:** Not required for the public Firebase Web API key *provided* HTTP Referrer restrictions and strict RTDB security rules are applied.

---

## 5. `.gitignore` & Git Tracking Verification

Updated `.gitignore` to exclude `.env*`, `firebase-config.js`, `serviceAccountKey*.json`, `*.pem/*.key/*.cert`, database dumps/files (`*.sql`, `*.dump`, `*.sqlite`, `*.db`, `*.mdb`, `*.rdb`), `.firebase/`, `.vercel/`, `*.map`, `coverage/`, and `node_modules/`.  
Verified with `git check-ignore -v` and `git ls-files` — `firebase-config.js` is not tracked.

---

## 6. Testing Results

| Test | Status | Notes |
|---|---|---|
| JS syntax & JSON config validation (`src/*.js`, `database.rules.json`, `vercel.json`) | **PASS** | All 5 SPA scripts + both JSON configs valid |
| `.gitignore` pattern verification (`git check-ignore -v`) | **PASS** | All secret, env, DB, and cache patterns ignored |
| Live RTDB unauthenticated root/users read check | **FAIL (Finding EOH-001)** | `GET /.json?shallow=true` and `/users.json?shallow=true` returned `200 OK` |
| Production Firebase Rules write/auth enforcement | **BLOCKED — requires owner access** | Cannot deploy or inspect Firebase Console rules without owner credentials |
| Vercel live HTTP header verification | **NOT TESTED (pre-deploy)** | `vercel.json` updated locally; verify headers after Vercel deploy |

---

## 7. Required Manual Actions (Before Public Launch)

1. **Firebase Console → Realtime Database → Rules:** Publish the updated `database.rules.json` immediately so root `/.json` and `/users.json` cannot be dumped publicly.
2. **Google Cloud Console → APIs & Services → Credentials:** Add **HTTP Referrer restrictions** to your Firebase Web API key (`https://your-domain.vercel.app/*`, `http://localhost:*/*`).
3. **Firebase Console → Authentication (Recommended):** Enable Email/Password (or Anonymous) auth and update RTDB rules to require `auth != null` and `auth.uid === $uid` on `/users/$uid`.
4. **Vercel Dashboard:** Ensure HTTPS redirect is active (automatic on Vercel) and verify response headers after deploying `vercel.json`.

---

## 8. Launch Recommendation

**Status: READY AFTER REQUIRED MANUAL ACTIONS**

The codebase, SPA architecture, XSS protections, `.gitignore`, and `vercel.json` security headers are hardened and ready. However, **you MUST publish the Firebase Realtime Database rules and restrict your Firebase Web API key in Google Cloud Console before public launch** to close `EOH-001` and `EOH-002`.
