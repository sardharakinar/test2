# JewelleryHub — Manual Testing Checklist

Use this list to check the platform yourself. Tick each box when the result matches **Expected**.

- **Part A** – checks you can run now on your computer.
- **Part B** – checks that only work after going live (deployment).
- **Part C** – items still pending or not yet tested by me.

All demo accounts use password **`Demo@12345`**.

---

## Part A — Local checks (run now)

### A0. Start everything

Use 4 terminals inside `D:\Backups\jewelryhub`:

```bash
npm run db:start     # terminal 1 – keep running
npm run dev:api      # terminal 2 – http://localhost:4000
npm run dev:store    # terminal 3 – http://localhost:3000
npm run dev:admin    # terminal 4 – http://localhost:4300
```

- [ ] http://localhost:4000/api/health shows `"status":"ok"`
- [ ] http://localhost:4000/api/docs opens the API documentation
- [ ] http://localhost:3000 opens the Gold Jewelry demo store
- [ ] http://localhost:3001 opens the marketing website
- [ ] http://localhost:4300 opens the admin login page

To reset the demo data, stop the API and run `npm run db:setup`. This applies migrations and seeds only the missing tenants. For a full reset, delete the `jewelryhub` database first.

---

### A1. Marketing website — http://localhost:3001

| # | Action | Expected |
|---|---|---|
| 1 | Open Home | Headline "Your Jewellery Business. Your Brand. Your Website.", Book a Demo + Explore Demo Store buttons, no fake stats or testimonials |
| 2 | Open Features, How It Works, Pricing, About, Contact | All pages open, no errors |
| 3 | Pricing page | Starter ₹1,999, Professional ₹2,999, Premium ₹4,999 (loaded from database) |
| 4 | Book a Demo → fill form → submit | Success message; lead appears in Admin → Super Admin → Demo requests |
| 5 | Contact form → submit | Success message; lead appears in Demo requests |
| 6 | Demo Store page | Links to Gold Jewelry and ABC, marked as fictional demo |
| 7 | Mobile size (browser dev tools, 390px) | Layout fits, menu works |

- [ ] A1 all passed

---

### A2. Storefront + branch dropdown — http://localhost:3000/store/surana

| # | Action | Expected |
|---|---|---|
| 1 | Open store | Gold Jewelry logo + name, branch dropdown shows **Surat Branch** (primary) |
| 2 | Search "RING001" with branch Surat | Diamond Ring, **50 in stock**, ₹45,000 |
| 3 | Switch branch to **Mumbai** | **25 in stock**, price **₹46,800** (branch price) |
| 4 | Switch to **Ahmedabad** | **10 in stock**; open product → Size 8 shows **Out of stock** |
| 5 | Switch to **Rajkot** | **15 in stock** |
| 6 | Top bar phone / WhatsApp | Changes with the branch (Surat …011, Mumbai …012, Ahmedabad …013, Rajkot …014) |
| 7 | Select Mumbai, then click a category, a product, search, next page | URL keeps `?branch=mumbai` everywhere |
| 8 | Change URL to `?branch=xyz` | Falls back to Surat with a small notice, no crash |
| 9 | Change URL to `?branch=jaipur` (ABC's branch) | Falls back to Surat (cannot use another wholesaler's branch) |
| 10 | Mumbai branch → search "Temple Gold Haar" | **Not shown** (hidden at Mumbai) – but shown at Surat |
| 11 | Surat branch → search "Sapphire Halo" | **Not shown** (only visible at Mumbai) |
| 12 | Search "Ruby Nath" | **Not shown** (draft product) |
| 13 | Filters: category, min/max price, "In stock", sort by price | Results change correctly |
| 14 | Product page | Image gallery, code, description, specs, variant buttons, branch address, "Also at other branches" |
| 15 | Product with variants (Plain Gold Band) | Size + Purity options; price changes with 22K |
| 16 | Mobile: branch dropdown | Opens bottom sheet, selection works |
| 17 | Desktop menu at full width (1440px) | All categories, Catalogues and Our branches on one line, no "More" |
| 18 | Make the window narrower (about 1024px) | Menu stays on one line; categories that don't fit move under **More ▾**; hover shows them; Tab key also opens it |
| 19 | All jewellery → bottom of the list | "Showing 1 - 24 of 25 designs", joined ‹ 1 2 › buttons, current page black, ‹ greyed on page 1; page 2 shows "Showing 25 of 25 designs" |
| 20 | Mobile (390px) pagination | Count centred, buttons read ‹ 1 of 2 › |
| 21 | Remove `DEFAULT_STORE_SLUG` from `apps/storefront/.env.local`, open http://localhost:3000 | "Store not set up" page with 3 setup steps (no redirect to the sales site). Put the line back afterwards |

- [ ] A2 all passed

---

### A3. Enquiry cart + WhatsApp

| # | Action | Expected |
|---|---|---|
| 1 | Branch Mumbai → Diamond Ring Size 8 → Add to Enquiry (qty 2) | Cart badge shows item |
| 2 | Add another product | Cart has 2 items |
| 3 | Open Enquiry page → change qty, remove one | Updates correctly |
| 4 | Enter name / phone (optional) → Send via WhatsApp | WhatsApp opens to **+91 90000 00012** (Mumbai) |
| 5 | Check message text | "Hello Gold Jewelry", "Branch: Mumbai Branch", product name, code, "Variant: Size 8", quantity, price ₹46,800 |
| 6 | Repeat with Rajkot | WhatsApp number becomes Rajkot (…014) |
| 7 | Admin (owner) → Enquiries | New enquiries are listed with the correct branch |
| 8 | With items in the enquiry, reload any store page | Badge shows the count; no red "Issue" badge from Next.js in the corner |

- [ ] A3 all passed

---

### A4. Second wholesaler isolation — http://localhost:3000/store/abc-jewellers

- [ ] Shows only ABC Jewellers products (codes start with `ABC-`), branches Jaipur + Delhi
- [ ] No Gold Jewelry product, logo or contact appears anywhere
- [ ] Stock shows status only ("In stock" / "Limited stock") – not numbers (ABC setting)

---

### A5. Local custom domains (optional)

Add this line to `C:\Windows\System32\drivers\etc\hosts` (open Notepad as Administrator):

```
127.0.0.1 surana.demo.local abc.demo.local
```

- [ ] http://surana.demo.local:3000 → Gold Jewelry store, links like `/products` (no `/store/surana`)
- [ ] http://abc.demo.local:3000 → ABC store only
- [ ] Admin → Domains shows these as **"Local demo — not publicly verified"**

---

### A6. Admin — Owner (`owner@surana.demo`) — http://localhost:4300

| Area | What to check | Expected |
|---|---|---|
| Login | Wrong password | Error "Incorrect email or password" |
| Login | Correct password | Goes to Dashboard |
| Dashboard | Cards | Products, branches, enquiries, low stock, plan & storage, recent enquiries |
| Products | Create product (code, name, price) | Saved as Draft |
| Products | Add variants (Size 7, 8) | Variant rows with SKU/price |
| Products | Upload 2 images (JPG/PNG) | Thumbnails appear; reorder + delete work |
| Products | Upload a `.exe` or 20 MB image | Rejected with clear message |
| Products | Publish | Product appears on storefront |
| Products | Branch tab: hide at Rajkot | Not shown on Rajkot storefront |
| Products | Branch tab: set Mumbai price | Mumbai storefront shows new price |
| Products | Bulk publish / unpublish | Works on selected products |
| Products | Export Excel | .xlsx downloads with stock per branch columns |
| Products | Import the same Excel after editing a price | Report shows "updated", price changed |
| Products | Delete product | Removed from list and storefront |
| Categories | Add / edit / delete empty category | Works; deleting category with products is blocked |
| Product fields | List shows Material, Purity, Gross weight with product counts | Counts match the products |
| Product fields | Add a Dropdown field "Stone" with options `Diamond, Ruby, Emerald, Diamond` | Duplicate skipped with a message; field saved with 3 options |
| Product fields | Edit Material: remove an option that products use | Delete button disabled ("switch it off instead") |
| Product fields | Edit Material: try to change its type | Type locked, with the number of products using it |
| Product fields | Switch an option off | Hidden for new products; products that have it keep it |
| Product fields | Mark a field Required, then save a product without it | Blocked with "is required" |
| Product fields | Set Stone = Ruby on a product and save | Website product page shows Stone in Specifications |
| Product fields | Turn off "Show on website" for a field | Disappears from the website product page; still in admin |
| Product fields | Excel export | One column per active field, e.g. "Gross weight (g)" |
| Product fields | Excel import with an unknown option ("Opal") | That row reported with "Add it in Product fields first"; others imported |
| Product fields | Delete a field no product uses | Deleted; a field in use cannot be deleted |
| Branches | Create a 5th branch | Works (Premium plan allows 10) |
| Branches | Deactivate it | Disappears from storefront dropdown |
| Branches | Set Mumbai as primary | Storefront default branch becomes Mumbai (set back to Surat after) |
| Branches | Try to deactivate primary branch | Blocked with message |
| Branches | Reports | Branch-wise and consolidated numbers |
| Inventory | Pick Surat → increase 5 / decrease 2 / set to 10 | Quantity updates; History shows 3 entries |
| Inventory | Decrease more than available | Blocked "Not enough stock" |
| Inventory | Matrix view | Product × branch quantities |
| Inventory | Low stock | List of low/out-of-stock items |
| Transfers | Transfer 10 Diamond Ring (Size 7) Surat → Mumbai, execute now | Surat −10, Mumbai +10, both histories updated |
| Transfers | Transfer more than available | Blocked; no stock changed |
| Catalogues | Create, add products, upload cover | Saved |
| Catalogues | Share | Link + WhatsApp share link; link opens catalogue on storefront |
| Catalogues | Duplicate old catalogue | Copy created |
| Catalogues | Export PDF | PDF downloads with images, codes, branch prices |
| Enquiries | Filter by status / branch, open detail | Items, variants, quantities shown |
| Enquiries | Change status New → Contacted → Converted | Saved |
| Staff | Add Branch Staff for Rajkot | Created; can log in |
| Staff | Deactivate | That user can no longer log in |
| Domains | Add `shop.mytest-example.com` | Setup screen with TXT record + routing records + copy buttons |
| Domains | Click Verify | Shows "TXT record not found yet…" (expected – no real DNS) |
| Settings | Change accent colour, stock display mode | Storefront reflects changes |
| Settings | Upload logo | New logo on storefront |
| Subscription | View | Premium plan, limits vs usage bars |
| Activity log | View | Recent actions listed |
| Products, Inventory | Scroll down a long list | Column names stay fixed at the top of the table |
| Products | Bottom of the list | "Records per page [20 ▾] │ 1 - 20 of 27 [‹ ›]"; › goes to "21 - 27 of 27"; changing Records per page reloads the list |
| Side menu | Click the three lines at the top of the menu | Menu shrinks to an icon strip; the three lines turn into an ✕ when open and back to lines when closed |
| Side menu | Hover an icon in the shrunk menu | Tooltip shows the page name; clicking opens that page and the menu stays shrunk |
| Side menu | Reload the page while shrunk | Menu is still shrunk; click the three lines to open it full width |
| Side menu | Mobile (390px) | ☰ in the top bar opens the menu over the page; ✕ or choosing a page closes it |
| Logout | Click logout, press Back | Cannot access admin pages |

- [ ] A6 all passed

---

### A7. Admin — Branch roles

**Mumbai manager** (`mumbai.manager@surana.demo`)
- [ ] Sees only Mumbai branch in every dropdown
- [ ] Can adjust Mumbai stock
- [ ] Can request transfer from Surat → Mumbai (status "Requested"), cannot approve it
- [ ] No Staff, Domains, Subscription menu

**Surat manager** (`surat.manager@surana.demo`)
- [ ] Sees the pending transfer request and can **Approve** → stock moves

**Ahmedabad staff** (`staff.ahmedabad@surana.demo`)
- [ ] Can view products, stock, enquiries of Ahmedabad only
- [ ] Can change enquiry status (granted permission)
- [ ] Cannot adjust stock, create products, or upload images

**Central admin** (`admin@surana.demo`)
- [ ] Sees all branches; no Staff / Domains menu

**ABC owner** (`owner@abc.demo`)
- [ ] Sees only ABC data; no Gold Jewelry products, branches or enquiries

---

### A8. Admin — Super Admin (`superadmin@jewelryhub.demo`)

Sign in at `/super-admin/<SUPER_ADMIN_LOGIN_KEY>`. On the normal `/login` page, and with a wrong key, the same account must get "Incorrect email or password".

| Action | Expected |
|---|---|
| Dashboard | Total / active wholesalers, branches, plan distribution, media usage, revenue, recent activity |
| Wholesalers → Create (wizard) | New wholesaler + owner + first branch + plan; owner can log in |
| Open wholesaler → Suspend | Its owner cannot log in; its storefront shows "unavailable" |
| Activate again | Works again |
| Assign plan Starter to the new wholesaler | Then owner tries to add a 2nd branch → **"plan allows 1 branch… upgrade"** |
| Starter: try product variants | Blocked "not included in your plan" |
| Upgrade to Premium | Same actions now allowed; existing data untouched |
| Downgrade | Warning shown; data kept; new additions blocked if over limit |
| Plans → edit Professional price / limits / features | Saved; Pricing page on website updates |
| Record payment | Appears in payment history |
| Domains | All wholesalers' domains; Suspend `abc.demo.local` → ABC domain shows suspended page; Restore |
| Add `surana.demo.local` to ABC | Blocked "Duplicate domain… registered to Gold Jewelry" |
| Open wholesaler admin (support mode) | Banner shown; can view that wholesaler's admin |
| Demo requests | Leads from website forms; change status |
| Side menu | Three lines shrink and open the menu, same as the owner admin |

- [ ] A8 all passed

---

### A8b. Responsive check (automated)

```bash
cd tools/responsive-check
npm install && npx playwright install chromium
npm run check
```

- [ ] Result: `checked 110 page/width combos, problems: 0` (screenshots in `tools/responsive-check/shots/`)

### A9. Automated backend tests

```bash
cd D:\Backups\jewelryhub
npm test
```

- [ ] Result: **66 passed**

---

## Part B — Live checks (after deployment)

These **cannot be fully tested locally**. Run them after deploying to Vercel / Render / Supabase / R2 (see `docs/deployment.md`).

### B1. Infrastructure
- [ ] `https://api.<your-domain>/api/health` → `ok`, database `ok`
- [ ] Render build ran `prisma migrate deploy` without errors
- [ ] All URLs use **HTTPS** (padlock in browser)
- [ ] After 15+ min idle on Render free: first request is slow (~1 min) – note this before a sales demo, or use a paid instance

### B2. Login & cookies in production
- [ ] Admin login works on `https://admin.<domain>` (cookies via `/api` proxy rewrite in `vercel.json`)
- [ ] Refresh the page after login → still logged in
- [ ] Wait 15+ minutes, click something → session refreshes automatically (no logout)
- [ ] Logout → cannot go back into admin

### B3. Cloudflare R2 images (**not yet tested by me**)
- [ ] Bucket CORS set (see deployment guide)
- [ ] Upload product image from admin → appears on storefront
- [ ] Image URL starts with your R2 public domain (not localhost)
- [ ] Thumbnail created (`/thumbs/` in URL)
- [ ] Delete image → file removed from R2 bucket, storage usage decreases
- [ ] Upload MP4 video (Professional/Premium plan) → plays on product page
- [ ] Catalogue PDF export includes images from R2

### B4. Real custom domain (**not yet tested by me**)
Use a domain you own (e.g. a test subdomain `shop.yourdomain.com`):
1. [ ] Admin → Domains → Add domain → setup screen shows TXT + routing records
2. [ ] Add the TXT record at your DNS provider → click **Verify** → status **Verified** (may take minutes to hours)
3. [ ] Click **Connect** → routing record values shown (from Vercel, not hard-coded)
4. [ ] Add the A/CNAME record → **Check status** → **SSL pending** → **Active**
5. [ ] Open `https://shop.yourdomain.com` → correct wholesaler store, correct logo, branch dropdown works
6. [ ] Wrong TXT value → status "Verification failed" with clear message
7. [ ] Add a second domain → set primary → secondary domain redirects to primary
8. [ ] `www.` version redirects to root domain (for root domains)
9. [ ] Unknown domain pointed at the app → "This website is not set up" page
10. [ ] Page source shows canonical URL = primary domain

### B5. SEO in production
- [ ] `https://<store-domain>/sitemap.xml` lists products
- [ ] `https://<store-domain>/robots.txt` exists
- [ ] Share a product link on WhatsApp → preview shows product image + title (Open Graph)
- [ ] Google Rich Results Test on a product page → Product structured data valid
- [ ] Admin pages are **not** indexed (admin is a separate app; check no admin URLs in sitemap)

### B6. WhatsApp on real phones
- [ ] Mobile: Send enquiry → WhatsApp app opens with message pre-filled
- [ ] Desktop: opens WhatsApp Web
- [ ] Message reaches the **selected branch's** real number (replace demo numbers with real ones first)

### B7. Real devices
- [ ] Android Chrome, iPhone Safari, iPad, laptop – storefront + branch dropdown + gallery
- [ ] Admin usable on tablet

### B8. Security checks
- [ ] Rate limiting: 25+ fast failed logins → "Too many attempts"
- [ ] `.env` secrets not visible anywhere in browser (View Source / Network tab)
- [ ] Set `STOREFRONT_PROXY_SECRET` (same value on backend + storefront) so enquiry rate-limit works per customer
- [ ] `ALLOW_LOCAL_DEMO_DOMAINS=false` in production

---

## Part C — Pending / not done yet

| # | Item | Status | What to do |
|---|---|---|---|
| 1 | Deployment to Vercel / Render / Supabase / R2 | Not done | Needs your accounts; follow `docs/deployment.md` |
| 2 | Cloudflare R2 storage | Code written, **not tested with real bucket** | Run Part B3 |
| 3 | Real domain verification + Vercel API connect | Code written, tested with mocks only | Run Part B4 |
| 4 | Password reset email | Only printed in API console (no email service) | Connect an email provider (e.g. Resend / SES / SMTP) |
| 5 | Razorpay payments | Not in MVP (as per spec) | Payments recorded manually by Super Admin for now |
| 6 | Automated tests for admin + storefront | Not written | Only builds + scripted browser checks done |
| 7 | Annual subscription self-service / upgrade button for wholesalers | Upgrade is "Contact us" | Super Admin assigns plan |
| 8 | Real product photos | Demo uses drawn illustrations | Upload real photos for a real wholesaler |
| 9 | Demo phone numbers | Placeholders `+91 90000 000xx` | Replace with real WhatsApp numbers before showing customers |
| 10 | Dashboard stock bar showed "206 units /" and a red bar | **Fixed** | — |
| 11 | Git commit | Nothing committed | Commit when you are ready |
| 12 | Backups | Documented only | Set up scheduled `pg_dump` + R2 sync after going live |

---

## Reporting a problem

When something fails, note:
1. Page URL
2. Which user you logged in as
3. Steps you did
4. What you saw (screenshot) vs. what was expected
5. Any red error message (or browser Console → Errors)
