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
| `DATABASE_URL` | Postgres connection string (Neon). Required on Vercel; when set the store lives in the database instead of a file. `POSTGRES_URL` is also accepted. |
| `SESSION_SECRET` | 32+ character secret used to sign login cookies. Optional locally; required on Vercel, otherwise logins reset on every deploy. |
| `DATA_DIR` | Optional folder for the saved data when using the file store. Defaults to `./data`. |
| `STORE_DRIVER` | Optional, `file` forces the local JSON file even when `DATABASE_URL` is set. |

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
   organiser console to clear every assignment and start again. If someone forgets their password,
   **Reset password** next to their name puts them back on the shared starter password so they can
   sign in and choose a new one — nobody's draw, and the raffle, stay exactly as they are.
6. From `/exchange` a participant can write a wish list — up to 10 gifts, one per line — and add a
   photo of it (JPEG, PNG, WebP, GIF or AVIF, up to 2 MB). Every list is public at `/wishes`,
   where a search box filters by name; the draw stays private.

## Thanksgiving raffle (organiser only)

`/admin/dashboard` has a **🎟️ Raffle** button that opens `/admin/raffle`, a separate draw for guests
and visitors who are not in the gift exchange:

1. The organiser pastes every guest name into **Add guest names**, one per line. Duplicates are
   skipped, so the same list can be pasted again safely.
2. **Draw a winner** picks one guest at random on the server, flashes the names for a moment, then
   reveals the winner.
3. Winners stay on the winners board and are taken out of the draw, so nobody wins twice. Keep
   tapping **Draw another winner** for 2nd, 3rd place and so on.
4. Individual names can be removed, or **Start over** clears the whole raffle for a fresh round.

The raffle lives in the same store document (`raffle.entries`), so it is saved to Neon in
production and to `data/store.json` locally.

## Data

The whole store is one JSON document, kept in one of two places:

- **Neon Postgres**, when `DATABASE_URL` is set. It lives in the `ruffle_store` table, which the
  app creates on first use, and is written with an optimistic version check so two people updating
  at the same time cannot overwrite each other.
- **`data/store.json`** (plus `data/.session-secret`) on local or plain Node hosting. It is
  gitignored, so back that folder up if the draw matters.

Wish list photos are kept out of that document: they live in the `ruffle_wish_photos` table
(or `data/wish-images/<id>/` with the file store) and are served from
`/api/wish-image/<id>?slot=<1-3>`. Each person can keep up to three photos (2 MB each), and both
tables are created automatically on first use. Photos uploaded before slots existed are still
served as slot 1.

## Deploy to Vercel

1. Push the project to a Git repository and import it in Vercel. The framework is detected as
   Next.js; the default build settings need no changes.
2. In the project, open **Storage → Create → Neon**, create a database and connect it to the
   project. Vercel injects `DATABASE_URL` into the deployment — redeploy if you added the database
   afterwards. Vercel's filesystem is read-only, so without a database, saves fail with a message
   asking for one. The table is created automatically on the first save.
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
