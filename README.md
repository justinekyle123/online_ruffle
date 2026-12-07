# Secret Gift Exchange

A small Next.js app for a year-end party gift exchange. The organiser adds a username for
everyone taking part; each person signs in with that username and the shared starter password,
sets their own password, then draws a secret gift partner.

## Run it

```bash
npm install
npm run dev
```

- Participants: <http://localhost:3000>
- Organiser console: <http://localhost:3000/admin>
- Shared starter password (participants): `jasmi123`
- Organiser password for `/admin`: `necesario123`

## Configuration

Copy `.env.example` to `.env.local`:

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | 32+ character secret used to sign login cookies. Optional locally; required on Vercel, otherwise logins reset on every deploy. |
| `DATA_DIR` | Optional folder for the saved data when using the file store. Defaults to `./data`. |
| `STORE_DRIVER` | Optional, `file` or `blob`. Picked automatically: `blob` when `BLOB_READ_WRITE_TOKEN` is set. |

Both passwords are constants in `src/lib/password.ts` (`DEFAULT_PASSWORD` for participants,
`ADMIN_PASSWORD` for the organiser) if you need to change them before the party.

## How it works

1. The organiser opens `/admin`, signs in with the organiser password, adds each participant's
   username, and shares the username and starter password privately. The console shows who has
   drawn but never which name anyone was assigned.
2. A participant signs in at `/` with that username and starter password. Before drawing they
   must choose their own password (with a show/hide toggle and a repeat field). Passwords are
   stored as salted scrypt hashes in `data/store.json`.
3. The first person to tap **Draw my gift partner** creates one random assignment for the whole
   list. Nobody is assigned themselves and nobody is drawn twice, and the assignment is then
   locked. The reveal plays a six-second build-up (drumroll sound effect, accelerating name flicker,
   countdown and shake) before showing the partner. There is a speaker toggle to mute the sound.
4. Everyone else's draw reveals their partner from that same shuffled set. A participant only
   ever sees their own partner.
5. Adding or removing people is blocked once someone has drawn. Use **Reset the draw** in the
   organiser console to clear every assignment and start again.

## Data

The whole store is one JSON document, kept in one of two places:

- **Vercel Blob**, when `BLOB_READ_WRITE_TOKEN` is set. The document is private, lives at
  `ruffle/store.json` inside the Blob store, and is updated with ETag-checked writes so two people
  drawing at the same time cannot overwrite each other.
- **`data/store.json`** (plus `data/.session-secret`) on local or plain Node hosting. It is
  gitignored, so back that folder up if the draw matters.

## Deploy to Vercel

1. Push the project to a Git repository and import it in Vercel. The framework is detected as
   Next.js; the default build settings need no changes.
2. In the project, open **Storage → Create → Blob**, create a store and connect it. Vercel injects
   `BLOB_READ_WRITE_TOKEN` into the deployment — redeploy if you added the store afterwards.
   Vercel's filesystem is read-only, so without a Blob store saves fail with a message asking for
   one.
3. Add a `SESSION_SECRET` environment variable (32+ random characters, e.g. `openssl rand -hex 32`)
   for Production and Preview so sign-ins survive redeploys.
4. Deploy and open `/admin` to add the participants. A fresh deployment starts with an empty list:
   the local `data/` folder is not part of the repository.

Run it behind HTTPS in production: login cookies are marked `Secure` in production builds.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server. |
| `npm run build` | Production build. |
| `npm start` | Run the production build. |
| `npm run lint` | Lint with ESLint. |
| `npm run typecheck` | Type-check without emitting files. |
