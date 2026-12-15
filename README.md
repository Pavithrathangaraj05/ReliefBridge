# ReliefBridge — Institution-Managed Disaster Relief Coordination & Public Transparency Platform

> **Assessment Prototype Notice:** ReliefBridge is an academic/assessment MERN application operated by the fictional **District Relief Coordination Office**. All seeded incidents, resource offers, volunteer profiles, and Razorpay Test Mode campaigns/transactions are simulated for demonstration purposes.

---

## 1. Problem Statement & Core Principle

During disaster response, public aid offers, urgent camp needs, and volunteer registrations arrive across fragmented channels without verification or inventory accountability. ReliefBridge provides a single **public contribution portal** paired with a **protected institutional admin console**:

`Public Contribution (OTP Verified) -> Institutional Review & Verification -> Rule-Based Resource Matching -> Atomic Allocation -> Dispatch & Receipt Confirmation -> Public Transparency`

Physical resource contributions (food, water, medical, shelter) and monetary donations (Razorpay Test Mode) are intentionally separated into distinct workflows and MongoDB collections.

---

## 2. Key Features

### Public Portal
- **Home & Incidents Directory**: View active simulated incidents, severity, affected districts, Leaflet geographic map, and live public-safe fulfilment metrics.
- **Need Reporting (`/report-need`)**: Submit camp/community needs with React Hook Form + Zod validation, optional magic-byte-verified evidence uploads (JPEG/PNG/WebP/PDF), and purpose-bound 6-digit OTP verification.
- **Resource Contributions (`/contribute-resources`)**: Suppliers and NGOs can offer stock for a specific incident or general pool without entering any payment flow.
- **Volunteer Registration (`/volunteer`)**: Register skills, service area, and availability with OTP verification.
- **Monetary Donations (`/donate`)**: Test-mode campaign contributions with Razorpay order creation, server-side HMAC-SHA256 signature verification, idempotent webhook processing, and receipt lookup.
- **Track Submission (`/track`)**: Fresh OTP-protected status timeline showing review notes, allocations, and delivery confirmation without exposing other contributors' PII.
- **Public Transparency Dashboard (`/transparency`)**: Aggregated fulfilment charts (Recharts), current verified shortages, anonymized allocation/delivery progress, verified timeline, and public correction reporting.

### Protected Institutional Admin Console (`/admin`)
- **2-Step MFA Login**: Email + bcrypt password check followed by Email OTP MFA and revocable JWT/refresh sessions.
- **Verification Queue**: Filter by type, status, duplicate flags, and public corrections; approve/reject/request clarification, mark outdated, merge duplicates, or bulk-review. Approving promotes submissions atomically into `Need`, `Resource` (+ `Provider`), or `Volunteer` records.
- **Resource Inventory & Shortages**: Live stock accounting (`available = verified - reserved - allocated`), manual audited stock adjustments, expiring stock monitor, and net category shortages.
- **Rule-Based Matching Engine**: Calculates recommendations using `S = 0.40U + 0.30D + 0.20Q + 0.10F` (urgency, Haversine distance proximity, quantity suitability, freshness/transport).
- **Concurrency-Safe Allocations**: Uses MongoDB transactions (on replica sets) plus atomic conditional `findOneAndUpdate` `$expr` stock guards to prevent double allocation or negative stock.
- **Delivery & Receipt Tracking**: Dispatch tracking, partial/full delivery confirmation, automatic recalculation of `outstandingQuantity`, and notifications.
- **Donations, Campaigns, CSV Reports & Audit Logs**: Export incident, resource, and fulfilment reports as CSV and inspect immutable audit logs.

---

## 3. Tech Stack

- **Frontend**: React 18, Vite, Material UI (MUI v6), React Router v6, Axios, React Hook Form + Zod, Recharts, Leaflet (`react-leaflet`)
- **Backend**: Node.js, Express.js, Mongoose, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `multer`, `nodemailer`, `razorpay`
- **Database**: MongoDB 8.0 (supports both Replica Set transactions and standalone atomic conditional updates)
- **Testing**: Jest + Supertest + `mongodb-memory-server` (`MongoMemoryReplSet`), Vitest + React Testing Library

---

## 4. Architecture & Directory Structure

```text
Frigga/
├── client/                     # React + Vite + Material UI frontend
│   └── src/
│       ├── app/                # Theme, providers, router, App
│       ├── components/         # Layouts, StatusChip, OtpVerificationStep, IncidentMap
│       ├── hooks/              # Auth context & hooks
│       ├── pages/
│       │   ├── public/         # Home, Incidents, Need/Resource/Volunteer/Donate/Track/Transparency
│       │   └── admin/          # Overview, Incidents, ReviewQueue, Inventory, Matching, Allocations, Deliveries, Donations, Analytics, AuditLogs, Settings
│       ├── services/           # Axios API client (with token refresh), auth & payment services
│       └── test/               # Vitest + React Testing Library tests
├── server/                     # Modular Node.js + Express backend
│   ├── src/
│   │   ├── config/             # env, MongoDB + runInTransaction, Razorpay adapter, Multer/Cloudinary storage
│   │   ├── middleware/         # JWT auth, admin role, OTP token guard, Zod validation, rate limits, errors
│   │   ├── modules/            # auth, otp, incidents, submissions, needs, resources, matching, allocations, deliveries, campaigns, donations, notifications, analytics, audit
│   │   ├── seed/               # Demo data seeder (District Relief Coordination Office)
│   │   └── utils/              # ApiError, ApiResponse, pagination, shortage math, Haversine geo, sanitization
│   └── tests/                  # Jest + Supertest + MongoMemoryReplSet E2E suite
└── docs/
    └── ReliefBridge.postman_collection.json
```

---

## 5. Database Collections (`MongoDB / Mongoose`)

1. `admins` — Institutional administrator accounts & MFA settings
2. `adminSessions` — Refresh token hashes & session revocation tracking (TTL indexed)
3. `otpVerifications` — SHA-256 HMAC-hashed 6-digit OTPs, attempt counts, purpose binding, and TTL index on `expiresAt`
4. `incidents` — Disaster incidents with GeoJSON `2dsphere` index
5. `submissions` — Unified public intake (`NEED`, `RESOURCE`, `GROUND_REPORT`, `VOLUNTEER`), evidence metadata, duplicate flags, and correction reports
6. `needs` — Verified relief requirements with derived `outstandingQuantity` and `unallocatedQuantity`
7. `providers` — Contributor/NGO organization verification records
8. `resources` — Verified physical stock (`verifiedQuantity`, `reservedQuantity`, `allocatedQuantity`, `dispatchedQuantity`, `receivedQuantity`) + immutable `stockMovements` ledger
9. `volunteers` — Verified volunteer profiles & incident/delivery assignments
10. `allocations` — Links verified `Need` and `Resource` with status lifecycle (`PROPOSED` -> `APPROVED` -> `DISPATCHED` -> `PARTIAL_DELIVERY` / `DELIVERED`)
11. `deliveries` — Dispatch/receipt quantities, confirmation details, and evidence URLs
12. `campaigns` — Simulated test-mode fundraising campaigns
13. `donations` — Test-mode Razorpay orders, payment status, receipts, and `webhookEventsProcessed` idempotency keys
14. `auditLogs` — Immutable actor/action/before/after history
15. `notifications` — Email/SMS dispatch records and dev-adapter delivery logs

---

## 6. Installation & Running Locally

### Prerequisites
- Node.js `>= 20`
- MongoDB `>= 7.0` running locally (`mongodb://127.0.0.1:27017/reliefbridge`) or MongoDB Atlas URI

### 1. Configure Environment
Copy `.env.example` to `server/.env` and verify values:
```bash
cp .env.example server/.env
```
Key variables in `server/.env`:
- `MONGODB_URI=mongodb://127.0.0.1:27017/reliefbridge`
- `JWT_SECRET`, `JWT_REFRESH_SECRET`, `OTP_TOKEN_SECRET`
- `ADMIN_EMAIL=admin@reliefbridge.demo.org`
- `ADMIN_PASSWORD=ReliefAdmin@2026!`
- `DEV_EXPOSE_OTP=true` (exposes dev-adapter OTPs in non-production responses when SMTP `EMAIL_HOST` is blank)

### 2. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 3. Seed Simulated Demo Data
```bash
cd server
npm run seed
```
Demo Admin Login:
- **Email:** `admin@reliefbridge.demo.org`
- **Password:** `ReliefAdmin@2026!`
- **MFA OTP:** Displayed as a clickable Dev Adapter chip when `EMAIL_HOST` is not configured (or sent via configured SMTP).

### 4. Run Backend & Frontend
```bash
# Terminal 1 (Backend on http://localhost:5000)
cd server
npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd client
npm run dev
```

---

## 7. Automated Testing

### Backend Integration & Security Suite (`Jest + Supertest + MongoMemoryReplSet`)
```bash
cd server
npm test
```
Tests cover:
- Unauthorized admin route blocking (`401`) & invalid password rejection (`401`)
- Admin MFA login flow & JWT issuance
- OTP hashing (no plaintext in MongoDB), attempt counting, expiry rejection, purpose binding, and single-use consumption
- Input validation (e.g., negative quantity rejection) & duplicate submission flagging
- Submission review promoting records into `Need` and `Resource`
- Rule-based matching engine (`sort=distance`) & over-allocation prevention (including concurrent competing `Promise.all` requests)
- Dispatch & partial receipt recalculating remaining shortages & updating the public dashboard
- Razorpay Test Mode: invalid signature rejection, failed webhook exclusion from totals, idempotent duplicate webhook handling, and captured receipt generation

### Frontend Component & Form Tests (`Vitest + React Testing Library`)
```bash
cd client
npm test
npm run build
```

---

## 8. Known Limitations & Test Adapters

1. **Email / SMS OTP**: When `EMAIL_HOST` / `EMAIL_USER` / `EMAIL_PASSWORD` are unset, `notification.service.js` uses a clearly labeled development adapter that logs messages to the `notifications` collection and returns `devOtp` in non-production responses. Production SMS gateway integration is deferred.
2. **Razorpay Test Mode**: When `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are unset, `config/razorpay.js` uses a simulated test adapter to create `PENDING` orders and verify HMAC-SHA256 checkout/webhook signatures without collecting real funds.
3. **Evidence Storage**: Falls back to local `server/uploads/` with magic-byte validation and admin-authenticated retrieval (`/api/v1/evidence/:filename`) when Cloudinary credentials are not set.

---

## 9. API Overview (`/api/v1`)

See `docs/ReliefBridge.postman_collection.json` for a ready-to-import Postman collection covering public, OTP, submission, admin, matching, allocation, delivery, donation, and analytics endpoints.
