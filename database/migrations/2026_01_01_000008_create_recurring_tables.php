<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // R8: recurring schedules
        Schema::create('recurring_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 100);
            $table->string('type', 10);
            $table->decimal('amount', 14, 2);
            $table->string('frequency', 10); // Daily | Weekly | Monthly | Yearly
            $table->date('start_date');
            $table->date('next_due_date');
            $table->date('end_date')->nullable();
            $table->boolean('auto_process')->default(true);
            $table->string('status', 10)->default('Active'); // Active | Paused | Completed
            $table->string('note', 300)->nullable();
            $table->timestamps();
            $table->index(['status', 'auto_process', 'next_due_date']);
        });

        // R8: one row for each time a schedule was executed
        Schema::create('recurring_executions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('recurring_transaction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('amount', 14, 2);
            $table->string('status', 10); // Success | Failed
            $table->string('message', 300)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recurring_executions');
        Schema::dropIfExists('recurring_transactions');
    }
};
