# Papoi Court Portal — Document Studio + ID Cards update

## Installation on Mac
1. Stop the currently running server in VS Code with **Control + C**.
2. **Keep a complete backup** of the existing working project, including its `private` folder.
3. Extract this ZIP. The ZIP intentionally contains **no `private` folder**.
4. Copy **`server.js`** and the entire **`public`** folder from this ZIP into your current working project, replacing the old files when prompted. **Do not replace or delete `private`.**
5. In VS Code, open the updated working project folder and run `node server.js`.
6. Visit `http://127.0.0.1:3000` and hard-refresh using Command + Shift + R.
7. Log in as Chief Justice. Scroll to **Case File Studio**. Choose the pages you need, fill each form, add optional evidence photos, save and print the entire case file.
8. For ID cards, select a character, click **Prepare ID card**, then **Print ID card**.

## Important details
- Original Canva PNGs are **not rewritten pixel by pixel**. Editable text fields are saved as data and positioned over the corresponding form blanks; when printed/exported as PDF, the pages form one document. Original artwork remains unchanged. You can reopen and edit a saved case file.
- Case File Studio is a **Chief Justice** feature. Student draft forms from v3 remain available separately.
- Evidence photo uploads are compressed in the browser, saved in local `private/documents.json`, and placed on Evidence 1 or Evidence 2 pages. Use fictional/test photos only.
- ID cards print as **front and back on one sheet**, ready for cutting/folding. They use the uploaded court seal. The QR code opens `http://127.0.0.1:3000/`, which works only on the Mac running the server. If the portal is deployed to a school address later, regenerate `public/portal-qr.png` for that new URL before printing real classroom cards.
- Old characters whose access codes were stored only as hashes will have a new **permanent** code assigned the first time Chief Justice prepares their ID. New characters keep their existing permanent codes.
- To preserve paper artwork in browser printing, enable **Print backgrounds / Background graphics** in the print dialog, select **Letter** paper and **No margins** (or default margins zero). Browser print > Save as PDF creates the combined file.
- Field positions are calibrated to the provided templates and may need minor fine-tuning after a real test print; blank areas vary by form. The templates contain some preprinted sample stamps, dates and signatures, which are part of the source artwork and not editable text.
- QR links intentionally do not contain the character password.
- This is a local classroom prototype, not a public internet deployment. Local credential files and uploaded photos are not encrypted; do not upload real student information.
