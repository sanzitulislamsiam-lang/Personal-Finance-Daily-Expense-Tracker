<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // R20: append-only activity history
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('action', 10);
            $table->string('entity_type', 20);
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->string('description', 300);
            $table->json('changed_fields')->nullable(); // field NAMES only, never values
            $table->string('ip_address', 45)->nullable();
            $table->dateTime('created_at');
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
    }
};
