<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('sales_returns')) {
            return;
        }

        Schema::table('sales_returns', function (Blueprint $table) {
            if (!Schema::hasColumn('sales_returns', 'bilty_no')) {
                $table->string('bilty_no')->nullable();
            }
            if (!Schema::hasColumn('sales_returns', 'cargo_name')) {
                $table->string('cargo_name')->nullable();
            }
        });
    }

    public function down(): void
    {
        // Keep the document fields so a rollback cannot discard saved values.
    }
};
