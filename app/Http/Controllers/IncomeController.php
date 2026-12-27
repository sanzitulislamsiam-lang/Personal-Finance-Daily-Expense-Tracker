<?php

namespace App\Http\Controllers;

/** R5: income logging. An income is added to the account balance. */
class IncomeController extends TransactionController
{
    protected string $type = 'Income';
}
