<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // R18: split bills and participants
        Schema::create('split_bills', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 120);
            $table->string('category', 60)->default('Shared Expense');
            $table->decimal('total_amount', 14, 2);
            $table->string('split_method', 10)->default('Equal'); // Equal | Exact | Percentage
            $table->string('paid_by', 80)->default('Me');
            $table->date('date');
            $table->date('due_date')->nullable();
            $table->string('status', 10)->default('Pending');
            $table->string('note', 500)->nullable();
            $table->timestamps();
            $table->index(['user_id', 'status']);
        });

        Schema::create('split_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('split_bill_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('contact_info', 120)->nullable();
            $table->boolean('is_owner')->default(false); // true = the logged-in user
            $table->decimal('share_amount', 14, 2);
            $table->decimal('percentage', 6, 2)->default(0);
            $table->decimal('paid_amount', 14, 2)->default(0);
            $table->string('status', 10)->default('Pending');
            $table->dateTime('settled_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('split_participants');
        Schema::dropIfExists('split_bills');
    }
};
