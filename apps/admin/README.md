# Minik moderation tool (internal tool)

A standalone Vite + Svelte web app, separate from the game (docs/33 §3.7). It is not released or deployed in 1.0.
Sign-in: Firebase Auth email/password; the account must carry the custom claim `moderator: true`.
It reads read-only data from Firestore; decision/sanction/appeal writes go only through Cloud Functions (callable).

Running against the emulator: `VITE_USE_EMULATOR=1 pnpm --filter @minik/admin dev`
(Auth 9099, Firestore 8080, Functions 5001; project ID `VITE_FIREBASE_PROJECT_ID`, default `demo-minik`).
For a real project, provide the `VITE_FIREBASE_*` environment variables in `.env.local`; the file is not committed to the repo.
