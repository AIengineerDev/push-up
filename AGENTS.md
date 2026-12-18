# Reps Before Apps contributor instructions

Read [CONSTITUTION.md](CONSTITUTION.md) and [the feature register](docs/features.md) before planning or editing. Follow the user's latest explicit decisions. Earlier build notes describe history. Flag conflicts and update the affected rule if the user changes it.

1. Identify the affected feature IDs and any linked flows. Preserve unrelated behavior and local work.
2. For tracking changes, use [the camera protocol](docs/camera-checks.md). Reproduce the missed or false count and add regression coverage. Keep unverified device results open.
3. Run relevant checks from the constitution. Record what ran, what failed and what remains untested.
4. Update the affected register rows and evidence in the same change. Amend the constitution only when a lasting rule changes. Record the date, reason and replaced behavior. Documentation-only work needs link and consistency checks.
5. Never commit credentials, personal workout data or private recordings. Do not publish a build or change production data solely to update the documentation.
