# Naseeha Niyas — Data Analyst Portfolio

A clean, dark charcoal and silver-grey Data Analyst portfolio and Owner Admin Dashboard built with **HTML5**, **CSS3**, **Vanilla JavaScript**, and a **Node.js + Express** backend (`server.ts`).

## Key Features

- **Public Portfolio (`index.html`)**: Sticky responsive navigation, two-column hero with replaceable profile portrait, 4 portfolio overview metrics, Core Capabilities, 3 Featured Sample Project Ideas, a dedicated Power BI Analytics Studio spotlight with an interactive dataset explorer, Technical Proficiency & Tools & Technologies, 5-step Data Analytics Process timeline, Education & Owner-Uploaded Certificates, Resume PDF preview & download, and a Direct Message form.
- **Owner-Only Admin Dashboard (`admin.html`)**: Protected with server-side salted `scrypt` password verification and HMAC-SHA256 `SESSION_SECRET` session tokens. Manage projects, certificates, resume PDFs, profile info/photo, visitor inbox messages, and password settings.
- **Dark & Light Themes**: Defaults to Dark Mode (`#111418`) with a Light Mode toggle persisted in `localStorage`.

---

## Running Locally in VS Code

1. Open the project folder in **VS Code**.
2. Open the integrated terminal (`Ctrl + \`` or `Terminal -> New Terminal`).
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open your browser to:
   - Portfolio: `http://localhost:3000`
   - Owner Admin Dashboard: `http://localhost:3000/admin.html`

### Initial Demo Admin Login

- **Admin Email**: `naseehaniyas2004@gmail.com`
- **Initial Temporary Demo Password**: `Naseeha@123` *(TEMPORARY DEMO PASSWORD – CHANGE BEFORE PRODUCTION)*

Sign in at `/admin.html`, then open **Security Settings** to change the password immediately before deploying online.

---

## Environment Variables & Security

- `SESSION_SECRET`: Used exclusively on the server to sign admin session tokens. Never expose it in frontend JavaScript or commit it to source control. If omitted locally, the server generates a secure random 32-byte secret in memory.
- `ADMIN_PASSWORD`: Optional production environment override for the administrator login password (completely separate from `SESSION_SECRET`).

---

## Building & Deploying Online

1. Build the production frontend bundle:
   ```bash
   npm run build
   ```
2. Set environment variables on your hosting provider (Cloud Run, Render, Railway, Fly.io, or VPS):
   - `NODE_ENV=production`
   - `PORT=3000` (or provider port)
   - `SESSION_SECRET=<strong-random-64-char-hex-string>`
   - `ADMIN_PASSWORD=<your-private-production-password>`
3. Start the production server:
   ```bash
   npm start
   ```

Reference `firestore.rules` and `storage.rules` are also included in the root folder if you later connect a Firebase project via the Firebase Console.
