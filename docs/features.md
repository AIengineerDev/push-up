# Feature register

Updated 2026-12-17 · [Constitution](../CONSTITUTION.md) · iOS TestFlight 1.0 (25)

**Open** means a reported failure remains. **Implemented** means code exists. **Observed** means a tester confirmed the stated behavior only. **Unverified** means the relevant device evidence is missing. Keep platform results separate. Android parity is unverified throughout.

| ID | Behavior and status | Evidence or next regression check |
|---|---|---|
| AUTH | Observed on iPhone in 22, Google registration worked | Check fresh login, cancel, retry, guest, email reset and Apple independently. See src/lib/social.ts |
| SETUP | Implemented, account → rate → apps → exercise | tests/onboarding.spec.ts. Skip each step and reopen settings without resetting existing selections — Eight selectable workouts after setup. |
| UX | Implemented, language switch and animated setup | tests/app.spec.ts. Check small screens, dialogs and language changes mid-set |
| COACH | Observed, owner liked voice in 22. English recordings bundled in 23 | src/lib/coach.ts. Test both voices, mute, device fallback and counts with camera live — English uses bundled recordings without a device voice picker. |
| REPS-ABS-01 | Web and mobile camera counter for crunches, bicycle crunches and leg raises. Each visible side is supported. A shoulder curl, opposite elbow to knee or straight leg lift counts once on return to rest. Pause and loss discard partial movement. | 2026-12-21 · Synthetic landmarks on both sides through rep 13, interruptions, setup and credit checks. Chrome exercised the camera loop for all three IDs, double confirmation, and crunch language switching and background recovery before save. See [camera protocol](camera-checks.md). Phone accuracy and exercise demonstrations remain open. |
| BANK-ABS-01 | Corrected zero sets persist as self-reported with no credit, streak or badge. Positive reps use the existing rate and session ID. | See tests/app.spec.ts for camera confirmation and src/lib/store.test.ts for credit. Local Vitest, Chrome and production build logs accompany the Coding Bird snapshot. Device accuracy remains unverified. Per-exercise training metadata and storage permissions passed in demo Firebase emulators. Rules are not deployed. |
| REPS | **Open, highest priority.** Hydrants miss all reps, dead bugs miss some, donkey kicks count one leg on 23. 24 owner estimates squats 90%, hydrants and dead bug 50%. Build 25 awaits phone verification | [Tracking issue and test matrix](camera-checks.md). src/lib/tracking.ts, pose.ts and src/components/SessionView.tsx — Discard set exits without saving detected reps. |
| TIME | Build 25, camera plank only | Check valid hold, pause, no warm-up in any picker, no rep credit and second set |
| PROGRESS | Implemented, achievements and exercise history | src/lib/achievements.ts. Verify retries and account switching never merge unrelated history |
| BANK | Implemented, custom rates, partial sets, expiry and debt | src/lib/store.ts. Check 8/10, fractional minutes, 13 reps, 30+ balance, replay and expiry — Discarding leaves credits unchanged. |
| BLOCK | Open, previous inconsistent Instagram and Messenger behavior | Recheck each with protection off and on. Messenger previously opened Settings even after unblock. Cause undetermined — The blocked-app picker offers eight exercises. |
| PASS | Implemented in iOS, device outcome unverified | ios/App/RepsShieldAction/ShieldAction.swift. Check a paid tap actually opens access, one debit and reblocking after expiry |
| SOS | Implemented in iOS, device outcome unverified | Verify 0 → borrow 1 → owe 1 → earn 4 → available 3, including a host restart — The simulated failed activation leaves debt at zero. |
| DATA | Implemented, Firebase account and history | src/lib/firebase.ts and firestore.rules. Test account deletion, isolation and reconnect |
| REPORT | Full-set video opt-in replaces report form in 24. Production Storage activation pending | [Training guide](training.md). Verify opt-in, both legs in view, silent capture, deletion and guest denial — Discard cancels the active recorder. |

### Evidence log

- 2026-12-20 · Build 28 follow-up · SETUP, COACH, REPS, BANK, BLOCK, SOS, REPORT · Production build passed with a bundle size warning. 61 unit and 33 Chrome tests passed, including discard after eight simulated camera reps, English recordings, eight workout choices and failed unlock before retry. Real camera, recording cancellation and native enforcement still need device checks.

- 2026-12-17 · Baseline 23 reached Early Testers. Multiple missed reps despite 53 unit and 30 browser tests passing.
- 2026-12-17 · 24 · REPS, TIME, REPORT, DATA · Three new synthetic sequences failed before repair and passed after. Firebase emulator verified owner upload, metadata and deletion while rejecting wrong accounts and invalid MIME type. Real iPhone counts and live upload remain unverified.

- 2026-12-17 · 24 · Early Testers active. 56 unit and 30 browser tests passed. Production metadata rules deployed. Storage activation and actual model training pending.

- 2026-12-17 · 25 · REPS, BANK, TIME, PASS, COACH · Free-length camera and corrected sets. Removed end-of-ten cues. Unrecorded numbers fall back to device speech. Native launch flag and delayed monitor check require device validation. Confirm one tap and one debit with Instagram blocked.

- Build 25 active in Early Testers. 58 unit and 32 browser tests passed, including the simulated shield-to-manual-count-to-unlock flow. Real Screen Time and device counts remain open.

### Change entry template

`Date | build or revision | platform | IDs | behavior changed | checks and results | unresolved issues | next verification`
- Floor tracking and coach branch · REPS and COACH · Glute bridges use the change from the resting hip angle. Dead bugs accept more projected leg paths and preserve a loaded rep through a brief return. English packs reuse recorded cues for reps 8–10 and play recorded encouragement on later reps. 59 unit tests and the production build passed. Verify both sides of dead bugs, low-range bridges, and coach playback past rep 10 on an iPhone.
- Custom paid passes · BANK and PASS · Home and the time bank open the same duration picker, including fractional minutes and the full balance. Browser tests with mocked native protection verified a 7 minute 30 second pass, 5 minutes remaining, and rejection of an amount above the balance for both blocking scopes. Verify expiry for passes longer than five minutes on iOS and Android devices.
- Unlock and hydrant follow-up · PASS and REPS · The in-app exercise prompt exposes custom unlock time alongside the quick pass. Ignore protection refreshes that started before pass activation. An unchanged shield offer remains usable while the displayed balance and receipt still match. Side-view hydrants can use depth and lift for a partially occluded leg. Verified 60 unit tests, both custom-duration browser tests and the production build. Repeat the first-tap unlock and both-leg tests on an iPhone.
- Workout follow-up · REPS, COACH, REPORT and progress · Fire hydrants are retired from the workout picker. Rep review captures the confirmed count and adds both counts to opted-in training metadata. English uses recorded audio only and its script covers 50 counts with scheduled jokes or correction cues. The missing voice clips require ElevenLabs generation. The configured private production Storage bucket returned 404. Verified 61 unit tests, the production build, three browser scenarios, and Firebase emulator upload and owner rules. Device testing of dead bugs and recording remains open.
