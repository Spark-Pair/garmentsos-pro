<?php

namespace App\Http\Controllers;

use App\Models\Bilty;
use App\Models\Invoice;
use App\Models\InvoiceArticles;
use App\Models\SalesReturn;
use App\Models\Shipment;
use App\Services\Branches\BranchSerialService;
use App\Services\Branches\ModuleBranchService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BiltyController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        // $bilties = Bilty::with('invoice.customer.city')->get();
        $authLayout = $this->getAuthLayout($request->route()->getName(), 'table');

        if ($request->ajax()) {
            $orders = app(ModuleBranchService::class)
                ->applyScope(Bilty::with('invoice.customer.city')->orderByDesc('id'), 'bilties')
                ->applyFilters($request);

            return response()->json(['data' => $orders, 'authLayout' => $authLayout]);
        }

        return view('bilties.show', compact('authLayout'));
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $invoices = app(ModuleBranchService::class)
            ->applyRelatedScope(Invoice::with('customer.city'), 'invoices', 'bilties')
            ->doesntHave('bilty')
            ->get()
            ->map(fn ($invoice) => $this->formatInvoiceOptionPayload($invoice))
            ->values();

        return view("bilties.add", compact('invoices'));
    }

    private function formatInvoiceOptionPayload(Invoice $invoice): array
    {
        return [
            'id' => $invoice->id,
            'invoice_no' => $invoice->invoice_no,
            'date' => $invoice->date?->format('Y-m-d'),
            'carton_count' => $invoice->carton_count,
            'cargo_name' => $invoice->cargo_name,
            'shipment_no' => $invoice->shipment_no,
            'customer' => $invoice->customer ? [
                'id' => $invoice->customer->id,
                'customer_name' => $invoice->customer->customer_name,
                'city' => [
                    'id' => $invoice->customer->city?->id,
                    'title' => $invoice->customer->city?->title,
                    'short_title' => $invoice->customer->city?->short_title,
                ],
            ] : null,
        ];
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $request->validate([
            'date' => 'required|date',
            'invoices_array' => 'required|json',
        ]);

        $invoicesArray = json_decode($request->invoices_array, true);

        if (!is_array($invoicesArray) || empty($invoicesArray)) {
            return redirect()->back()->withInput()->with('error', 'Please select at least one invoice.');
        }

        $validator = validator(['invoices' => $invoicesArray], [
            'invoices' => 'required|array|min:1',
            'invoices.*.id' => 'required|integer',
            'invoices.*.biltyNo' => [
                'required',
                'string',
                'max:255',
                'regex:/\A[A-Za-z0-9 _\.\/:#-]+\z/u',
            ],
        ]);

        if ($validator->fails()) {
            return redirect()->back()->withInput()->with('error', 'Bilty No may contain only letters, numbers, spaces, dots, slashes, colons, underscores, and hyphens.');
        }

        // Validate that all invoices have biltyNo
        foreach ($invoicesArray as $invoice) {
            if (!isset($invoice['biltyNo']) || trim((string) $invoice['biltyNo']) === '') {
                return redirect()->back()->withInput()->with('error', 'Please enter a bilty number for every selected invoice.');
            }
        }

        // Create bilties for each invoice
        $branches = app(ModuleBranchService::class);
        foreach ($invoicesArray as $invoice) {
            $sourceInvoice = $branches->applyRelatedScope(Invoice::query(), 'invoices', 'bilties')
                ->doesntHave('bilty')
                ->find($invoice['id']);

            if (!$sourceInvoice) {
                return redirect()->back()->withInput()->with('error', 'One of the selected invoices is not available for this branch.');
            }

            Bilty::create($branches->assignBranchOnCreate([
                'date' => $request->date,
                'invoice_id' => $invoice['id'],
                'bilty_no' => app(BranchSerialService::class)->formatBranchDocumentNumber(
                    (string) $invoice['biltyNo'],
                    'bilties',
                    $branches->selectedBranchForModule('bilties')
                ),
            ], 'bilties'));

            $updateData = array_filter([
                'cargo_name' => $invoice['cargoName'] ?? null,
                'carton_count' => $invoice['cartonCount'] ?? null,
            ], fn($value) => !is_null($value));

            if (!empty($updateData)) {
                $sourceInvoice->update($updateData);
            }
        }

        return redirect()->back()->with('success', 'Bilties created successfully');
    }

    /**
     * Display the specified resource.
     */
    public function show(Bilty $bilty)
    {
        app(ModuleBranchService::class)->assertRecordInAllowedBranch($bilty, 'bilties');

        return redirect()->route('bilties.index');
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Bilty $bilty)
    {
        app(ModuleBranchService::class)->assertRecordInAllowedBranch($bilty, 'bilties');

        if ($resp = $this->denyIfNoRole(['developer', 'owner', 'admin', 'accountant'])) {
            return $resp;
        }

        $bilty->load('invoice.customer.city');

        return view('bilties.edit', compact('bilty'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Bilty $bilty)
    {
        app(ModuleBranchService::class)->assertRecordInAllowedBranch($bilty, 'bilties');

        if ($resp = $this->denyIfNoRole(['developer', 'owner', 'admin', 'accountant'])) {
            return $resp;
        }

        $validated = $request->validate([
            'date' => 'required|date',
            'bilty_no' => [
                'required',
                'string',
                'max:255',
                'regex:/\A[A-Za-z0-9 _\.\/:#-]+\z/u',
            ],
            'carton_count' => ['required', 'integer', 'min:1'],
        ]);

        DB::transaction(function () use ($bilty, $validated) {
            $invoice = Invoice::query()->lockForUpdate()->findOrFail($bilty->invoice_id);
            $cartonCount = (int) $validated['carton_count'];

            if ($invoice->shipment_no) {
                $shipment = Shipment::with('articles')
                    ->where('shipment_no', $invoice->shipment_no)
                    ->lockForUpdate()
                    ->first();

                if (!$shipment) {
                    throw ValidationException::withMessages([
                        'carton_count' => 'The linked shipment could not be found, so cartons were not changed.',
                    ]);
                }

                $returnedByArticle = SalesReturn::query()
                    ->where('invoice_id', $invoice->id)
                    ->selectRaw('article_id, SUM(quantity) as returned_quantity')
                    ->groupBy('article_id')
                    ->pluck('returned_quantity', 'article_id');

                foreach ($shipment->articles as $shipmentArticle) {
                    $articleId = (int) $shipmentArticle->article_id;
                    $projectedQuantity = (int) $shipmentArticle->shipment_pcs * $cartonCount;
                    $returnedQuantity = (int) ($returnedByArticle[$articleId] ?? 0);

                    if ($projectedQuantity < $returnedQuantity) {
                        throw ValidationException::withMessages([
                            'carton_count' => "Cartons cannot be reduced below {$returnedQuantity} returned pieces for article {$articleId}.",
                        ]);
                    }
                }

                $invoice->invoiceArticles()->delete();
                foreach ($shipment->articles as $shipmentArticle) {
                    InvoiceArticles::create([
                        'invoice_id' => $invoice->id,
                        'article_id' => $shipmentArticle->article_id,
                        'description' => $shipmentArticle->description ?? '',
                        'invoice_pcs' => (int) $shipmentArticle->shipment_pcs * $cartonCount,
                    ]);
                }
            }

            $invoice->update(['carton_count' => $cartonCount]);
            $this->syncCargoCartonCount($invoice->id, $cartonCount);
            $bilty->update([
                'date' => $validated['date'],
                'bilty_no' => $validated['bilty_no'],
            ]);
        });

        return redirect()->route('bilties.index')->with('success', 'Bilty updated successfully.');
    }

    private function syncCargoCartonCount(int $invoiceId, int $cartonCount): void
    {
        $cargoRows = DB::table('cargos')
            ->where(function ($query) use ($invoiceId) {
                $query->where('invoices_array', 'like', '%"id":' . $invoiceId . '%')
                    ->orWhere('invoices_array', 'like', '%"id":"' . $invoiceId . '"%');
            })
            ->get(['id', 'invoices_array']);

        foreach ($cargoRows as $cargoRow) {
            $invoices = json_decode($cargoRow->invoices_array, true);
            if (!is_array($invoices)) {
                continue;
            }

            $changed = false;
            foreach ($invoices as &$entry) {
                if ((int) ($entry['id'] ?? 0) === $invoiceId) {
                    $entry['carton_count'] = $cartonCount;
                    $changed = true;
                }
            }
            unset($entry);

            if ($changed) {
                DB::table('cargos')->where('id', $cargoRow->id)->update([
                    'invoices_array' => json_encode($invoices),
                ]);
            }
        }
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Bilty $bilty)
    {
        app(ModuleBranchService::class)->assertRecordInAllowedBranch($bilty, 'bilties');

        if ($resp = $this->denyIfNoRole(['developer'])) {
            return $resp;
        }

        DB::transaction(function () use ($bilty) {
            $bilty->delete();
        });

        return redirect()->route('bilties.index')->with('success', 'Bilty deleted successfully.');
    }
}
