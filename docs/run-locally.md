# Run JewelleryHub on your computer

Step-by-step guide to start the whole project locally: the database, the backend API, the customer store website, the JewelleryHub sales website and the admin panel. Written for Windows. macOS and Linux work the same way; use `cp` instead of `copy`.

You do **not** need Docker or a PostgreSQL install. The project starts its own PostgreSQL database.

---

## What runs where

| # | Part | Folder | Address on your computer |
|---|---|---|---|
| 1 | Database (PostgreSQL 17) | `apps/backend` | `localhost:5433` |
| 2 | Backend API | `apps/backend` | http://localhost:4000 |
| 3 | Customer store website (jewellery products only) | `apps/storefront` | http://localhost:3000 |
| 4 | JewelleryHub sales website (features, pricing, demo) | `apps/marketing` | http://localhost:3001 |
| 5 | Admin panel | `apps/admin` | http://localhost:4300 |

Each part runs in its **own terminal window**, so you will have 5 terminals open while working.

---

## Part A: One-time setup

Do these steps only the first time, or on a new computer.

### Step 1: Install the tools

1. **Node.js 22 (LTS)**: download from https://nodejs.org and install with default options.
2. **Git**: download from https://git-scm.com and install with default options.
3. Close and reopen your terminal, then check both:

   ```bash
   node -v
   git --version
   ```

   `node -v` must show **v22** or newer (at least v20.19).

### Step 2: Get the code

If the project is already at `D:\Backups\jewelryhub`, skip this step. Otherwise:

```bash
cd D:\
git clone https://github.com/sardharakinar/test2.git jewelryhub
```

### Step 3: Open the project folder

```bash
cd D:\Backups\jewelryhub
```

All commands below start from this folder unless a step says otherwise.

### Step 4: Install packages for all three apps

```bash
npm run install:all
```

This takes 3–10 minutes the first time. It installs the backend, website and admin packages one after another.

### Step 5: Create the settings files

```bash
copy apps\backend\.env.example apps\backend\.env
copy apps\storefront\.env.example apps\storefront\.env.local
copy apps\marketing\.env.example apps\marketing\.env.local
```

The admin panel needs no settings file.

### Step 6: Set the 4 secret keys

1. Run this command **4 times**. Each run prints a different random key:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

2. Open `apps\backend\.env` in VS Code. Replace the three `change-me-…` values, and put the fourth key after `SUPER_ADMIN_LOGIN_KEY=` at the end:

   ```
   JWT_ACCESS_SECRET=<first key>
   JWT_REFRESH_SECRET=<second key>
   MEDIA_SIGNING_SECRET=<third key>
   SUPER_ADMIN_LOGIN_KEY=<fourth key>
   ```

   The fourth key is the secret part of the **Super Admin sign-in link** (see Part B).

3. Save the file. Leave everything else as it is.

`.env` files stay on your computer only. They are never pushed to GitHub.

### Step 7: Start the database (Terminal 1)

```bash
npm run db:start
```

Wait for:

```
Local PostgreSQL 17 ready: postgresql://postgres:postgres@localhost:5433/jewelryhub
Press Ctrl+C to stop.
```

**Keep this terminal open.** The database stops when you close it. The first run takes about a minute because it downloads and prepares PostgreSQL.

### Step 8: Create the tables and demo data (Terminal 2, once only)

Open a **new** terminal (in VS Code: Terminal → New Terminal), then:

```bash
cd D:\Backups\jewelryhub
npm run db:setup
```

This creates all tables and loads the demo data:
- plans
- the Super Admin
- **Gold Jewelry** (4 branches, 22 products)
- **ABC Jewellers**

It ends without errors in about a minute.

One-time setup is finished.

---

## Part B: Start the project (every day)

Open **5 terminals**, each in `D:\Backups\jewelryhub`, and run one command in each. Start them in this order.

| Terminal | Command | Ready when you see |
|---|---|---|
| 1 | `npm run db:start` | `Local PostgreSQL 17 ready` |
| 2 | `npm run dev:api` | `JewelleryHub API listening on http://localhost:4000` |
| 3 | `npm run dev:store` | `Ready` and `http://localhost:3000` |
| 4 | `npm run dev:marketing` | `Ready` and `http://localhost:3001` |
| 5 | `npm run dev:admin` | `Local: http://localhost:4300/` |

Tip: in VS Code, the **split terminal** button lets you see all 5 side by side.

### Check that everything works

1. http://localhost:4000/api/health should show an "ok" response.
2. http://localhost:3001 should open the JewelleryHub sales website (features, pricing, demo, book a demo).
3. http://localhost:3000 should open the **Gold Jewelry demo store** (customers only see jewellery here). http://localhost:3000/store/abc-jewellers opens the second demo store. Change the branch at the top and check that stock and prices change.
4. http://localhost:4300 should open the **admin login**.

### Demo logins (admin at http://localhost:4300)

Every account uses the password **`Demo@12345`**.

The normal sign-in page (http://localhost:4300) is for wholesalers and their staff. **The Super Admin signs in only at the secret link** `http://localhost:4300/super-admin/<SUPER_ADMIN_LOGIN_KEY>`, using the key from `apps\backend\.env`. On the normal page, the Super Admin account answers "Incorrect email or password".

| Email | Role | What they see |
|---|---|---|
| `superadmin@jewelryhub.demo` | Super Admin (secret link only) | All wholesalers, plans, payments, domains |
| `owner@surana.demo` | Owner | All of Gold Jewelry: 4 branches, staff, domains |
| `admin@surana.demo` | Central Admin | All branches |
| `surat.manager@surana.demo` | Branch Manager | Only Surat |
| `mumbai.manager@surana.demo` | Branch Manager | Only Mumbai |
| `rajkot.manager@surana.demo` | Branch Manager | Only Rajkot |
| `staff.ahmedabad@surana.demo` | Branch Staff | Only Ahmedabad, limited access |
| `owner@abc.demo` | Owner (second business) | Only ABC Jewellers |

API documentation: http://localhost:4000/api/docs

---

## Part C: Stop the project

Press **Ctrl + C** in each terminal, ending with Terminal 1 (database).

Your data is kept. Next time, start again from Part B.

---

## Part D: Useful extras

### Run the backend tests

```bash
npm test
```

This runs the 66 backend tests against a separate temporary database on port 54330. It does not touch your demo data, and it doesn't need Terminal 1 running.

### Start again with fresh demo data

Use this when the demo data got messy:

1. Stop everything (Ctrl + C in all 4 terminals).
2. Delete the database folder `apps\backend\.pgdata`:

   ```bash
   rmdir /s /q apps\backend\.pgdata
   ```

   In PowerShell: `Remove-Item -Recurse -Force apps\backend\.pgdata`

3. Do **Step 7** and **Step 8** again.

This deletes every change you made in the local admin. It only affects your computer, never the live site.

### Open the stores on their own domains (optional)

1. Open **Notepad as Administrator** and open `C:\Windows\System32\drivers\etc\hosts`.
2. Add this line at the end and save:

   ```
   127.0.0.1 surana.demo.local abc.demo.local
   ```

3. Open http://surana.demo.local:3000 and http://abc.demo.local:3000.

### After pulling new code from GitHub

Do this every time you pull, on every computer (office and home). Start the database first (Terminal 1, `npm run db:start`), then in another terminal:

```bash
git pull
npm run install:all
npm --prefix apps/backend run db:deploy
```

- `install:all` installs new packages and refreshes the database code, so the backend knows about new tables.
- `db:deploy` adds any new database tables and columns. Your existing data stays.

Then **stop and restart** the API, store, admin and marketing terminals (Ctrl + C, then the command again) and refresh the browser. A terminal left running from before the pull still runs the old code.

If a new page shows an error after pulling (for example **Product fields**), one of these steps was skipped. Run all three commands again and restart the API.

Pulling does not change data already in your database. For example, the demo store renamed to "Gold Jewelry" still shows its old name on a computer that was set up earlier. Change it in admin → **Settings**, or reset the demo data (Part D).

### Rebuild the guide PDF and the marketing material

| What | Command |
|---|---|
| Guides PDF (`docs/JewelleryHub-Guides.pdf`) | `npm run guides:pdf` |
| Brochure (`marketing/JewelleryHub-Brochure.pdf`) | `node tools/guide-pdf/brochure.cjs` |
| Marketing screenshots (project must be running) | `cd tools/marketing-shots`, then `npm install` (first time), then `npm run shots` |

---

## Part E: If something goes wrong

| Problem | Fix |
|---|---|
| `'node' is not recognized` | Node.js isn't installed, or the terminal was open during install. Reinstall Node and reopen the terminal. |
| `EADDRINUSE` / "port already in use" | Something is already running on that port, often an old terminal you forgot. Close the other terminal, or restart VS Code. To find it: `netstat -ano \| findstr :4000` (or `:3000`, `:4300`, `:5433`), then `taskkill /PID <number> /F`. |
| Admin on port 4200 instead of 4300 | Always start the admin with `npm run dev:admin`. The admin is set to 4300 so it doesn't clash with other Angular projects on 4200. |
| Website or admin says it can't reach the server | Terminal 2 (API) isn't running, or Terminal 1 (database) stopped. Start them first. |
| `db:setup` fails with a connection error | The database isn't running. Start Terminal 1 (`npm run db:start`) and wait for "ready". |
| Login says "too many failed attempts" | The account is locked for 15 minutes after repeated wrong passwords. Restarting doesn't unlock it, because the lock is saved in the database. Wait 15 minutes, log in with another demo account, or reset the demo data (Part D). |
| Super Admin gets "Incorrect email or password" | Use the secret link `/super-admin/<key>`, not the normal page. Check the key matches `SUPER_ADMIN_LOGIN_KEY` in `apps\backend\.env`, and restart Terminal 2 after changing it. |
| Product images are missing | Run Step 8 again, or reset the demo data (Part D). |
| A page shows an error after `git pull` (e.g. Product fields), and the API terminal says a table "does not exist" | The new database changes aren't applied. Run `npm run install:all`, then `npm --prefix apps/backend run db:deploy`, then restart Terminal 2 (API). See "After pulling new code from GitHub". |
| http://localhost:3000 shows "Store not set up" instead of the store | `apps\storefront\.env.local` is missing or has no `DEFAULT_STORE_SLUG`. Run `git pull`, then `copy apps\storefront\.env.example apps\storefront\.env.local` (or add the line `DEFAULT_STORE_SLUG=surana` to the file), and restart the store terminal. |
| Changes in `.env` don't apply | Stop and restart the affected terminal (Ctrl + C, then the command again). |
| `npm run install:all` fails halfway | Run it again. Check your internet connection; some packages are large. |
| Admin login works but every page is empty | Open the admin at http://localhost:4300 exactly, not `127.0.0.1:4300`. Login cookies only work on the address the API allows. |

Still stuck? Copy the **red error text** from the terminal and ask. The exact error message makes it quick to fix.
