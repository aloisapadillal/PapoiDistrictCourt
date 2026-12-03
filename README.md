# Papoi District Portal — Judge + Shared Notes

## Install on a Mac
1. Install Node.js LTS from https://nodejs.org/ if needed.
2. Unzip and move `papoi-portal` to Desktop. Open Terminal and run `cd ~/Desktop/papoi-portal`.
3. Run `node -v` (Node 20+ recommended). No npm install is needed.
4. Run `node create-judge.js` and enter a **unique 20+ character** Judge password. Username is `judge`. This command refuses to overwrite an existing Judge account.
5. Run `node create-character.js STU-001` to create the first character and save the displayed one-time code. Skip if STU-001 already exists.
6. Run `node server.js`. Open `http://127.0.0.1:3000`.
7. Select **Master Judge** to edit characters and moderate notes; select **Character** to test STU-001 and add notes.
8. Stop the server with Control+C in Terminal.

## Upgrade an earlier installation
Stop the old server first. **Back up the entire old `private` folder**. Extract this ZIP to a NEW folder. Copy your old `private/characters.json` into the new `private/` folder before starting. Copy existing `notes.json` and `admin.json` too, if present. Do not overwrite a newer private file with an older copy. Never share or upload `private/`.

## Important limitations
- Local-only prototype: server binds to 127.0.0.1. Students on other devices cannot access it yet. Do not port-forward it or expose it directly to the internet.
- Private character records, password hashes and notes live in `private/`, outside the web-served directory. Never commit or publish this folder.
- Notes persist across restarts in `private/notes.json`, and are visible to all holders of the SAME character code and the Judge. The Judge can hide notes.
- Aliases are self-reported, not verified. Anyone sharing a character code can access that character's data; no individual accountability or true per-student privacy.
- Sessions are stored in memory and end on restart or after 30 minutes.
- Prototype lacks production-ready audit logs, account recovery, distributed rate limiting, CSRF tokens, and secure deployment. For classroom-wide access, ask IT to add HTTPS hosting, durable database, backups, monitoring, and stronger authentication before use.
- Only use fictional mock-trial data. No real student personal information.
- Judge credentials are distinct from character credentials. Do not place them on badges or QR codes.
