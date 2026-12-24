# Camera counting checks

[Feature register](features.md) · [Project rules](../CONSTITUTION.md)

## REPS-01 · Open · iPhone · reported again after build 23

Earlier feedback estimated roughly half of squats and push-ups missed and an entire set missed for “all ups”. The exact exercise behind that phrase is unclear. Test wall and floor push-ups separately. The latest report covers multiple exercises without measured counts. Do not present those earlier estimates as build 23 measurements.

The current pipeline uses MediaPipe Pose Landmarker Lite on device, then exercise-specific logic in [tracking.ts](../src/lib/tracking.ts). Investigate detection, cycle recognition, display, speech and credit separately. A usable frame can still yield the wrong count.

## Reproduce before changing thresholds

1. Record build, phone, OS, exercise, view, lighting, surface, pace, sound setting and rate. Use a human observer or a manual tally independent of the app. Use synthetic or explicitly opted-in video only. Never add recordings or personal identifiers to this log.
2. Start with the in-app camera guidance. Check a ten-rep set at normal pace and another continuous set without pauses. Repeat from the opposite side. For timed exercises use an independent stopwatch. Compare the same conditions before and after a change.
3. Note each missed, extra or duplicate count as it happens, including first and last. Continue through rep 13, then finish manually and compare camera and confirmed counts. Stop if needed and test a partial set separately.
4. Check standing still, a shallow motion, a single noisy frame, brief occlusion, leaving the frame, a second person, pause, backgrounding and camera restart. Confirm no invented reps or lost saved credit. Run consecutive sets to expose resource failures.
5. Compare camera tally, spoken numbers, saved totals and bank delta. Record anonymized discrepancies here. Video is optional and never substitutes for the independent tally.

| Exercise | Expected one unit | Specific challenge |
|---|---|---|
| Squat | Stand → bend → stand | Brief bottom, ankles near frame edge |
| Reverse lunge | Step back → bend → return | Alternate lead legs, one count per return |
| Wall push-up | Extended → lean in → press away | Wrist against wall, side view |
| Floor push-up | High position → lower → press up | Near arm occludes far arm, phone low |
| Glute bridge | Rest → raise hips → return | Small projected hip angle, soft surface |
| Donkey kick | Bent knee raises behind → returns | Repeated same leg, then alternate |
| Fire hydrant | Knee opens sideways → returns | Hip visibility and foreshortening |
| Crunches | Resting shoulders → curl → return | Check side framing and distinguish a head nod from a shoulder lift |
| Bicycle crunches | Opposite elbow and knee approach → return | Check alternating sides, near-side occlusion and crossing limbs |
| Leg raises | Extended legs → lift → lower | Compare both legs with the far ankle hidden and check bending knees |
| Dead bug | Opposite arm and leg extend → return | Alternate sides, wrist briefly hidden |
| Forearm plank | 30 valid seconds | Knees down, broken alignment and gaps |

## Record and evaluate

| Date / build / device | Exercise and conditions | Actual / counted | Missed / extra | Voice / saved / bank | Outcome |
|---|---|---|---|---|---|
| 2026-12-17 / 23 / iPhone | Multiple, exact conditions pending | Unknown | Misses reported | Unknown | Open |

Use separate missed and extra counts. For example, one miss and one duplicate in ten real reps still displays ten. Report missed / actual and extra / actual per exercise, with sample size. For stationary trials report raw false counts. For holds report seconds of error.

For a clean reference set expect exactly one count per complete cycle and zero for stationary or interrupted movements. If a trial fails, keep the exercise open, document the condition and add a focused regression to [tracking.test.ts](../src/lib/tracking.test.ts). Record actual device retests before closing. Include remaining limitations even when the original case passes.

## Build 24 pending verification

Repeat each exercise on both sides and alternate 4 cycles. Try small projected hip width for hydrants, intermittent wrist visibility for dead bugs and a hidden far ankle for kicks. All three synthetic regressions now pass. Keep open pending observed device counts.

## Build 25 pending verification

For hydrants compare lateral and toward-camera lifts. For dead bugs check elbow occlusion and wrist travel from either side. Check squat performance against the previous build. Record camera counts before correcting. Check 1, 8, 10 and 13 reps and confirm the saved balance after restarting. Do not report corrected counts as detector accuracy.

## REPS-ABS-01 · 2026-12-21

The prior generic knee counter could not distinguish a shoulder curl with stationary legs. Synthetic trajectories now exercise the three separate movements, both sides, transient loss, reset and continuous counting. Real camera results are still open. Compare spoken counts, saved reps and a manual tally with the protocol above before claiming device accuracy.

### Reproducing the abs checks

- In `src/lib/tracking.test.ts`, inspect the two visible sides, short occlusion and interrupted cycles. The relocation test moves the hip anchor during an unfinished cycle. It cannot distinguish two people occupying the same position.
- In `tests/app.spec.ts`, run the three “camera counts” cases. Simulated landmarks drive the session through 13 returns and two immediate submit clicks. The crunch case also changes languages and backgrounds the page before confirmation. The zero-correction case distinguishes an empty field from the string “0”.
- In `src/lib/store.test.ts`, compare eight reps at five minutes per ten (240 seconds) and five at one minute per seven (43 seconds). The local ledger expresses the rounded duration in minutes. Confirm that retrying with a cloned entry adds no credit.
- Compare `SessionView.tsx` with `App.tsx` and `firebase.ts`. Each new set gets a UUID and a keyed view. A correction uses guided mode, displayed as self-reported. A zero correction discards the clip locally. The separate training uploader sends version 24 metadata only for saved clips. The protocol version is independent of the app build.

Phone verification remains open. Record device, OS, build, manual tally, detected reps, spoken counts and balance after restart for each movement. Compare slow and fast transitions and switching sides or people mid-cycle.
