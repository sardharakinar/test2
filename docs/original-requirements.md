# Original requirements

The two prompts that defined JewelleryHub, kept here verbatim for future reference.

---

# PART 1 — MASTER PROJECT PROMPT: JEWELLERYHUB MULTI-TENANT SAAS

Act as a Senior SaaS Architect, Full-Stack Developer, UI/UX Designer, Database Architect, Security Engineer and DevOps Engineer.

Build a professional, production-oriented multi-tenant SaaS platform named **JewelleryHub**, specially designed for jewellery wholesalers.

The main business objective is to provide each jewellery wholesaler with:
1. Their own branded jewellery website.
2. Their own admin panel access.
3. Multiple physical branch management.
4. Product, image, video, catalogue and stock management.
5. Customer and retailer enquiries through WhatsApp.

I currently have zero wholesalers. First, I want a polished working demo to show potential wholesalers. Later, I want to onboard 1, 5, 50, 500 or more wholesalers without rebuilding the entire system.

Do not create just a UI prototype. Build actual connected frontend applications, backend APIs and database functionality.

---

## PHASE 0 — UNDERSTAND THE PROJECT

Before writing code:

1. Inspect the existing project workspace and its folder structure.
2. Identify existing applications, dependencies and working functionality.
3. Do not delete or replace existing working code without understanding it.
4. Prepare the proposed architecture.
5. Identify database relationships and tenant-isolation requirements.
6. Create an implementation checklist.
7. Implement the project phase by phase.

If the workspace is empty, create a clean project structure.

Do not stop after creating a plan. Begin implementation once the architecture is established.

## 1. REQUIRED TECHNOLOGY STACK

Use exactly the following primary technologies.

### A. Customer-facing frontend
- Next.js
- React
- TypeScript
- Tailwind CSS
- Server-side rendering where useful
- SEO-friendly routing and metadata

### B. Admin application
- Angular
- TypeScript
- Angular Reactive Forms
- Angular Router
- RxJS
- Angular Material or a consistent reusable component system

Use ONE Angular application with two distinct areas:
- Super Admin
- Wholesaler Admin

### C. Backend
- Node.js
- Express.js
- TypeScript
- REST APIs
- Prisma ORM
- Proper request validation and error handling

IMPORTANT:
Do NOT use NestJS.
Use Node.js with Express.js.

### D. Database
- PostgreSQL
- Prisma
- Database migrations
- Foreign keys
- Indexes
- Transactions
- Tenant ownership relationships

### E. File storage
- Cloudflare R2 for product images, videos and PDF catalogues.
- Use the S3-compatible API through the backend.
- Store media metadata and file keys in PostgreSQL.
- Keep storage credentials private.

### F. Deployment preference

Initial demo:
- Next.js: Vercel
- Angular: Vercel
- Node.js + Express: Render
- PostgreSQL: Supabase
- Images, videos and PDFs: Cloudflare R2

Prefer free or low-cost options during development.

Before deployment, verify the current terms, usage limits, inactivity behaviour and commercial restrictions of each hosting provider. Do not assume free plans are suitable for a commercial production launch.

Create deployment configurations that allow providers to be changed later.

---

## 2. CORE SAAS ARCHITECTURE

JewelleryHub is a multi-tenant SaaS.

Multiple jewellery wholesalers must use the same shared platform.

Example:

Platform owner:
JewelleryHub

Wholesalers:
1. Surana Jewellery
2. ABC Jewellers
3. Royal Diamonds
4. Shree Jewellery

Every wholesaler must have separate:
- Business information
- Branding
- Products
- Categories
- Product variants
- Prices
- Inventory
- Branches
- Staff accounts
- Enquiries
- Catalogues
- Media files
- Subscription plan
- Usage limits
- Custom domain

Do not create a separate backend, database or codebase for every wholesaler.

Use one shared application with secure tenant isolation.

### Tenant identification

Production examples:

- surana.com
- abcjewellers.com
- royaldiamonds.com

Admin:
- admin.jewelryhub.com

Backend:
- api.jewelryhub.com

Marketing website:
- jewelryhub.com

The Next.js storefront must resolve the incoming verified hostname to the correct wholesaler using the tenant domain registry in PostgreSQL.

For local development and demo, support routes such as:

- localhost:3000/store/surana
- localhost:3000/store/abc-jewellers

Never trust an arbitrary frontend tenant ID for authorization.

---

## 3. CUSTOMER-FACING NEXT.JS APPLICATION

Build two experiences within the Next.js application.

### A. JewelleryHub marketing website

Main URL:
jewelryhub.com

Purpose:
Attract jewellery wholesalers and convert them into SaaS customers.

Create these pages:

1. Home
2. Features
3. How It Works
4. Pricing
5. About Us
6. Contact Us
7. Book a Demo
8. Login
9. Demo Store

#### Homepage

Create a premium professional hero section.

Suggested headline:

"Your Jewellery Business. Your Brand. Your Website."

Supporting description:

"Create your own jewellery website, manage your products and branches, and make it easier for retailers to explore your collection."

CTA:
- Book a Demo
- Explore Demo Store

Include sections for:
- Jewellery business website
- Product management
- Multiple branch management
- Online product catalogue
- WhatsApp enquiries
- Inventory management
- Pricing plans
- Frequently asked questions

Do not show fake customer statistics or fabricated testimonials.

### B. Wholesaler storefront

Example:
surana.com

Every wholesaler should get a branded storefront using the same Next.js application.

#### Header

Include:
- Wholesaler logo
- Business name
- Navigation
- Product categories
- Search
- Branch dropdown
- Contact information
- Enquiry cart

#### Product catalogue

Display:
- Product images
- Product name
- Product code
- Price
- Product category
- Availability
- Variant selection
- View Details button
- Add to Enquiry button

#### Search and filtering

Implement:
- Product search
- Category filtering
- Price filtering
- Availability filtering
- Sorting
- Pagination

#### Product details

Show:
- Product image gallery
- Product title
- Product code
- Description
- Price
- Variants
- Available stock for the selected branch
- Product specifications
- WhatsApp enquiry option

#### Product variants

Support configurable attributes such as:
- Size
- Colour
- Purity
- Material
- Length
- Weight
- Diamond quality

Different variants may have separate:
- SKU
- Price
- Stock
- Image

Unavailable combinations should be disabled.

Support products without variants.

#### Enquiry cart

Customers should be able to:
- Select multiple products.
- Select product variants.
- Change quantities.
- Remove products.
- Select a branch.
- Send the enquiry through WhatsApp.

Generate a readable WhatsApp message containing:
- Wholesaler name
- Selected branch
- Product names
- Product codes
- Selected variants
- Quantities
- Price information when available

Do not automatically place orders or process payments.

---

## 4. MOST IMPORTANT: MULTIPLE BRANCH MANAGEMENT

One wholesaler may own multiple physical branches.

Example:

Wholesaler: Surana Jewellery

Branches:
1. Surat Branch
2. Mumbai Branch
3. Ahmedabad Branch
4. Rajkot Branch

All branches belong to ONE wholesaler tenant.

Do not create a separate tenant for every branch.

### A. Branch management

The wholesaler owner must be able to:
- Create branches.
- Edit branches.
- Activate/deactivate branches.
- Set primary branch.
- Configure branch address.
- Configure branch phone number.
- Configure branch WhatsApp number.
- Configure branch email.
- Configure opening hours.
- Add branch managers.
- Assign staff to branches.
- View branch-wise reports.
- View consolidated reports.

Each branch must have its own unique ID.

### B. Mandatory frontend branch dropdown

This is a critical customer-facing feature.

Display a branch selection dropdown in the Next.js website header.

Example:

Select Your Branch:

- Surat Branch
- Mumbai Branch
- Ahmedabad Branch
- Rajkot Branch

Make this dropdown:
- Visually clear.
- Responsive.
- Mobile-friendly.
- Easy to use.
- Consistent with the jewellery website design.

Show the selected branch name in the header.

Initially select the wholesaler's configured primary branch.

### C. Branch-based product filtering

When the customer selects Surat Branch:

Show products published and available for Surat.

Example:

Product: Diamond Ring

| Branch | Stock |
|---|---:|
| Surat | 50 |
| Mumbai | 25 |
| Ahmedabad | 10 |
| Rajkot | 15 |

If Surat is selected, show Surat inventory only.

If Mumbai is selected, show Mumbai inventory only.

Do not combine stock from all branches and show it as stock at one branch.

Product availability should also respect branch-specific product visibility settings.

Branch-specific prices must be supported.

If a branch does not have an overridden price, use the product's configured central price.

### D. Branch selector behaviour

When customers change branches:
- Update product inventory.
- Update branch-specific prices.
- Update product availability.
- Update branch contact information.
- Preserve the selection when browsing categories.
- Preserve the selection when opening product detail pages.
- Preserve the selection when using search and filters.
- Preserve the selection in the enquiry cart.

Use URL-based branch identification, such as a validated branch slug or query parameter.

Invalid branch selections must be handled gracefully.

Only show active branches belonging to the current wholesaler.

Do not allow users to change the URL to access another wholesaler's branch.

### E. Branch-wise product details

On the product detail page, show:

- Selected branch
- Available quantity or availability status according to the wholesaler's display settings
- Applicable price
- Selected variant
- Branch address
- Branch contact details
- Branch WhatsApp number

If a product or variant is out of stock at the selected branch, display the correct status.

### F. Branch-wise WhatsApp enquiries

Send enquiries to the selected branch's WhatsApp contact number.

WhatsApp message example:

```
Hello Surana Jewellery,

I am interested in the following products.

Branch: Surat Branch

Product: Diamond Ring
Code: RING001
Variant: Size 8
Quantity: 2

Please share availability and further details.
```

Ensure that switching branches changes the target WhatsApp number where configured.

---

## 5. ANGULAR ADMIN APPLICATION

Create one shared Angular application with separate role-based sections.

Main address:
admin.jewelryhub.com

### A. Authentication pages

Build:
- Login
- Logout
- Forgot Password
- Reset Password

Support:
- Super Admin login
- Wholesaler Owner login
- Central Admin login
- Branch Manager login
- Branch Staff login

### B. Super Admin Dashboard

Display:
- Total wholesalers
- Active wholesalers
- Inactive wholesalers
- Total branches
- Subscription revenue when payment data is available
- Plan distribution
- New registrations
- Media usage
- Platform activity

### C. Wholesaler management

Super Admin can:
- Create wholesalers.
- Edit wholesalers.
- View wholesaler details.
- Activate/suspend wholesalers.
- Assign subscription plans.
- Configure custom domains.
- Verify domains.
- View total branch count.
- View product count.
- View media usage.
- View subscription status.

### D. Plan management

Super Admin can:
- Create plans.
- Edit plans.
- Change plan price.
- Change product limit.
- Change branch limit.
- Change staff limit.
- Change storage limit.
- Enable or disable features.
- Assign plans to tenants.
- Set subscription expiry.

All plan limits must be dynamic and database-driven.

### E. Wholesaler Admin Dashboard

Display:
- Total products
- Active products
- Inactive products
- Total branches
- Branch stock overview
- Total enquiries
- Recent enquiries
- Media storage usage
- Subscription information

### F. Product management

Provide:
- Product listing
- Product creation
- Product editing
- Product deletion
- Product publishing
- Categories
- Product variants
- Product specifications
- Product image gallery
- Product video upload
- Stock management
- Excel import/export

Support bulk operations where appropriate.

### G. Branch management

Provide:
- Branch listing
- Create branch
- Edit branch
- Activate/deactivate branch
- Branch manager assignment
- Staff assignment
- Branch-specific inventory
- Branch-specific product visibility
- Branch-specific pricing
- Branch reports

### H. Inventory management

Inventory must work at branch and variant level.

Implement:
- Stock increase
- Stock decrease
- Stock adjustment
- Stock history
- Low-stock alerts
- Branch-wise stock
- Stock transfers
- Transfer requests
- Transfer approval

Use database transactions for stock transfers.

Example:

Surat Branch:
Transfer 10 Diamond Rings to Mumbai Branch.

Expected result:
- Surat stock decreases by 10.
- Mumbai stock increases by 10.
- A transfer record is created.
- Both branches' stock histories are updated.

Do not allow negative stock unless explicitly configured by an authorized user.

### I. Catalogue management

The wholesaler can:
- Create catalogues.
- Edit existing catalogues.
- Add selected products.
- Remove products.
- Upload catalogue cover images.
- Configure catalogue description.
- Share catalogue URLs.
- Export PDF catalogues.
- Share catalogue links through WhatsApp.

Allow old catalogues to be reused and shared again.

### J. Enquiry management

Display:
- Customer name
- Phone
- Selected branch
- Products
- Variants
- Quantities
- Date
- Enquiry status

Allow statuses such as:
- New
- Contacted
- In Progress
- Converted
- Closed

### K. Staff management

Wholesaler owner can:
- Add staff.
- Edit staff.
- Deactivate staff.
- Assign branches.
- Configure permissions.

---

## 6. ROLE-BASED ACCESS CONTROL

Implement the following roles.

1. Super Admin:
   Platform-wide authorized access.

2. Wholesaler Owner:
   All branches, products, staff, enquiries and business settings belonging to their tenant.

3. Central Admin:
   Authorized central business operations.

4. Branch Manager:
   Only assigned branch operations.

5. Branch Staff:
   Only explicitly permitted branch operations.

Permissions must be enforced in Node.js backend APIs.

Angular route guards are not sufficient security.

Never allow a branch manager to access another tenant's records by changing IDs in API requests.

---

## 7. SUBSCRIPTION AND PRICING MODULE

Create three initial configurable plans.

### Starter — ₹1,999/month
- 500 products
- 1 branch
- 1 staff account
- 10 GB media storage
- Basic catalogue
- WhatsApp enquiries

### Professional — ₹2,999/month
- 2,000 products
- 3 branches
- 3 staff accounts
- 25 GB media storage
- Product variants
- Excel import/export
- Catalogue management
- Enquiry management

### Premium — ₹4,999/month
- 10,000 products
- 10 branches
- 10 staff accounts
- 100 GB media storage
- Advanced analytics
- Priority support
- Advanced inventory features

These are initial suggested limits, not hard-coded permanent values.

Super Admin must be able to modify prices and limits from Angular.

Implement:
- Monthly subscriptions.
- Annual subscriptions as a future option.
- Manual plan assignment.
- Subscription start date.
- Subscription end date.
- Active, expired, suspended and cancelled statuses.
- Plan upgrade/downgrade.
- Usage limits.
- Payment history.

Do not integrate a paid gateway in the first MVP.

Prepare an integration structure for a future Razorpay subscription/payment integration.

### Plan enforcement

Backend must check:
- Product limit.
- Branch limit.
- Staff limit.
- Media storage limit.
- Feature permissions.

When users reach limits:
- Show clear messages.
- Offer an upgrade path.
- Preserve existing data.
- Do not silently delete existing products or branches.

---

## 8. MEDIA STORAGE — CLOUDFLARE R2

Each wholesaler uploads approximately 20–50 product images total per day, with occasional videos and PDFs.

Implement media handling using Cloudflare R2.

Support:
- JPEG
- PNG
- WebP
- AVIF where supported
- MP4 videos
- PDF catalogues

### Upload workflow

1. Angular requests an upload authorization from the Node.js API.
2. Backend verifies authentication, tenant, role and storage quota.
3. Backend generates a secure short-lived upload URL.
4. Angular uploads directly to R2.
5. Backend verifies the uploaded object where needed.
6. Save metadata in PostgreSQL.

Store:
- Tenant ID
- Product ID
- Branch ID where relevant
- File key
- File type
- File size
- Upload timestamp
- Sort order
- Display status

Do not put Cloudflare secrets in Angular or browser-side JavaScript.

Create tenant-specific storage prefixes.

Example:

```
tenants/{tenantId}/products/{productId}/images/
tenants/{tenantId}/products/{productId}/videos/
tenants/{tenantId}/catalogues/
```

### Media performance

- Compress product images where appropriate.
- Generate thumbnails.
- Use responsive image sizes.
- Lazy-load gallery images.
- Preserve the original image when needed.
- Avoid loading every large image on listing pages.
- Validate file size and MIME type.
- Enforce storage quotas in the backend.

Keep image/video transformation services optional so the platform can start without extra paid services.

---

## 9. DATABASE DESIGN — POSTGRESQL

Use Prisma and create proper relationships.

Create the following tables or well-structured equivalent models:

### Tenant and authentication
- tenants
- tenant_domains
- users
- tenant_memberships
- user_branch_assignments
- roles
- permissions
- audit_logs

### Branch management
- branches
- branch_settings

### Products
- categories
- products
- product_variants
- product_media
- branch_product_settings
- branch_inventory
- branch_price_overrides
- stock_transactions
- stock_transfers
- stock_transfer_items

### Catalogue
- catalogues
- catalogue_products

### Enquiries
- enquiries
- enquiry_items

### Subscription
- plans
- plan_features
- tenant_subscriptions
- subscription_payments
- usage_records

### Important database rules

- Every business-specific record must have correct tenant ownership.
- Every branch must belong to one tenant.
- Products belong to the wholesaler's central catalogue.
- Branch-specific inventory must be separate.
- Inventory must be tracked per product variant and branch.
- Price overrides must be optional.
- Staff assignments must be validated against tenant and branch ownership.
- Enquiries must preserve their selected branch.
- Use foreign keys and indexes.
- Use transactions for multi-record operations.
- Prevent duplicate records where unique constraints are appropriate.

Use an explicit default variant for products without configurable variants if that makes stock handling consistent.

Do not create duplicate product records for each branch.

---

## 10. NODE.JS + EXPRESS BACKEND

Use Node.js, Express.js and TypeScript.

Do NOT use NestJS.

Create a modular backend structure.

Example:

```
backend/
  src/
    config/
    routes/
    controllers/
    services/
    middleware/
    validators/
    repositories/
    utils/
    integrations/
      cloudflare-r2/
      whatsapp/
    prisma/
    app.ts
    server.ts
```

Use:
- Express Router
- Centralized error handling
- Request validation
- Authentication middleware
- Role permissions middleware
- Tenant resolution middleware
- Branch access middleware
- Rate limiting
- Request logging
- Swagger documentation

Use a clean controller/service/repository separation without adding unnecessary complexity.

### APIs

Create REST APIs for:

Authentication:
- Register/invite user
- Login
- Logout
- Current user profile
- Refresh or session handling
- Password reset

Tenants:
- Tenant details
- Tenant profile
- Tenant settings

Domains:
- Domain mapping
- Domain verification
- Domain status

Branches:
- Create branch
- Update branch
- List branches
- Branch detail
- Deactivate branch

Products:
- Create product
- Update product
- Delete product
- Publish/unpublish
- List products
- Product details
- Categories
- Variants

Inventory:
- Branch inventory
- Update stock
- Stock history
- Low-stock report
- Stock transfers

Pricing:
- Central prices
- Branch price overrides

Media:
- Generate upload authorization
- Confirm upload
- List media
- Delete media
- Track media usage

Catalogues:
- Create
- Edit
- Add products
- Remove products
- Share
- Export PDF

Enquiries:
- Create
- List
- View
- Update status

Subscriptions:
- List plans
- Assign plan
- Change plan
- View usage
- Payment history

Storefront public APIs:
- Store information
- Store branches
- Branch-specific products
- Categories
- Product details
- Branch inventory status
- Branch-specific price
- Catalogue data

### Security rules

Use:
- Password hashing
- Secure HTTP-only cookies or a properly implemented secure token strategy
- Session expiry
- Restricted CORS
- Input validation
- Rate limiting
- Request authorization
- Ownership checks
- Safe file upload handling
- Environment variables

Do not expose password hashes, session secrets or provider credentials.

Do not trust tenantId or branchId from frontend requests without verifying ownership and access permissions.

---

## 11. BRANCH-AWARE STOREFRONT API

The following functionality is mandatory.

Suggested APIs:

```
GET /api/public/store/:tenantSlug
GET /api/public/store/:tenantSlug/branches
GET /api/public/store/:tenantSlug/products?branchId=:branchId
GET /api/public/store/:tenantSlug/products/:productId?branchId=:branchId
GET /api/public/store/:tenantSlug/categories?branchId=:branchId
GET /api/public/store/:tenantSlug/catalogues?branchId=:branchId
```

The backend must validate that the branch belongs to the resolved tenant.

For authenticated administrative actions, validate the authenticated user's branch permissions.

Never expose unpublished or unauthorized data.

---

## 12. LOGIN AND AUTHENTICATION

Implement two distinct experiences in the same Angular app.

### Super Admin login
- Authorized platform administrator login.
- Cross-tenant management.
- Plan and payment management.

### Wholesaler login
- Wholesaler owner login.
- Central admin login.
- Branch manager login.
- Branch staff login.

After login:
- Check role and permissions.
- Load allowed tenant information.
- Load allowed branches.
- Redirect to the correct dashboard.

Customer account login is optional for the first release.

Customers must be able to browse the storefront and send WhatsApp enquiries without registration.

Implement secure logout and access expiry.

---

## 13. UI/UX DESIGN REQUIREMENTS

Create a premium, modern, luxury jewellery business experience.

### Design direction

Use:
- Elegant ivory backgrounds.
- Dark charcoal text.
- Refined gold accents.
- Premium typography.
- Clean product cards.
- Subtle shadows.
- Consistent spacing.
- Smooth but restrained animations.

Avoid:
- Excessive gold backgrounds.
- Too many gradients.
- Cluttered dashboard layouts.
- Oversized decorative elements.
- Unnecessary animations.

### Centralized theme configuration

This is important.

Create a central design-token configuration for colours, typography, spacing, border radius and common component styles.

For example:

- Primary colour
- Secondary colour
- Accent gold
- Background
- Surface
- Text
- Muted text
- Success
- Warning
- Error

Changing the theme should not require manually editing hundreds of components.

Maintain separate implementation-compatible theme files for Angular and Next.js, using matching tokens.

### Responsive design

Support:
- Desktop
- Laptop
- Tablet
- Mobile

Design the branch dropdown and product galleries especially carefully for mobile users.

---

## 14. DEMO DATA — SURANA JEWELLERY

I currently have zero real wholesalers.

Create one realistic demo tenant.

Business name:
Surana Jewellery

Create four demo branches:

1. Surat Branch
2. Mumbai Branch
3. Ahmedabad Branch
4. Rajkot Branch

Create at least:
- 5 product categories
- 20 sample products
- Multiple product variants
- Branch-specific stock
- Some branch-specific prices
- Demo staff accounts
- Sample enquiries
- Sample catalogues

Make each branch have different stock quantities.

Example:

Diamond Ring:
- Surat: 50
- Mumbai: 25
- Ahmedabad: 10
- Rajkot: 15

Create a working demonstration of:
- Super Admin login.
- Wholesaler Owner login.
- Branch Manager login.
- Product CRUD.
- Branch inventory.
- Branch dropdown in Next.js.
- Branch-specific product listings.
- WhatsApp enquiry generation.
- Catalogue sharing.
- Subscription assignment.

Use locally provided demo product assets or clearly documented placeholder images. Never claim that demo content is a real customer's catalogue.

---

## 15. SEO AND PERFORMANCE

Customer-facing Next.js storefront must support:
- Server-side rendering where appropriate.
- Dynamic page titles.
- Product descriptions.
- Canonical URLs.
- Open Graph metadata.
- Product structured data.
- Sitemap generation.
- Robots.txt.
- Image optimization.
- Lazy loading.
- Responsive image delivery.

Each wholesaler domain must display its own business metadata.

Do not index private admin pages or internal APIs.

Use caching carefully so one tenant's pages or inventory are never served to another tenant.

Branch-specific stock should be fetched or cached using tenant and branch identifiers.

---

## 16. TESTING REQUIREMENTS

Write practical tests.

### Authentication
- Valid login.
- Invalid credentials.
- Session expiry.
- Role permissions.

### Multi-tenancy
- Wholesaler A cannot access Wholesaler B's records.
- Branch staff cannot access an unauthorized branch.
- Super Admin access is restricted to authorized users.

### Product management
- Product creation.
- Product updates.
- Variant creation.
- Image metadata.
- Product publishing.

### Branch behaviour
- Surat dropdown selection.
- Mumbai dropdown selection.
- Branch-specific stock changes.
- Branch-specific price override.
- Out-of-stock status.
- Branch selection preservation across pages.
- Correct branch WhatsApp destination.

### Inventory
- Stock adjustment.
- Stock transfer.
- Insufficient stock protection.
- Transfer history.

### Subscription
- Product limit.
- Branch limit.
- Staff limit.
- Storage quota.
- Upgrade and downgrade behaviour.

### Media
- Secure upload authorization.
- Valid file type.
- File size limit.
- Storage ownership.
- Unauthorized deletion protection.

---

## 17. DEPLOYMENT AND ENVIRONMENT CONFIGURATION

Provide:

### Frontend
- Next.js deployment on Vercel.
- Angular deployment on Vercel.
- Environment variables.
- Domain setup.
- API connection.

### Backend
- Node.js Express deployment on Render.
- Build and start scripts.
- Health-check endpoint.
- Environment variables.
- CORS configuration.
- HTTPS configuration.

### Database
- PostgreSQL connection.
- Prisma migrations.
- Seed commands.
- Backup and restore instructions.

### Media
- R2 bucket configuration.
- S3-compatible credentials.
- Secure upload configuration.
- Public/private media strategy.

Create:
- .env.example
- README.md
- Database setup documentation
- API documentation
- Deployment guide
- Demo login instructions

Never commit actual secrets.

Include a cost note explaining free-tier limitations, sleep behaviour, quotas and commercial-use restrictions. Do not claim free infrastructure is production-ready without checking the relevant provider terms.

---

## 18. PROJECT FOLDER STRUCTURE

Prefer a monorepo for maintainability:

```
jewelryhub/
│
├── apps/
│   ├── storefront/
│   │   └── Next.js application
│   │
│   ├── admin/
│   │   └── Angular application
│   │
│   └── backend/
│       └── Node.js + Express application
│
├── packages/
│   ├── shared-types/
│   └── shared-config/
│
├── docs/
│   ├── architecture.md
│   ├── database.md
│   ├── api.md
│   └── deployment.md
│
├── .env.example
└── README.md
```

The applications must remain independently buildable and deployable.

---

## 19. DEVELOPMENT PHASES

Implement in this order.

PHASE 1 — Project inspection and architecture
- Inspect workspace.
- Establish project structure.
- Document architecture.
- Finalize database entities and relationships.

PHASE 2 — Database and backend foundation
- PostgreSQL.
- Prisma.
- Migrations.
- Seed data.
- Express server.
- Health checks.

PHASE 3 — Authentication and tenant security
- Super Admin.
- Wholesaler users.
- Branch roles.
- Tenant middleware.
- Branch access checks.

PHASE 4 — Super Admin
- Tenant management.
- Domain management.
- Plans.
- Subscriptions.
- Usage overview.

PHASE 5 — Wholesaler Admin
- Dashboard.
- Product management.
- Variant management.
- Branch management.
- Staff management.

PHASE 6 — Inventory
- Branch-wise inventory.
- Stock history.
- Stock transfers.
- Branch-level price overrides.

PHASE 7 — Media
- Cloudflare R2.
- Secure uploads.
- Image management.
- Video management.
- PDF catalogues.

PHASE 8 — Next.js storefront
- Marketing website.
- Tenant-specific storefront.
- Product catalogue.
- Product details.
- Branch selection dropdown.
- Branch-specific products and stock.
- Enquiry cart.
- WhatsApp integration.

PHASE 9 — Catalogue and enquiry management
- Catalogue creation.
- Sharing.
- Enquiry tracking.
- WhatsApp contact routing.

PHASE 10 — Plans and limits
- Configurable plans.
- Subscription assignment.
- Feature permissions.
- Product, branch, staff and media limits.

PHASE 11 — Testing and optimization
- Security tests.
- Tenant isolation.
- Branch behaviour.
- Responsive testing.
- Performance.
- Build verification.

PHASE 12 — Deployment
- Vercel.
- Render.
- Supabase.
- Cloudflare R2.
- Domains and HTTPS.
- Backups and documentation.

---

## 20. IMPORTANT WORKING INSTRUCTIONS FOR CLAUDE

1. Act as a senior software engineer.
2. Inspect all existing code before modifying it.
3. Do not try to create the entire application in one giant file.
4. Do not skip backend implementation.
5. Do not use static arrays as a replacement for real APIs except for clearly documented demo fixtures.
6. Do not hard-code subscription plan limits throughout the application.
7. Do not duplicate the same product for every branch.
8. Do not create separate applications for every wholesaler.
9. Enforce all tenant and branch permissions in the backend.
10. Use TypeScript consistently in all three applications where practical.
11. Use reusable components, services, DTOs and validators.
12. Keep the application runnable after every phase.
13. Provide real error messages, loading states, empty states and successful operations.
14. Never claim a feature is complete unless it works.
15. Never expose secrets in frontend code.
16. Never delete or replace working features without explaining the reason.
17. Run appropriate builds and tests after implementing each phase.
18. Fix errors before moving to the next major phase.
19. Document important architectural decisions.
20. Prioritize a working demo first, but design the foundations so the system can grow to 50+ wholesalers.

### FINAL OBJECTIVE

Deliver a professional JewelleryHub multi-tenant jewellery wholesaler SaaS platform.

Every wholesaler should be able to:

- Have their own branded website.
- Use one central wholesaler admin.
- Manage multiple physical branches.
- Select branches through a storefront dropdown.
- Show products, prices and stock according to the selected branch.
- Manage product images, videos and PDF catalogues.
- Handle retailer enquiries through WhatsApp.
- Control branch-level staff and inventory.
- Use a subscription plan with configurable limits.

I want a polished, working demo for Surana Jewellery first, followed by a scalable architecture for onboarding more wholesalers.

Start by inspecting the existing workspace. Report the current state, propose the first implementation phase, and then begin implementing it. Do not stop after giving architectural advice.

---

# PART 2 — ADDITIONAL CRITICAL MODULE: CUSTOM DOMAIN MANAGEMENT AND DOMAIN-BASED STOREFRONT

Implement a complete custom domain management system for JewelleryHub.

The platform owner (Super Admin) and authorized main wholesaler owner must be able to add and manage website domains.

Every wholesaler can have their own custom domain.

Examples:

- surana.com → Surana Jewellery
- abcjewellers.com → ABC Jewellers
- royaldiamonds.com → Royal Diamonds

All domains must point to the same shared Next.js storefront application.

Do not create a separate Next.js deployment or codebase for every wholesaler.

The Next.js frontend must identify the incoming verified domain and dynamically display the correct wholesaler's information.

## A. Domain Management — Angular Admin

Create a dedicated module:

Domain Management

### Super Admin permissions

Super Admin can:

- View all registered domains.
- Add a domain for any wholesaler.
- Edit domain configuration.
- View domain verification status.
- View DNS configuration instructions.
- Verify domain ownership.
- Set primary domains.
- Activate verified domains.
- Suspend domains.
- Remove domains.
- View domain history and associated tenant.
- Detect duplicate domain registrations.

### Main Wholesaler Owner permissions

The wholesaler owner can:

- Add their own website domain.
- Add more than one domain if allowed by their subscription.
- View DNS setup instructions.
- Copy DNS records.
- Check domain verification status.
- Request verification.
- View connection status.
- Set their primary domain.
- Remove their own domains where permitted.

A wholesaler must never be allowed to manage another wholesaler's domains.

Branch managers and branch staff must not have domain-management permissions unless explicitly authorized.

## B. Add Domain Form

Create a form with:

- Wholesaler selection (Super Admin only).
- Domain name.
- Domain type (root domain or subdomain).
- Primary domain checkbox.
- Domain description (optional).

Example:

Wholesaler: Surana Jewellery
Domain: surana.com
Primary Domain: Yes

Validate domain syntax, duplicate domains, and domain ownership.

Normalize domain names to lowercase and handle trailing dots and www aliases consistently.

## C. Domain Setup and DNS Verification

After a user adds a domain, show a step-by-step domain setup screen.

The application must:

1. Validate the domain format.
2. Check whether another tenant already owns the domain in JewelleryHub.
3. Create a pending domain record.
4. Generate an ownership verification challenge.
5. Display the required DNS verification record.
6. Display the required DNS routing record for the configured hosting provider.
7. Allow the user to copy record names and values.
8. Provide a Verify Domain button.
9. Check DNS records and domain ownership.
10. Connect the verified domain to the shared Next.js deployment.
11. Check domain configuration status and HTTPS readiness.
12. Activate the domain only when all required checks pass.

Use provider-specific configuration through a hosting adapter.

For Vercel deployment, support the appropriate domain registration and verification integration or a documented manual setup flow.

IMPORTANT:

- Never hard-code DNS record values.
- Obtain the required routing and verification values from the hosting provider's current configuration or API.
- A DNS record being present does not by itself prove that the user owns a domain.
- Use an ownership verification challenge.
- Keep hosting provider API credentials on the backend only.
- Do not claim a domain is active merely because a user clicked Verify.
- Handle DNS propagation delays gracefully.
- Show actionable error messages for missing or incorrect DNS records.

## D. Domain Status Management

Support these statuses:

1. Pending Setup
2. Pending Verification
3. Verification Failed
4. Verified
5. Connecting
6. SSL Pending
7. Active
8. Suspended
9. Expired or Unavailable (where applicable)

Display:
- Current status.
- Last verification date.
- DNS verification result.
- Hosting provider connection result.
- HTTPS certificate status.
- Primary domain indicator.

Allow users to retry verification.

## E. Database Design

Create a tenant_domains table with fields such as:

- id
- tenant_id
- hostname
- domain_type
- is_primary
- status
- verification_token or securely stored challenge
- verification_record_name
- verification_record_type
- provider_domain_id
- dns_verified_at
- connected_at
- ssl_status
- last_checked_at
- created_at
- updated_at

Requirements:

- hostname must be globally unique after normalization.
- Every domain must belong to exactly one tenant.
- A tenant should have only one primary domain at a time.
- Do not allow domains belonging to suspended or unverified tenants to serve their storefront.
- Maintain domain-change audit logs.
- Ensure ownership verification cannot be reused by another tenant.

## F. Backend APIs — Node.js + Express

Create the following API endpoints or equivalent REST design:

Admin APIs:

```
POST   /api/admin/tenants/:tenantId/domains
GET    /api/admin/tenants/:tenantId/domains
GET    /api/admin/domains
GET    /api/admin/domains/:domainId
PATCH  /api/admin/domains/:domainId
DELETE /api/admin/domains/:domainId
POST   /api/admin/domains/:domainId/verify
POST   /api/admin/domains/:domainId/connect
POST   /api/admin/domains/:domainId/set-primary
GET    /api/admin/domains/:domainId/status
```

Public storefront domain resolution:

```
GET /api/public/storefront/domain-resolution
```

The backend must resolve the verified incoming hostname to its correct tenant.

All management APIs must validate the authenticated user's role, tenant ownership and permissions.

Never accept a tenant ID from a public request as sufficient proof of access.

Protect against domain takeover and host-header spoofing.

## G. Domain-Based Next.js Storefront Resolution

This is the most important frontend requirement.

Whenever someone opens a storefront, the Next.js application must identify the requested hostname.

Examples:

Customer opens:

https://surana.com

Resolve the domain to Surana Jewellery.

Return and display:

- Surana Jewellery logo.
- Surana Jewellery business name.
- Surana theme and branding.
- Surana categories.
- Surana published products.
- Surana product prices.
- Surana branch list.
- Surana branch-wise stock.
- Surana catalogues.
- Surana WhatsApp contact details.
- Surana SEO metadata.

When someone opens:

https://abcjewellers.com

Display only ABC Jewellers' own information and published products.

Do not show Surana information on ABC Jewellers' website.

The hostname must be resolved from the trusted server request context and checked against the verified active domain registry.

Do not identify tenants using a hard-coded list of domains in the frontend.

Do not rely on client-side tenant selection for security.

Do not trust arbitrary Host or X-Forwarded-Host headers from untrusted sources. Configure trusted proxy behaviour and validate the final hostname against the domain registry.

## H. Domain and Branch Selection Must Work Together

Each wholesaler has a custom domain.

Each wholesaler may also have multiple physical branches.

Example:

Domain:
surana.com

Branches:
- Surat
- Mumbai
- Ahmedabad
- Rajkot

When customers open surana.com:

1. Resolve Surana Jewellery as the tenant.
2. Load only Surana's active branches.
3. Show the branch selection dropdown.
4. Initially select the primary branch.
5. Display products according to the selected branch.
6. Display the correct branch's stock and price.
7. Direct WhatsApp enquiries to the selected branch.

Domain determines the wholesaler.

Branch selection determines the branch-specific catalogue availability, prices, inventory and contact details.

Never confuse a branch with a separate wholesaler tenant.

## I. Domain Error Handling

Create customer-friendly pages for:

- Unknown domain.
- Unverified domain.
- Suspended domain.
- Inactive wholesaler.
- Domain connection pending.
- Wholesaler storefront unavailable.

Do not reveal another tenant's private information in error responses.

## J. SEO and Primary Domain Handling

Support:

- Primary custom domain.
- Optional additional domains.
- Canonical URLs.
- Domain-specific metadata.
- Domain-specific favicon and logo.
- Correct sitemap for each tenant.
- Redirect secondary domains to the primary domain when configured.

Prevent duplicate-indexing problems when multiple domains map to the same storefront.

Ensure HTTPS is enabled before making a domain publicly active.

## K. Demo Requirements

Seed sample domain records:

- surana.demo.local → Surana Jewellery
- abc.demo.local → ABC Jewellers

For local development, support a safe hostname override or local tenant route for testing without public DNS.

The demo must demonstrate:

1. Super Admin creates a tenant.
2. Super Admin adds its domain.
3. Wholesaler Owner can add their own domain.
4. Domain verification flow.
5. DNS setup instructions.
6. Domain status tracking.
7. Activation after verification.
8. Visiting the first domain displays the first wholesaler's products.
9. Visiting another domain displays the other wholesaler's products.
10. Branch dropdown correctly changes branch-specific stock and pricing.

Do not pretend that a local demo domain has real public DNS verification.

## L. Testing Requirements

Write tests for:

- Valid domain creation.
- Invalid domain rejection.
- Duplicate domain rejection.
- Cross-tenant domain access rejection.
- Domain ownership verification.
- Unverified domain blocking.
- Verified active domain resolution.
- Suspended domain blocking.
- Correct tenant-specific branding.
- Correct tenant-specific products.
- Correct branch selection after domain resolution.
- Primary domain redirects.
- Domain takeover prevention.
- DNS failure and retry handling.

Implement domain management as a core feature of the JewelleryHub platform, not as an optional future enhancement.
