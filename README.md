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
        -userId : String
        -name : String
        -email : String
        -password : String
        -preferredCurrency : String
        -avatar : String
        +register()
        +login()
        +updateProfile()
    }

    class StandardUser {
        +viewActivityHistory()
        +viewReports()
    }

    class SystemAdmin {
        +manageBaseCategories()
        +monitorHealth()
        +updateUserStatus()
    }

    class PrivacySettings {
        -pinHash : String
        -balanceHidden : Boolean
        -sectionLocked : Boolean
        +toggleBalanceVisibility()
        +setPin()
        +verifyPin()
    }

    class Goal {
        -goalId : String
        -title : String
        -targetAmount : Double
        -deadline : Date
        -savedAmount : Double
        +setGoal()
        +addContribution()
    }

    class Contribution {
        -contributionId : String
        -amount : Double
        -date : Date
        +record()
    }

    class Debt {
        -debtId : String
        -personName : String
        -amount : Double
        -type : String
        -dueDate : Date
        -isSettled : Boolean
        +addRecord()
        +updateRecord()
        +settle()
    }

    class SplitBill {
        -splitId : String
        -description : String
        -totalAmount : Double
        -date : Date
        +splitEqually()
        +trackPendingBalances()
    }

    class Participant {
        -participantId : String
        -name : String
        -shareAmount : Double
        -pendingBalance : Double
        +markPaid()
    }

    class Account {
        -accountId : String
        -name : String
        -type : String
        -openingBalance : Double
        -currentBalance : Double
        +createAccount()
        +updateAccount()
        +deleteAccount()
        +updateBalance()
    }

    class Report {
        -reportId : String
        -month : String
        -totalIncome : Double
        -totalExpense : Double
        -netSavings : Double
        -projectedMonthlySpend : Double
        +generateMonthlySummary()
        +showCharts()
        +forecastSpending()
        +exportPDF()
        +exportCSV()
    }

    class Reminder {
        -reminderId : String
        -type : String
        -scheduledTime : Date
        -channel : String
        +schedule()
        +sendEmail()
        +sendPush()
    }

    class AuditLog {
        -logId : String
        -action : String
        -entityType : String
        -timestamp : Date
        +record()
        +viewHistory()
    }

    class Budget {
        -budgetId : String
        -month : String
        -monthlyLimit : Double
        -spentAmount : Double
        -utilizationPercent : Double
        +setLimit()
        +adjustLimit()
        +checkThreshold()
    }

    class BudgetAlert {
        -alertId : String
        -thresholdPercent : Integer
        -triggeredAt : Date
        +trigger()
        +display()
    }

    class Category {
        -categoryId : String
        -name : String
        -type : String
        -isSystemDefined : Boolean
        +addCategory()
        +editCategory()
        +deleteCategory()
    }

    class Subcategory {
        -subcategoryId : String
        -name : String
        +addSubcategory()
        +editSubcategory()
        +deleteSubcategory()
    }

    class Transaction {
        -transactionId : String
        -amount : Double
        -date : Date
        -time : String
        -note : String
        -paymentType : String
        +create()
        +update()
        +delete()
        +search()
    }

    class Receipt {
        -receiptId : String
        -imageUrl : String
        -uploadedAt : Date
        +upload()
        +view()
        +remove()
    }

    class Expense {
        +logExpense()
    }

    class Income {
        +logIncome()
        +updateAccountBalance()
    }

    class RecurringTransaction {
        -recurringId : String
        -amount : Double
        -frequency : String
        -nextRunDate : Date
        -isActive : Boolean
        +schedule()
        +edit()
        +runScheduledJob()
    }

    User <|-- StandardUser
    User <|-- SystemAdmin
    User "1" -- "1" PrivacySettings : sets
    User "1" -- "0..*" Goal : sets
    Goal "1" *-- "0..*" Contribution
    User "1" -- "0..*" Debt : records
    User "1" -- "0..*" SplitBill : creates
    SplitBill "1" *-- "1..*" Participant
    User "1" -- "0..*" Account
    User "1" -- "0..*" Report : generates
    User "1" -- "0..*" Reminder : receives
    User "1" -- "0..*" AuditLog : generates
    User "1" -- "0..*" Budget : sets
    User "1" -- "0..*" Category : defines
    Account "1" -- "0..*" Transaction : records
    Report "1" o-- "0..*" Transaction : summarizes
    Transaction "0..*" -- "1" Category : classified under
    Category "1" *-- "0..*" Subcategory
    Category "1" -- "0..*" Budget : limits
    Budget "1" *-- "0..2" BudgetAlert
    Transaction "1" *-- "0..*" Receipt
    Transaction <|-- Expense
    Transaction <|-- Income
    Transaction <|-- RecurringTransaction
    RecurringTransaction "1" -- "0..*" Transaction : generates
```
