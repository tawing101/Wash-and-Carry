# Wash and Carry — Custom QR & 10+1 Loyalty Card (Option 1)

Free, mobile-first QR hub and staff-scanned digital stamp card using **GitHub Pages** + **Google Sheets (Apps Script)** — ₱0/month hosting.

## Folder Contents
- `index.html` / `app.js` — Customer QR hub (`10 + 1` stamp card, personal QR code, rates, hours, Wi-Fi copy + QR, contact/maps/Google review links, private feedback, mini-games)
- `staff.html` / `staff.js` — PIN-locked attendant scanner (camera QR scan, manual search, `+1/+2/+3` multi-load stamps, Free Wash redeem, Undo, Admin: 14-day inactive SMS launcher, PIN reset, staff accounts, feedback inbox)
- `print-qr.html` — Printable A4/A5 counter standee poster
- `config.js` — Single file to edit shop details, rates, hours, Wi-Fi, links, and your Apps Script URL
- `google-apps-script/Code.gs` — Google Sheets backend script
- `logo.png`, `icon-192.png`, `icon-512.png` — Optimized Wash and Carry branding assets

## Quick Setup (10 Minutes)

### 1. Set Up the Google Sheet Backend
1. Create a blank Google Sheet (e.g. **Wash and Carry Loyalty**).
2. Open **Extensions → Apps Script**.
3. Delete any starter code, paste the entire `google-apps-script/Code.gs`, and save.
4. Change `INITIAL_ADMIN_PIN = 'CHANGE_ME'` at the top to your own 4–8 digit owner PIN.
5. Select `setupSheets` in the top dropdown, click **Run**, and approve permissions (creates `Customers`, `Transactions`, `Staff`, and `Feedback` tabs).
6. Click **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Copy the deployed URL (ends in `/exec`).

### 2. Edit `config.js`
- Paste your `/exec` URL into `API_URL: ""` (leaving it blank runs local Preview Mode with demo accounts).
- Update `rates` (and set `isSampleRates: false`), `hours`, `address`, `wifi`, and `links`. Blank link/Wi-Fi fields hide automatically.

### 3. Host Free on GitHub Pages
1. Upload all files inside `wash-and-carry-qr/` (except `google-apps-script/` if you prefer not to expose it) to a public GitHub repo.
2. In GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / root)**.
3. Once live, open `print-qr.html` on your GitHub Pages URL and print the counter standee QR.
4. Bookmark `staff.html` on your counter phone/tablet and tap **Add to Home Screen**.

## Preview Mode Test Accounts (when `API_URL` is blank)
- **Customer (`index.html` → Log In):** Mobile `09170001111` / PIN `1234`
- **Staff / Admin (`staff.html`):** PIN `9999` (search `Maria`, `Jun`, or `WC-DEMO01`)

## Optional: Load / Remove Test Accounts in Google Sheets
- After running `setupSheets()`, you can select **`seedSampleData`** and click **Run** to insert 2 sample customers (`Maria Santos` — `09170001111` / PIN `1234`, `Jun Reyes` — `09182223333` / PIN `4321`), 1 sample transaction, and 1 feedback entry.
- Before going live, select **`clearSampleData`** and click **Run** to remove all `WC-DEMO*` / `TX-DEMO*` / `FB-DEMO*` test rows.
