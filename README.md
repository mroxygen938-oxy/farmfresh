# FarmFresh — Multi-Vendor Agricultural Marketplace

**Fresh From the Farm. Delivered to You.**

FarmFresh is a full-stack, multi-vendor agricultural marketplace built with Next.js App Router, TypeScript, Tailwind CSS, Auth.js v5, PostgreSQL, and Prisma ORM — preserving the complete **Google Stitch Modern Organic Marketplace** design identity.

---

## Core Architecture & Capabilities

- **Customer Marketplace**: Homepage, Shop Produce (URL-synced search, price, organic, seasonal, farm, and sort filters), Product Details (variants, traceability, reviews), Harvest Categories & Terroir Directory, Farm Directory, Dynamic Farm Storefronts (Follow, Soil Scorecard, reviews), Seasonal Harvest & Brix Calendar, Recipes & Interactive Pantry Matcher Bundle-to-Cart, FAQs & Delivery Zones, About Us, Contact, and Legal pages.
- **Multi-Vendor Cart & 4-Step Checkout**: Basket grouped dynamically per partner farm with free-delivery progress bars, saved-for-later items, farm packing notes, server-validated coupons, reusable cold crate eco-deposit, and atomic multi-farm order splitting (`Order` + per-farm `SellerOrder` + `Delivery` + `Commission` ledger + conditional stock decrement inside Prisma `$transaction`).
- **Role Dashboards (`CUSTOMER`, `FARMER`, `STAFF`, `ADMIN`, `SUPER_ADMIN`)**:
  - **Customer Portal (`/customer`)**: Live order pipelines, weekly/monthly harvest box subscriptions (Pause/Resume/Skip/Cancel/Create), Address CRUD, Wishlist, Followed Farms, Profile & Alerts.
  - **Farmer Portal (`/farmer`)**: Grower onboarding application gate (`/farmer/register`), Produce CRUD + local/cloud file upload, Batch Inventory movement ledger, Suborder Fulfillment Transitions, Recharts revenue chart, Commission splits & Payout requests.
  - **Admin Operations HQ (`/admin`)**: KPI analytics + CSV exports, Farmer KYC verification & document review, Catalog & Category manager, Cold-Chain Fleet Dispatch & Delivery confirmation (releasing farmer funds atomically), Payout Clearinghouse, Coupon CRUD, Review moderation, CMS/Seasonal controls, System Settings, Granular RBAC Permissions Matrix, and SHA-256 Audit Logs.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS + Stitch Design Tokens (`#004c22` Forest Primary, `#006e2f` Fresh Green, Manrope + Inter)
- **Database**: PostgreSQL + Prisma ORM (`prisma/schema.prisma`)
- **Auth**: Auth.js v5 (`next-auth`) with Credentials (`bcryptjs`) + optional Google OAuth + DB Role/Permission checks
- **Storage**: Configurable provider (`STORAGE_PROVIDER="local" | "cloudinary" | "s3"`)
- **Payments**: Provider abstraction (`CASH_ON_DELIVERY` active; `BKASH`, `NAGAD`, `ROCKET`, `CARD` gated cleanly behind merchant env credentials)
- **Testing & Charts**: Vitest, Recharts, Lucide Icons, Zod

---

## Setup & Running Locally

### 1. Install dependencies & configure `.env`

```bash
cp .env.example .env
npm install
```

Ensure `DATABASE_URL` points to a running PostgreSQL 15+ instance (e.g. `postgresql://postgres:postgres@localhost:5432/farmfresh?schema=public`).

### 2. Push schema & seed PostgreSQL

```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

### 3. Run checks & start development server

```bash
npm run typecheck
npm run lint
npm test
npm run dev
```

Open `http://localhost:3000`.

---

## Seeded Development Accounts (`prisma/seed.ts` & `prisma/sample-accounts.ts`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Quick Sample Customer | `customer@test.com` | `Test@1234` |
| Quick Sample Farmer (Approved) | `farmer@test.com` | `Test@1234` |
| Quick Sample Admin | `admin@test.com` | `Test@1234` |
| Super Admin | `admin@farmfresh.com.bd` | `Admin@FarmFresh2025!` |
| Staff Agronomist | `farhana@farmfresh.com.bd` | `Staff@FarmFresh2025!` |
| Staff Finance | `nusrat@farmfresh.com.bd` | `Staff@FarmFresh2025!` |
| Approved Farmer (Green Valley) | `tariqul@farmfresh.com.bd` | `Farmer@FarmFresh2025!` |
| Pending Farmer Application | `joynal@farmfresh.com.bd` | `Farmer@FarmFresh2025!` |
| Customer | `sabera@farmfresh.com.bd` | `Customer@FarmFresh2025!` |

**Sample Coupons**: `HARVEST10` (10% off min ৳ 800), `ORGANIC100` (৳ 100 flat off min ৳ 1,200), `DAWN15` (15% off min ৳ 1,500).
