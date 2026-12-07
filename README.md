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
- Shared starter password (participants and organiser): `jasmi123`

## Configuration

Copy `.env.example` to `.env.local`:

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | Optional 32+ character secret used to sign login cookies. If unset, one is generated at `data/.session-secret`. |
| `DATA_DIR` | Optional folder for the saved data. Defaults to `./data`. |

The shared starter password is set in `src/lib/password.ts` if you need to change it before the
party.

## How it works

1. The organiser opens `/admin`, signs in with the shared starter password, adds each
   participant's username, and shares the username and starter password privately.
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

Everything is saved in `data/store.json` (plus `data/.session-secret`). Back that folder up if the
draw matters. It is gitignored.

The app expects a single Node process with a persistent disk — `npm run dev`, or `npm run build`
then `npm start` on a VPS/container with a volume. Serverless hosts with an ephemeral filesystem
are not a good fit without swapping the JSON store for a database.

Run it behind HTTPS in production: login cookies are marked `Secure` in production builds.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server. |
| `npm run build` | Production build. |
| `npm start` | Run the production build. |
| `npm run lint` | Lint with ESLint. |
| `npm run typecheck` | Type-check without emitting files. |
