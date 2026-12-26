# Personal Finance & Daily Expense Tracker

A full-stack MERN personal finance management application built for **CSE470**, supporting multi-account tracking, daily expense & income logging, budgeting, savings goals, recurring schedules, forecasting, debt tracking, split bills, reports, data export, reminders, and audit logging.

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide Icons
- **Backend:** Node.js, Express, MongoDB, Mongoose, JWT Auth, bcryptjs, Multer, Cloudinary, Node-Cron, Nodemailer, PDFKit
- **Testing:** Jest & Supertest (Backend), Vitest & React Testing Library (Frontend)

---

## Implemented Features (R1 – R20)

- **R1 – R2:** User Authentication, Profile Management & Multi-Account Balances (Cash, Bank, Mobile Wallet, Credit Card)
- **R3:** Data Privacy & Security (Balance Masking + 4-digit PIN Lock per section)
- **R4 – R5:** Daily Expense & Income Logging
- **R6:** Custom Categories & Subcategories Hierarchy
- **R7:** Receipt & Invoice Attachment (Cloudinary upload & viewer)
- **R8:** Recurring Transactions & Automated Cron Execution
- **R9:** Predictive Expense Forecasting
- **R10 – R11:** Category-wise Monthly Budgets & Over-spend Alerts (80% warning & 100% exceeded)
- **R12:** Savings Goal Tracker & Account-linked Contributions
- **R13:** Lend & Borrow (Debt) Tracker with Repayments
- **R14:** Visual Analytics Dashboard (Pie & Trend Charts)
- **R15:** Advanced Search & Filter across Transactions
- **R16:** Monthly Summary Reports & Financial Health Score
- **R17:** Data Export Center (CSV, PDF, JSON)
- **R18:** Split Bills & Shared Expense Tracker
- **R19:** Automated Reminders (Email & In-App Notifications)
- **R20:** Append-Only Audit Log / Activity History

---

## Getting Started

### 1. Backend Setup
```bash
cd backend
npm install
```
Ensure `backend/.env` is configured (see `backend/.env.example` for required variables such as `MONGO_URI` and `JWT_SECRET`), then run:
```bash
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:3000/** in your browser.

### 3. Running Tests
```bash
cd backend && npm test    # requires local MongoDB
cd frontend && npm test
```

---

## Developer Notes (Team Integration Reference)

### R3 – Data Privacy & Security
* **Balance masking** - eye button in the navbar / Accounts page hides every balance. *Profile -> Mask Balances on Startup* saves the default.
* **PIN lock** - *Profile -> PIN Lock*: create / change / remove a 4-digit PIN (bcrypt hash) and choose which sections it locks. A locked section shows a PIN screen and stays open for 10 minutes. 5 wrong PINs = 5 minute lock-out.
* Locks are enforced **on the server** too (`middleware/pinMiddleware.js`): API calls to a locked section need the `x-pin-token` header returned by `POST /api/users/verify-pin`.

| Method | Endpoint | Purpose |
|---|---|---|
| PUT | `/api/users/privacy` | `{ maskBalances?, lockedSections?, pin? }` |
| POST | `/api/users/pin` | `{ pin, currentPin? }` create / change PIN |
| DELETE | `/api/users/pin` | `{ pin }` remove PIN |
| POST | `/api/users/verify-pin` | `{ pin }` -> `unlockToken` |

To lock another page: wrap it with `<PinLock section="budgets">` in `App.jsx` and add `router.use(requirePinUnlock('budgets'))` in its routes file.

### R15 – Advanced Search & Filter
* **Search page** (`/search`): one search over expenses **and** incomes - keyword (note, tag, category, account), date range (+ quick buttons), category (a parent also matches its subcategories), amount range, payment type (Cash / Bank / Mobile Wallet / Credit Card), account, Expense / Income / All. Sort by date or amount, 20 results per page, total income / expense / net of the matching results.
* Read-only (never changes balances) and follows the R3 `transactions` PIN lock.
* `GET /api/search/transactions?q=&type=&startDate=&endDate=&categoryId=&accountId=&paymentType=&minAmount=&maxAmount=&sortBy=&sortOrder=&page=&limit=` and `GET /api/search/options`.

### R20 – Audit Log / Activity History
* Every create / update / delete of **expenses, incomes, receipts, categories, budgets, recurring schedules, accounts and bills**, profile & security changes (PIN, privacy) and logins are recorded in `AuditLog`. Only field **names** are stored, never values (no amounts, notes, balances, passwords or PINs). Actions done by the system itself (the R8 cron job) are not user activity and are not logged.
* **Activity** page: search, filter by action / type / date range, pagination. The log is append-only (the model refuses updates and deletes, and there are no edit/delete endpoints).
* `GET /api/audit?action=&entityType=&from=&to=&search=&page=&limit=` - users only see their own history.
* To log a new module: `router.post('/', audit('CREATE', 'Goal'), createGoal)` using `audit` from `middleware/auditMiddleware.js` (optional 3rd argument `{ name: 'savings goal' }` changes the wording; add the name to `config/auditConstants.js` and to the type list in `pages/AuditLog.jsx` if it is new). For custom events call `logActivity(req, {...})`.
