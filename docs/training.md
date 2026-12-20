# Training videos

The full-set checkbox is off by default. It appears inside camera sessions. Only verified members can opt in. Enable before the first movement for a complete set. Camera tracking works independently. Record only yourself. Uncheck before finishing to discard. Rest pauses capture. Backgrounding discards the active recording. Confirm the set to upload it. Leaving without confirming discards it. Wait for upload confirmation before quitting. Files exceeding 64 MiB are rejected.

## Activation

The Firebase project is push-1e508. After the owner enables Blaze and creates the default bucket, confirm its name is push-1e508.firebasestorage.app. Inspect existing rules before deploying storage.rules. The checked-in policy targets a new bucket dedicated to these private recordings. Deploy only the relevant rules. Run the Firebase emulator checks before activating.

    firebase emulators:exec --config firebase.emulator.json --project demo-reps --only firestore,storage "node scripts/training-rules.mjs"
    firebase deploy --only firestore:rules,storage --project push-1e508

After verifying the production policy, an administrator sets configuration/training field enabled to true in Firestore. Set false to disable sharing for newly opened workouts. Disable writes in Storage rules to stop uploads completely. Never enable a public bucket. Check that the team privacy disclosures cover video collection before public distribution.

## Data and training

A verified account can write its own training/{uid}/{id} object once and delete it. Client downloads are denied. The Firestore record users/{uid}/trainingSets/{id} stores consent version, path, type, byte count, exercise, build, timestamp, camera and confirmed rep counts for reviewed rep sets, and pending or ready status. Neither video nor a download link belongs in Firestore. Settings deletes the owner's files and metadata. Investigate pending records after interrupted uploads. Keep only until owner deletion or withdrawal. Purge working copies after analysis. Never commit training data or models.

Use only ready records with consent training-v2. Verify record, path, actual content and ownership again before using a recording. Download selected videos only via authorized project admin access into a private temporary directory. Ignore detector counts for labels. Independently label stable phases in the decoded video. Use one exercise per labels.csv. Mark the outward or extended phase as lift. Ranges are inclusive, starting at zero. Leave transitions unlabeled. Example format only

    clip,split,phase,first,last
    a.mp4,train,start,0,5
    a.mp4,train,lift,11,16
    b.mp4,test,start,1,6
    b.mp4,test,lift,13,18

Run python3 scripts/train_phases.py /private/path/labels.csv hydrant with NumPy and OpenCV. Other IDs are kickback and deadbug. Include both legs, varied backgrounds and held-out sessions. Split people across train and test for generalization claims. The experimental HOG plus linear SVM predicts phases only. Inspect its confusion matrix and test complete cycle counts on unseen videos before any app integration. This script does not fine-tune MediaPipe or ship a new model. The app uses the existing on-device pose estimator.
