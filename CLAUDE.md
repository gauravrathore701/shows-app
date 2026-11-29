# Shows App — context for Claude (#rex-shows)

Gaurav's personal media library: movies, series, anime and manga off the Pi's
USB HDD, streamed in the browser. Live at https://shows.cursedshrine.com.
Main client to optimise for: his phone (Poco X4 Pro, Chrome Android).

## Runtime chain

```
browser → Cloudflare tunnel → :4180 shows-proxy  (proxy-server.js)
   /api/stream/*  → :4179 shows-video  (video-server.js + video-tracks.js)
   everything else → :4178 shows-app   (Next.js 15, bound 127.0.0.1)
```

- Units (system, User=gaurav, cwd = this repo): `shows-app`, `shows-proxy`, `shows-video`.
- Node: `/home/gaurav/.nvm/versions/node/v24.13.0/bin`.
- Code change to Next → `npm run build` then `sudo systemctl restart shows-app`.
  Change to proxy/video server → restart that unit only. Verify with curl on :4178 / :4180.
- Tunnel map: `~/.cloudflared/config.yml` (shows → 4180, api → 4181).
- LAN: `http://192.168.1.39:4180` auto-logs in as `gaurav` (proxy sets `x-shows-lan`
  only for 192.168.1.x sockets; `/api/auth/lan` mints JWT with `SHOWS_JWT_SECRET`
  from `.env.local`). If auth JWT_SECRET rotates, recopy it there.

## Auth + watch progress

- Login JWT in localStorage `shows_auth`, issued by Rust `user-auth-api` (:4183),
  client `shows_project`. `AuthGate.js` gates the app.
- Progress: `/api/progress` → mecca-api `:4181/api/progress` → auth `:4183/progress`
  → Mongo `user_auth.watch_progress` (username, show, path, position, duration, finished).
- mecca-api is a pure connector — never add DB/repository code there; data logic lives
  in the service that owns the data. Its `/api` context path is set in its systemd unit.
- Manga reading position is localStorage only (`app/lib/mangaProgress.js`).

## App layout

- `app/page.js` home + category tabs; `app/show/[showName]` episodes/manga; `app/watch/...`
  player (native `<video>` + hls.js; position read from `provider.video`); `app/read/` CBZ reader;
  `app/yt/` YouTube embeds.
- API: `auth`, `episodes`, `manga`, `progress`, `stream`, `wake`.
- `app/api/wake` POST reads 1 byte of a random video → spins the HDD up (throttle 60 s);
  AuthGate fires it on load.
- Skip-intro: `app/lib/intro-server.js`. Theme: dark charcoal, see `.claude/themes/`.

## HDD library — `/mnt/hdd`

- One folder per title + `metadata.txt`:
  ```
  type=series | anime | movie-hollywood | movie-bollywood | movie-anime
  heroImage=https://media.themoviedb.org/t/p/w500/POSTER.jpg
  ```
- Series: `Season NN/` subfolders; anime often flat `NN - Title.mkv`. Episode titles
  via `.claude/tools/episode_titles.py` (TMDB), season art `season_art.py`.
- Posters must be English art: TMDB with `?language=en-US` (else Hindi key art).
- Manga: `/mnt/hdd/<Show>/Manga/*.cbz` + `chapters.txt` (`NNNN=Title`).
  One Piece = `1P Chapter NNNN.cbz`, titles from Wikipedia "List of One Piece chapters
  (1016–current)" raw wikitext. Back up chapters.txt before appending.
- `/mnt/hdd/.hevc-originals/` = pre-conversion originals (dot dir, hidden from library).
- HDD: 458 GB JMS578 USB, autofs mount, 15 min idle unmount + hd-idle spindown,
  UAS disabled via cmdline. On any HDD/IO/stream error check the UAS quirk + dmesg first.

## Intake (new files from the PC)

- Gaurav drops files in `E:\Copy To Pi` on the Nitro. Pull via scp over Tailscale
  (`~/.ssh/id_nitro`, `GAURAV@100.68.111.11`) — see the `pc-remote` skill.
- Stage in /tmp, check size + integrity (`unzip -t` for cbz, ffprobe for video),
  `mv -n` into place, chmod 777, write metadata, verify via the API on :4178.
- Leave the PC source files unless Gaurav says delete.

## Codecs — what the phone can play

- OK: H.264 8-bit, HEVC 8-bit, AV1 (software), AAC/MP3/Opus, MKV container.
- NOT: HEVC 10-bit (no video), EAC3/AC3 (silent).
- Fix: `.claude/tools/convert_h264.sh FILE...` — encodes on the Nitro GPU box, Pi verifies
  + swaps (same filename → progress kept), original → `.hevc-originals`. Audio-only
  re-encode when only audio is bad. Queue runner: `run_queue.sh`.
- Verify by video-stream end time, not container duration (Oppenheimer froze silently
  mid-file once). Long Nitro encodes: chunk them (~/routines/opp-chunks/run.sh).
- Video server: `tracks.json` per file, text subs → WebVTT (cache `~/.cache/shows-subs`),
  `?audio=N` picks audio track; H.264 copies video on real keyframes, else libx264 HLS.

## Rules

- Git: `develop` = working branch (08:00 cron pushes it), `main` = Gaurav's review line.
  Commit on develop only, never push yourself.
- Back up any file before replacing it (`file.bak-YYYYMMDD`, or `.claude/backups/`).
- Never delete media/originals without Gaurav's explicit yes, with paths + counts.
- History: `.claude/history/` (symlink into ~/Projects/knowledge-base/shows-app/history);
  after a change write `shows-app_<desc>_<YYYYMMDD_HHMM>.md`, then run
  `~/Projects/knowledge-base/build_index.sh`. Read recent history before big work —
  94+ notes cover every past intake, conversion and fix.
- 24h times always.
