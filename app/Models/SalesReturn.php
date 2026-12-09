<?php

namespace App\Models;

use App\Traits\Filterable;
use App\Traits\SalesReturnComputed;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SalesReturn extends Model
{
    use HasFactory;

    use Filterable, SalesReturnComputed;

    protected $fillable = [
        'return_no',
        'article_id',
        'invoice_id',
        'type',
        'date',
        'bilty_no',
        'cargo_name',
        'quantity',
        'amount',
        'branch_id',
    ];

    protected $casts = [
        'date' => 'date',
    ];

    public function article() {
        return $this->belongsTo(Article::class, 'article_id');
    }

    public function invoice() {
        return $this->belongsTo(Invoice::class, 'invoice_id');
    }

    public function branch() {
        return $this->belongsTo(Branch::class, 'branch_id');
    }
}
