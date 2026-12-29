# How JewelleryHub works

![JewelleryHub system overview](images/system-overview.png)

## Who uses it

| Person | Opens | Login |
|---|---|---|
| **Retailer / customer** | The wholesaler's website (e.g. goldjewelry.com) | Not needed |
| **Wholesaler team** (Owner, Central Admin, Branch Manager, Staff) | Admin panel, Wholesaler area | Yes. Each role sees different screens, and branch roles see only their branch. |
| **Super Admin** (you, the JewelleryHub owner) | Admin panel, Super Admin area | Yes |

## The two apps

- **Websites (Next.js)**: one app serves the JewelleryHub marketing site and every wholesaler's store.
  - The **domain** decides which wholesaler is shown: goldjewelry.com shows Gold Jewelry, abcjewellers.com shows ABC.
  - The **branch dropdown** decides which branch's stock, prices and WhatsApp number are shown.
- **Admin panel (Angular)**: one app at admin.jewelryhub.com. After login it shows the Wholesaler area or the Super Admin area, depending on who signs in.

## The backend (the brain)

Every request goes through the same checks in order:

1. **Who are you?** Login session.
2. **Which wholesaler?** Taken from your account, never from what the browser sends.
3. **Which branch?** Branch roles can only touch their assigned branches.
4. **Are you allowed?** Role permissions.
5. **Is it within the plan?** Product, branch, staff and storage limits, plus plan features.

If any check fails, the action is refused with a clear message.

## Where things are stored

| Service | Holds |
|---|---|
| PostgreSQL (Supabase) | All data. Every row is tagged with its wholesaler, so data never mixes. |
| Cloudflare R2 | Images, videos and PDFs, in one folder per wholesaler |
| Vercel | Hosting. Connects custom domains and issues HTTPS certificates. |
| WhatsApp | Not stored. The enquiry opens a chat with the selected branch's number. |

## A day in the system

1. **Super Admin** creates "Gold Jewelry", its owner login and its plan.
2. The **Owner** adds branches (Surat, Mumbai, Ahmedabad, Rajkot), products, stock per branch and branch prices.
3. The owner adds **goldjewelry.com**, verifies it with a DNS record, and it goes live with HTTPS.
4. A **retailer** opens goldjewelry.com, selects **Mumbai**, sees Mumbai's stock and price, and adds items to the enquiry list.
5. **Send on WhatsApp** opens a chat with the **Mumbai branch number**. The enquiry also appears in the admin for the Mumbai manager and the owner.

## Related documents

- [Testing checklist](testing-checklist.md): step-by-step checks
- [Architecture](architecture.md): technical design
- [Deployment](deployment.md): going live, with the cost note
- [API](api.md): endpoints
- [Database](database.md): tables and backups

The diagram source is `docs/images/system-overview.svg`. Edit it, then re-export the PNG.
