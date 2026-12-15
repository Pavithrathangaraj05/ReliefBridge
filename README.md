# ReliefBridge — Institution-Managed Disaster Relief Coordination & Public Transparency Platform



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
- **Email:** `pavithra.bt23@bitsathy.ac.in`
- **Password:** `123456789`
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
## 8. Test Result Screen shot
<img width="1396" height="648" alt="image" src="https://github.com/user-attachments/assets/f3863894-bc24-4895-a10a-9d0337b96e04" />
<img width="1080" height="286" alt="image" src="https://github.com/user-attachments/assets/fb77445e-1339-4793-be8e-566d51da038e" />



---

## 9. API Overview (`/api/v1`)

See `docs/ReliefBridge.postman_collection.json` for a ready-to-import Postman collection covering public, OTP, submission, admin, matching, allocation, delivery, donation, and analytics endpoints.



### 1. System & Protected Evidence
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | API health check |
| `GET` | `/api/v1/evidence/:filename` | Admin JWT | Retrieve protected local evidence / ID proof upload |

---

### 2. Authentication & OTP
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/public/request-otp` | Public (Rate-limited) | Generate & send 6-digit OTP (Email or Phone SMS) |
| `POST` | `/api/v1/auth/public/verify-otp` | Public (Rate-limited) | Verify OTP & issue purpose-bound verification token |
| `POST` | `/api/v1/auth/admin/login` | Public (Rate-limited) | Verify admin email/password & trigger MFA OTP |
| `POST` | `/api/v1/auth/admin/verify-otp` | Public (Rate-limited) | Verify admin MFA OTP & issue JWT + refresh token |
| `POST` | `/api/v1/auth/admin/refresh` | Public (Refresh token) | Rotate admin access & refresh tokens |
| `POST` | `/api/v1/auth/admin/logout` | Admin JWT | Revoke active admin session |
| `GET` | `/api/v1/auth/admin/me` | Admin JWT | Get logged-in admin profile |

---

### 3. Public Incidents & Transparency Dashboard
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/incidents` | Public | List published incidents (with filters & pagination) |
| `GET` | `/api/v1/incidents/:id` | Public | Get published incident details |
| `GET` | `/api/v1/incidents/:id/needs` | Public | List verified needs & shortages for an incident |
| `GET` | `/api/v1/incidents/:id/resources` | Public | List public-safe verified resource availability |
| `GET` | `/api/v1/incidents/:id/summary` | Public | Get incident stats, campaigns & fund usage summary |
| `GET` | `/api/v1/public/dashboard/summary` | Public | Global public-safe relief & donation statistics |
| `GET` | `/api/v1/public/dashboard/shortages` | Public | Current verified open/partial shortages |
| `GET` | `/api/v1/public/dashboard/contributions` | Public | Verified submissions & stock breakdown by category |
| `GET` | `/api/v1/public/dashboard/allocations` | Public | Public-safe allocation & delivery progress |
| `GET` | `/api/v1/public/dashboard/timeline` | Public | Recent verified incident & delivery events |
| `GET` | `/api/v1/public/dashboard/fund-usage` | Public | Monetary fund utilization & disbursement ledger |

---

### 4. Public Submissions, Volunteers & Tracking
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/submissions/needs` | OTP (`need_submission`) | Submit a disaster-related need |
| `POST` | `/api/v1/submissions/resources` | OTP (`resource_submission`) | Offer physical resources |
| `POST` | `/api/v1/submissions/ground-reports` | OTP (`ground_report`) | Submit ground condition report |
| `POST` | `/api/v1/submissions/volunteers` | Phone OTP (`volunteer_registration`) | Register volunteer (optional affiliation, GPS, ID proof) |
| `POST` | `/api/v1/submissions/:id/evidence` | Public (Multipart) | Upload evidence / ID card files (magic-byte validated) |
| `GET` | `/api/v1/submissions/track/:reference` | OTP (`submission_tracking`) | Track submission timeline & delivery status |
| `POST` | `/api/v1/submissions/:id/corrections` | Public (Rate-limited) | Report inaccurate information on a submission |

---

### 5. Campaigns & Donations (Razorpay Test Mode)
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/campaigns` | Public | List active campaigns (filterable by `incidentId`) |
| `GET` | `/api/v1/campaigns/:id` | Public | Get campaign details with captured & disbursed totals |
| `POST` | `/api/v1/donations/create-order` | OTP (`donation`) | Create `PENDING` donation & Razorpay Test order |
| `POST` | `/api/v1/donations/verify-payment` | Public | Verify Razorpay HMAC-SHA256 checkout signature |
| `POST` | `/api/v1/donations/webhook/razorpay` | Webhook Signature | Idempotent Razorpay webhook event handler |
| `GET` | `/api/v1/donations/track/:reference` | OTP (`donation_tracking`) | Track donor payment status |
| `GET` | `/api/v1/donations/receipt/:id` | Public | Retrieve captured donation receipt |

---

### 6. Admin — Incidents & Submissions
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/incidents` | Admin JWT | List all incidents (including drafts & archived) |
| `POST` | `/api/v1/admin/incidents` | Admin JWT | Create a new incident |
| `PATCH` | `/api/v1/admin/incidents/:id` | Admin JWT | Update incident details |
| `PATCH` | `/api/v1/admin/incidents/:id/status` | Admin JWT | Change incident status |
| `POST` | `/api/v1/admin/incidents/:id/publish` | Admin JWT | Publish incident to public portal |
| `DELETE` | `/api/v1/admin/incidents/:id` | Admin JWT | Delete draft or archive published incident |
| `GET` | `/api/v1/admin/submissions` | Admin JWT | List & filter verification queue |
| `GET` | `/api/v1/admin/submissions/:id` | Admin JWT | View submission, GPS, evidence & duplicate candidate |
| `PATCH` | `/api/v1/admin/submissions/:id/review` | Admin JWT | Approve (`VERIFIED`), reject, or request clarification |
| `POST` | `/api/v1/admin/submissions/bulk-review` | Admin JWT | Bulk-review multiple submissions |
| `POST` | `/api/v1/admin/submissions/:id/merge` | Admin JWT | Merge duplicate submission into primary record |
| `PATCH` | `/api/v1/admin/submissions/:id/mark-outdated` | Admin JWT | Mark stale submission as `OUTDATED` |
| `PATCH` | `/api/v1/admin/submissions/:id/corrections/:correctionId` | Admin JWT | Resolve or dismiss a public correction report |
| `GET` | `/api/v1/admin/submissions/volunteers` | Admin JWT | List verified volunteers |
| `PATCH` | `/api/v1/admin/submissions/volunteers/:id/assign` | Admin JWT | Assign volunteer to an incident or delivery |

---

### 7. Admin — Inventory, Matching, Allocations & Deliveries
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/resources` | Admin JWT | View resource inventory & available stock |
| `POST` | `/api/v1/admin/resources` | Admin JWT | Add institutional stock directly |
| `GET` | `/api/v1/admin/resources/:id` | Admin JWT | Get resource details & `stockMovements` ledger |
| `PATCH` | `/api/v1/admin/resources/:id` | Admin JWT | Update non-accounting resource metadata |
| `POST` | `/api/v1/admin/resources/:id/adjust-stock` | Admin JWT | Record audited stock adjustment |
| `GET` | `/api/v1/admin/resources/shortages` | Admin JWT | Calculate shortages & net category gaps |
| `GET` | `/api/v1/admin/resources/expiring` | Admin JWT | List expired or soon-to-expire stock |
| `GET` | `/api/v1/admin/needs` | Admin JWT | List verified needs |
| `GET` | `/api/v1/admin/needs/:id/matches` | Admin JWT | Find scored resource matches for a specific need |
| `GET` | `/api/v1/admin/matching/suggestions` | Admin JWT | Generate matching suggestions across open needs |
| `POST` | `/api/v1/admin/allocations` | Admin JWT | Atomically reserve stock & create allocation |
| `GET` | `/api/v1/admin/allocations` | Admin JWT | List allocations |
| `GET` | `/api/v1/admin/allocations/:id` | Admin JWT | Get allocation details |
| `PATCH` | `/api/v1/admin/allocations/:id/approve` | Admin JWT | Approve allocation (`reserved` → `allocated`) |
| `PATCH` | `/api/v1/admin/allocations/:id/cancel` | Admin JWT | Cancel allocation & release stock |
| `POST` | `/api/v1/admin/deliveries` | Admin JWT | Schedule delivery for an approved allocation |
| `GET` | `/api/v1/admin/deliveries` | Admin JWT | List deliveries |
| `GET` | `/api/v1/admin/deliveries/:id` | Admin JWT | Get delivery details |
| `PATCH` | `/api/v1/admin/deliveries/:id/dispatch` | Admin JWT | Mark delivery dispatched (`IN_TRANSIT`) |
| `PATCH` | `/api/v1/admin/deliveries/:id/receive` | Admin JWT | Confirm full/partial receipt & update shortages |
| `PATCH` | `/api/v1/admin/deliveries/:id/failure` | Admin JWT | Record failed delivery |

---

### 8. Admin — Donations, Campaigns, Reports & Audit
| Method | Endpoint | Access / Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/campaigns` | Admin JWT | List all fundraising campaigns |
| `POST` | `/api/v1/admin/campaigns` | Admin JWT | Create incident-specific campaign |
| `PATCH` | `/api/v1/admin/campaigns/:id` | Admin JWT | Update/pause/close campaign |
| `GET` | `/api/v1/admin/donations` | Admin JWT | List all donation records |
| `GET` | `/api/v1/admin/donations/summary` | Admin JWT | Donation totals & status breakdown |
| `POST` | `/api/v1/admin/donations/:id/refund` | Admin JWT | Initiate authorized Test-Mode refund |
| `GET` | `/api/v1/admin/donations/fund-usage` | Admin JWT | List monetary fund usage disbursements |
| `POST` | `/api/v1/admin/donations/fund-usage` | Admin JWT | Record transparent fund usage disbursement |
| `GET` | `/api/v1/admin/dashboard/summary` | Admin JWT | Admin KPI overview summary |
| `GET` | `/api/v1/admin/reports/incidents` | Admin JWT | Incident report (`?format=csv` for CSV export) |
| `GET` | `/api/v1/admin/reports/resources` | Admin JWT | Resource utilization report (`?format=csv` for CSV) |
| `GET` | `/api/v1/admin/reports/fulfilment` | Admin JWT | Need fulfilment report (`?format=csv` for CSV) |
| `GET` | `/api/v1/admin/audit-logs` | Admin JWT | Query immutable audit log history |

## 10. Demo video


https://github.com/user-attachments/assets/815c53ce-0ea3-4207-9719-412e89c35adc




## 11.## AI Development Experience – Code0

During the development of ReliefBridge, I used Code0 as an AI-assisted development tool within VS Code to understand the existing codebase, review application logic, troubleshoot implementation issues, and improve code quality.

I used Code0 to analyze existing components and backend modules, understand API interactions, identify potential issues, and review implementation approaches. I independently verified the suggested changes by examining the code, testing API endpoints, checking database operations, and running automated test suites.

### Specific Development Activities

**1. Codebase Understanding and Architecture Review**
- **Task:** Reviewed the MERN application architecture and modular backend structure.
- **How Code0 Helped:** Assisted in understanding the relationships between models, controllers, services, routes, and React components.
- **Independent Verification:** Examined the module structure and traced API requests across frontend and backend.
- **Outcome:** Improved understanding of the application architecture and component dependencies.

**2. Backend API Development and Database Integration**
- **Task:** Reviewed REST APIs and MongoDB integration for incidents, resources, volunteers, and donations.
- **How Code0 Helped:** Assisted in reviewing API logic, Mongoose schemas, database relationships, and request validation.
- **Independent Verification:** Checked API responses, database records, and validation behaviour.
- **Outcome:** Improved backend consistency and database integration.

**3. Authentication and OTP Workflow**
- **Task:** Reviewed user authentication, admin MFA, and volunteer phone OTP verification.
- **How Code0 Helped:** Assisted in examining authentication flows, token handling, OTP validation, and error scenarios.
- **Independent Verification:** Tested OTP expiry, reuse prevention, and authentication workflows.
- **Outcome:** Improved authentication reliability and verification handling.

**4. Resource Allocation and Fund Management**
- **Task:** Reviewed resource matching, stock allocation, donation campaigns, and fund utilization.
- **How Code0 Helped:** Assisted in understanding allocation logic, MongoDB transaction handling, and financial validation.
- **Independent Verification:** Tested stock reservation, over-allocation prevention, and fund disbursement limits.
- **Outcome:** Improved data integrity and financial transparency.

**5. Debugging, Refactoring, and Testing**
- **Task:** Reviewed frontend form components, backend error handling, and application test cases.
- **How Code0 Helped:** Assisted in identifying potential implementation issues and reviewing possible fixes.
- **Independent Verification:** Executed backend Jest and frontend Vitest test suites and checked the Vite production build.
- **Outcome:** Backend tests: 14/14 passed; frontend tests: 3/3 passed; production build completed successfully.

### Overall Experience

Code0 served as an AI-assisted development support tool for code understanding, implementation review, debugging, and testing. I focused on independently understanding the suggested solutions and validating the final implementation rather than relying entirely on AI-generated code.


