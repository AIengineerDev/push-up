# Reps Before Apps constitution

Version 1.2 · 2026-12-17 · Established from the owner's decisions and build 23

**Move first. Scroll later.** People choose which distractions to pause, earn time through movement and decide when to spend it. A missed rep costs real access time. Counting accuracy is the current product priority.

The [feature register](docs/features.md) records implementation, known failures and evidence. These rules define intended behavior. A shipped feature can still be defective.

## 1. Preserve the user journey

- **AUTH** Offer sign-up and sign-in first. Support Google, Apple where available and email/password. Keep guest access, cancellation, recovery and retry available. Never trap someone in a failed login.
- **SETUP** After registration or guest entry, guide users through rate, app selection and exercise choice. Allow back, skip and later editing. Preserve existing preferences on updates. Never enable restrictions without confirmation.
- **UX** Keep the energetic athletic design, readable contrast, safe-area spacing, realistic human exercise demos and reduced-motion support. Make English, Ukrainian and Russian available throughout, including dialogs, coaching controls and workouts. Preserve progress during language changes.
- **COACH** Offer male and female English recordings, preview, mute and spoken counts with playful encouragement. Use ElevenLabs exclusively in English. Speak confirmed counts through 50 and add occasional jokes without declaring a rep set complete. Audio failure must never interrupt tracking. Keep fallback language and voice behavior visible.

## 2. Count movement fairly

- **REPS** Count a complete movement from a calibrated start through the exercise-specific action and back. Never require a held endpoint for ordinary reps. One completed cycle earns one count. Keep confirmed reps across interruptions. Discard uncertain partial movement after losing the person, pausing or switching people.
- Give actionable framing cues. Handle either side, continuous sets and brief occlusion. Never estimate extra reps by multiplying detections. Use [camera checks](docs/camera-checks.md) to investigate both undercounting and overcounting.
- **TIME** Plank needs 30 seconds of camera-confirmed hold. Keep the standalone warm-up and timer out of the exercise list. Plank earns time without adding reps. Preserve historical timer sessions. Stop accrual when paused or backgrounded. Release camera and audio on exit or failure. Allow another set without relaunching.
- **PROGRESS** Keep per-exercise totals, timed seconds, streaks and achievements consistent with saved sessions. A retry must never duplicate a session or reward. Separate accounts and guest history.

## 3. Make every second explainable

- **BANK** Let users edit the exchange rate during setup and in settings. Apply changes to future sets. Show the effective exchange and exact duration. Round once to whole seconds per set. At 10 reps for 5 minutes, 8 reps earn 4 minutes and 5 earn 2 minutes 30 seconds before debt repayment.
- Credit every positive whole rep count, including sets shorter or longer than ten. Never stop counting at ten. Users can confirm or correct the count even if no reps were detected. Record corrected counts as self-reported. No 30-minute earning ceiling. A completed plank earns one minute. Repay emergency debt first. Credit expires after 24 hours and is spent earliest-expiring first.
- **BLOCK** Offer selected apps or all eligible apps, status, edit and stop in one place. Keep essential access available. Never present browser simulation or missing permissions as active protection.
- **PASS** From Home and the time bank, let users choose any duration up to their available balance, with a full-balance shortcut and whole-second precision. From the shield offer a direct paid unlock for the displayed duration, up to five minutes. A notification alone never counts as an unlock. Show the expiry, restore blocking when the pass ends and reconcile once after relaunch. Never charge on failure or twice on repeated taps. Keep the exercise picker and swipe selection reachable using the supported platform path.
- **SOS** Label emergency borrowing separately and show the cost before activation. The empty-bank shield offers one minute. In-app choices are 1, 3 and 5 minutes. Keep debt visible until repaid. A borrowed pass must expire like a paid one.

## 4. Protect workout data

- **DATA** Run counting locally. Default to no recording. Never capture audio for training. Separate account progress and training uploads. Respect verified ownership and deletion.
- **REPORT** The owner replaced count reports with one unchecked training checkbox per camera set. Explain team access and retention before recording. Record only with consent, exclude rest and cancel on opt-out. Before saving a rep set, let the user confirm or correct the count. Store camera and confirmed counts with opted-in training metadata. Store silent video in Firebase Storage and metadata only in Firestore. Keep training disabled when storage is unavailable. Training and upload success must never determine a reward.
- Allow deletion in settings and on account deletion. Delete raw working copies after evaluation. Already trained models cannot be reversed by deleting a video. Keep experimental models out of production until independently validated.

## 5. Maintain the contract

For each change, update [the register](docs/features.md) with the feature ID, behavior, platform, evidence and unresolved risk. Add a row for new functionality. Preserve working behavior unless the owner changes it. Link superseded rules to dated decisions below. Fix a discovered regression or keep it visible with reproduction steps. Never close a phone report using only simulated evidence.

### Verification by scope

- Logic and UI — run `npm test` and `npm run build`. For browser flows start `npm run dev` on port 5173, then run `npm run test:e2e` with Chrome. Record skipped checks.
- Camera — follow the exercise matrix on actual supported devices. Record device, build and expected versus observed outcomes. Check audio, credit and restart together.
- Native — verify permission denial, app selection, paid and emergency unlock, expiry with the host closed and relaunch reconciliation on each affected platform. Check signed iOS extension identifiers, entitlements, shared bank and bundled audio when packaging.
- Firebase — test verified owner, guest, wrong account, invalid payload, deletion and offline failure. Keep build-number validation aligned with feedback writes and older supported clients.
- Release — distinguish local build, upload, processing, tester assignment and external availability. Report the observed state and outstanding device checks. A beta can collect evidence for an open issue.

### Decision history

- 2026-12-17 · v1.0 · Established a shared baseline because real workouts still miss reps despite passing automated tests. Tracking remains open. No product behavior changed.

- 2026-12-17 · v1.1 · Owner replaced the optional report and no-video rule with explicit per-set silent video consent for training. Full sets use Storage with Firestore metadata. Replaced guided stretching with a plain timer. Historical stretch sessions keep their original identifier.

- 2026-12-17 · v1.2 · Owner requested unrestricted set lengths, credit for manual counts, one-tap passes, reliable shield handoff and removal of warm-ups. Replaces the ten-rep stop, 30-minute bank ceiling and standalone timer.
