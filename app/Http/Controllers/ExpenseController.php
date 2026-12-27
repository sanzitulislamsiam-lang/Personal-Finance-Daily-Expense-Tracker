<?php

namespace App\Http\Controllers;

/** R4: expense logging. An expense is taken out of the account balance. */
class ExpenseController extends TransactionController
{
    protected string $type = 'Expense';
}
