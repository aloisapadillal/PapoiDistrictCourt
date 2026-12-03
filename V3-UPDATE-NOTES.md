# Papoi Portal v3 — update notes

This ZIP intentionally does not contain `private/`. Copy these files over a BACKUP of your existing working portal, keeping its original `private/` folder untouched.

## Features
- Chief Justice login accepts `judge` or `Chief Justice`.
- New seven-character ST##### character codes are stored in a recoverable field for Chief Justice. Existing hashed-only accounts get a new permanent code **only when** Chief Justice clicks View / assign permanent access code. This invalidates that character's old code.
- Archive / restore / permanent deletion (with typed ID confirmation). Archive blocks character login. Deletion removes the character and notebook, not associated saved documents.
- Document generator using original Canva PNG templates, editable title/body, stored document records, preview and browser Print / Save as PDF.
- Student drafts limited to Claims and Statements. Faculty remains read-only.

## Limits
- Print-to-PDF uses the browser's print dialog and is not a standalone PDF generation engine. In the print dialog enable background graphics and disable browser headers/footers.
- The editable text is an overlay, not a fully mapped Canva form-field system. Documents with long text may clip.
- Existing hashed-only access codes cannot be recovered; they must be replaced once.
- Full-screen investigation board and QR ID cards are not included in this update.
- The project is designed for local classroom use, not deployment on a public internet server.

## Run
From the project folder: `node server.js`, then visit http://127.0.0.1:3000.
