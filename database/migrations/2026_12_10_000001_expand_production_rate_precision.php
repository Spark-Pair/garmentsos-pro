<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('productions') || !Schema::hasColumn('productions', 'rate')) {
            return;
        }

        Schema::table('productions', function (Blueprint $table) {
            $table->decimal('rate', 65, 30)->nullable()->change();
        });
    }

    public function down(): void
    {
        // Keep the wider rate type so rolling back code cannot truncate saved precision.
    }
};
