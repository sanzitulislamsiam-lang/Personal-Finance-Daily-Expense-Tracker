# Personal Finance & Daily Expense Tracker (CSE470)

## Group Members

| Student ID | Name |
|---|---|
| 22201982 | MD. Abu Miraj Tanim |
| 24241157 | Sanzitul Islam Siam |
| 22299136 | Asadullah Hil Galib |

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
