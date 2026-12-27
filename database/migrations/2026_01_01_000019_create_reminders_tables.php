<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // R19: bills the user wants to be reminded about
        Schema::create('reminders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 100);
            $table->decimal('amount', 14, 2)->default(0);
            $table->date('due_date');
            $table->unsignedTinyInteger('due_day'); // original day, so 31 Jan -> 28 Feb -> 31 Mar
            $table->string('repeat', 10)->default('none'); // none | monthly
            $table->string('notes', 300)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // R19: reminders that were already delivered. The unique key stops duplicates.
        Schema::create('app_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('reminder_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 20); // daily_log | bill_due | test
            $table->string('title', 160);
            $table->string('message', 300);
            $table->boolean('in_app')->default(true);
            $table->boolean('is_read')->default(false);
            $table->string('email_status', 15)->default('not_requested'); // not_requested | sent | failed
            $table->string('dedupe_key', 120);
            $table->timestamps();
            $table->unique(['user_id', 'dedupe_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_notifications');
        Schema::dropIfExists('reminders');
    }
};
