<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('email')->unique();
            $table->string('password');
            $table->rememberToken();

            // R1: profile
            $table->string('avatar_path')->nullable();
            $table->string('preferred_currency', 3)->default('BDT');

            // R3: privacy & security
            $table->boolean('mask_balances')->default(false);
            $table->string('pin_hash')->nullable();
            $table->json('locked_sections')->nullable();
            $table->unsignedTinyInteger('pin_failed_attempts')->default(0);
            $table->dateTime('pin_locked_until')->nullable();

            // R19: reminder settings
            $table->boolean('email_enabled')->default(false);
            $table->boolean('push_enabled')->default(true);
            $table->boolean('daily_log_reminder')->default(false);
            $table->string('daily_log_time', 5)->default('20:00');
            $table->boolean('bill_reminders')->default(true);
            $table->unsignedTinyInteger('bill_notify_days_before')->default(2);
            $table->string('timezone', 64)->default('Asia/Dhaka');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
