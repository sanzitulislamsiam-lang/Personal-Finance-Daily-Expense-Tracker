# FinancePulse: Personal Finance & Daily Expense Tracker

CSE470 project, Section 10, Group 10. Built with **Laravel 12 (PHP)** as a server-rendered **MVC** application.
It does not use MongoDB, Express, React, Node.js or any Python framework.

| Student ID | Name |
|---|---|
| 22201982 | MD. Abu Miraj Tanim |
| 24241157 | Sanzitul Islam Siam |
| 22299136 | Asadullah Hil Galib |

## Technology stack

| Part | Technology |
|---|---|
| Language | PHP 8.2 or newer |
| Framework | Laravel 12 (MVC) |
| Views | Blade templates, plain CSS, plain JavaScript (no build step) |
| Database | SQLite (no setup) or MySQL / MariaDB, through Eloquent |
| Login | Laravel session login, bcrypt password hashes, CSRF protection |
| Tests | PHPUnit |

**Why Laravel:** it is one of the MVC frameworks named in the project outline, and accounts, transactions, budgets and bills are strongly related data, which suits a relational database with transactions.

## How to run

You need PHP 8.2+ (XAMPP 8.2 is fine) and [Composer](https://getcomposer.org). In XAMPP open `php.ini` and make sure these lines have no `;` in front: `extension=pdo_sqlite`, `extension=pdo_mysql`, `extension=zip`.

```bash
composer install
copy .env.example .env          # Linux / macOS: cp .env.example .env
php artisan key:generate
php artisan migrate --seed      # answer "yes" if it asks to create the SQLite file
php artisan serve
```

Open <http://localhost:8000>. Demo login: `demo@example.com` / `password` (made-up data). Use `php artisan migrate` without `--seed` for an empty app.

**MySQL instead of SQLite:** create an empty database `finance_tracker` in phpMyAdmin, change the `DB_` lines in `.env` as described there, and run `php artisan migrate --seed` again.

**Automatic jobs (R8, R19):** recurring transactions and reminders run in the background. Keep this open in a second terminal:

```bash
php artisan schedule:work
```

**E-mail:** by default e-mails are written to `storage/logs/laravel.log`. For real e-mails fill in the `MAIL_` lines in `.env`.

**Tests:** `php artisan test`

## MVC architecture

| Layer | Folder | Job |
|---|---|---|
| **Model** | `app/Models` | Tables, relations and small rules about one record (`Account::canPay()`, `Debt::isOverdue()`) |
| **View** | `resources/views`, `public/css`, `public/js` | Shows data and forms. No database access or business rules |
| **Controller** | `app/Http/Controllers` | Receives the request, asks a service or model, returns a view |
| Services | `app/Services` | Business logic that involves several models, so controllers stay small |
| Requests | `app/Http/Requests` | Validation of the bigger forms |
| Middleware | `app/Http/Middleware` | PIN lock before a controller runs |
| Routes | `routes/web.php` (login), `routes/features` (one file per feature), `routes/schedule` (background jobs) | URL to controller |

**One request from start to end (saving an expense):**

1. `POST /expenses` is matched in `routes/features/r04_expenses.php`. The `auth` and `pin:transactions` middleware run first.
2. `TransactionRequest` validates the form (the account must belong to the user, the amount must be above zero).
3. `ExpenseController` (`store()` in its parent `TransactionController`) calls `TransactionService::create()`.
4. The service starts a database transaction, locks the `Account` row, checks the balance, lowers it and saves the `Transaction` model.
5. The controller writes the audit log, asks `BudgetAlertService` for an 80% / 100% alert and redirects.
6. `GET /expenses` renders the view `resources/views/transactions/index.blade.php`.

## Features

| ID | Feature | Controller | Main logic |
|---|---|---|---|
| R1 | Profile management | `ProfileController` | `User` |
| R2 | Multi-account support | `AccountController` | `Account` |
| R3 | Data privacy & security | `SecurityController`, `RequirePin` | `PinService` |
| R4 | Expense logging | `ExpenseController` | `TransactionService` |
| R5 | Income logging | `IncomeController` | `TransactionService` |
| R6 | Categories & subcategories | `CategoryController` | `Category` |
| R7 | Receipt attachment | `ReceiptController` | `TransactionService` |
| R8 | Recurring transactions | `RecurringController` | `RecurringService` |
| R9 | Predictive forecasting | `ForecastController` | `ForecastService` |
| R10 | Monthly category budgets | `BudgetController` | `BudgetService` |
| R11 | Over-spend alerts (80%, 100%) | `ExpenseController`, view `budgets/alerts` | `BudgetAlertService` |
| R12 | Savings goals | `GoalController` | `GoalService` |
| R13 | Lend & borrow tracker | `DebtController` | `DebtService` |
| R14 | Visual analytics | `AnalyticsController` | `AnalyticsService`, `public/js/charts.js` |
| R15 | Advanced search & filter | `SearchController` | `SearchService` |
| R16 | Monthly reports | `ReportController` | `ReportService` |
| R17 | Export CSV / PDF / JSON | `ExportController` | `ExportService` |
| R18 | Split bills | `SplitBillController` | `SplitBillService` |
| R19 | Automated reminders | `ReminderController`, `NotificationController` | `ReminderService` |
| R20 | Audit log | `AuditLogController` | `AuditLogger`, `RecordLogin` |

## Third-party packages

| Package | Purpose | License |
|---|---|---|
| laravel/framework | MVC framework | MIT |
| dompdf/dompdf | Turns our own Blade page into a PDF file (R17) | LGPL-2.1 |
| Lucide icons (`resources/icons`) | Icons | ISC |
| phpunit, mockery, collision, faker | Tests only | BSD / MIT |

The charts, forecast, split calculation, reminders and PIN lock are written by us, not taken from a package.

## Known limitations

- Changing the preferred currency changes the symbol only. Amounts are not converted.
- Bangla text is correct in CSV and JSON files, but the font used for PDF files has no Bangla letters.
- Browser pop-ups for reminders appear only while the app is open in a tab.
- The background jobs run only while `php artisan schedule:work` (or a cron job) is running.
- A recurring bill is recorded even if the balance is too low, so the balance can become negative.
- Receipts are stored on the server's own disk.

## Class Diagram

```mermaid
classDiagram
    class User {
        +name : string
        +email : string
        +password : string
        +preferred_currency : string
        +mask_balances : bool
        +pin_hash : string
        +locked_sections : array
        +hasPin() bool
        +currencySymbol() string
        +initials() string
    }

    class Account {
        +name : string
        +account_type : string
        +balance : decimal
        +credit_limit : decimal
        +is_active : bool
        +canPay(amount) bool
        +adjustBalance(delta) void
    }

    class Category {
        +name : string
        +type : string
        +color : string
        +parent : Category
        +isDefault() bool
        +fullName() string
        +idsWithChildren(id) array
    }

    class Transaction {
        +type : Expense or Income
        +amount : decimal
        +date : date
        +time : string
        +note : string
        +tags : array
        +receipt_path : string
        +is_recurring : bool
        +balanceEffect() float
        +categoryName() string
    }

    class RecurringTransaction {
        +title : string
        +type : string
        +amount : decimal
        +frequency : string
        +next_due_date : date
        +status : string
        +monthlyEquivalent() float
    }

    class RecurringExecution {
        +amount : decimal
        +status : string
        +message : string
    }

    class Budget {
        +monthly_limit : decimal
        +month : int
        +year : int
        +notes : string
    }

    class Goal {
        +name : string
        +category : string
        +target_amount : decimal
        +current_amount : decimal
        +target_date : date
        +status : string
        +percentage() float
        +remaining() float
        +isCompleted() bool
        +refreshStatus() void
    }

    class GoalContribution {
        +amount : decimal
        +date : date
        +note : string
    }

    class Debt {
        +type : Lent or Borrowed
        +person_name : string
        +amount : decimal
        +paid_amount : decimal
        +due_date : date
        +status : string
        +remaining() float
        +isOverdue() bool
        +refreshStatus() void
    }

    class DebtPayment {
        +amount : decimal
        +date : date
        +note : string
    }

    class SplitBill {
        +title : string
        +total_amount : decimal
        +split_method : string
        +paid_by : string
        +status : string
        +paidByMe() bool
    }

    class SplitParticipant {
        +name : string
        +is_owner : bool
        +share_amount : decimal
        +paid_amount : decimal
        +status : string
        +pending() float
    }

    class Reminder {
        +title : string
        +amount : decimal
        +due_date : date
        +repeat : string
        +is_active : bool
    }

    class AppNotification {
        +type : string
        +title : string
        +message : string
        +is_read : bool
        +email_status : string
    }

    class AuditLog {
        +action : string
        +entity_type : string
        +description : string
        +changed_fields : array
    }

    User "1" -- "0..*" Account
    User "0..1" -- "0..*" Category
    User "1" -- "0..*" Transaction
    User "1" -- "0..*" RecurringTransaction
    User "1" -- "0..*" Budget
    User "1" -- "0..*" Goal
    User "1" -- "0..*" Debt
    User "1" -- "0..*" SplitBill
    User "1" -- "0..*" Reminder
    User "1" -- "0..*" AppNotification
    User "1" -- "0..*" AuditLog

    Account "1" -- "0..*" Transaction
    Account "1" -- "0..*" RecurringTransaction
    Category "0..1" -- "0..*" Category
    Category "0..1" -- "0..*" Transaction
    Category "1" -- "0..*" Budget
    Category "0..1" -- "0..*" RecurringTransaction
    RecurringTransaction "1" -- "0..*" RecurringExecution
    RecurringExecution "0..1" -- "0..1" Transaction
    Goal "1" -- "0..*" GoalContribution
    Debt "1" -- "0..*" DebtPayment
    SplitBill "1" -- "2..*" SplitParticipant
    Reminder "0..1" -- "0..*" AppNotification
```

*Goal contributions, debts, debt payments and split bills may also refer to an Account (0..1).*
