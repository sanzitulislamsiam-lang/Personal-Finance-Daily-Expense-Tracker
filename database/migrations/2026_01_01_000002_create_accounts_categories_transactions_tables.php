<?php

use App\Models\Category;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // R2: money accounts
        Schema::create('accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 100);
            $table->string('account_type', 20)->default('Cash');
            $table->decimal('balance', 14, 2)->default(0);
            $table->string('currency', 3)->default('BDT');
            $table->string('account_number', 50)->nullable();
            $table->string('institution_name', 100)->nullable();
            $table->decimal('credit_limit', 14, 2)->default(0);
            $table->boolean('is_active')->default(true); // false = deleted by the user, history is kept
            $table->string('notes', 500)->nullable();
            $table->timestamps();
            $table->index(['user_id', 'is_active']);
        });

        // R6: categories. user_id NULL = built-in category, parent_id set = subcategory
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('categories')->cascadeOnDelete();
            $table->string('name', 60);
            $table->string('type', 10);
            $table->string('color', 7)->default('#10B981');
            $table->timestamps();
            $table->index(['user_id', 'type']);
        });

        // The app cannot be used without the built-in categories, so they are part of the schema
        DB::table('categories')->insert(array_map(
            fn (array $c) => $c + ['created_at' => now(), 'updated_at' => now()],
            Category::DEFAULTS,
        ));

        // R4 / R5 / R7: expenses, incomes and their receipts
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 10); // Expense | Income
            $table->decimal('amount', 14, 2);
            $table->date('date');
            $table->string('time', 5);
            $table->string('note', 500)->nullable();
            $table->json('tags')->nullable();
            $table->string('receipt_path')->nullable();
            $table->boolean('is_recurring')->default(false);
            $table->timestamps();
            $table->index(['user_id', 'type', 'date']);
            $table->index(['user_id', 'date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('accounts');
    }
};
