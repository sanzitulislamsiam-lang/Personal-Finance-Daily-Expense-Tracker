<?php

namespace App\Services;

use App\Models\User;
use Dompdf\Dompdf;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;

/** R17: CSV, PDF and JSON downloads */
class ExportService
{
    public const DATASETS = [
        'transactions' => 'Transactions',
        'budgets' => 'Monthly Budgets',
        'goals' => 'Savings Goals',
        'summary' => 'Full Financial Summary',
    ];

    public const FORMATS = ['csv', 'pdf', 'json'];

    public function __construct(private SearchService $search) {}

    /**
     * Every data set is turned into the same shape: headings, rows and totals.
     * The preview and all three file formats are made from it.
     */
    public function dataset(User $user, string $name, array $filters = []): array
    {
        return ['title' => self::DATASETS[$name]] + match ($name) {
            'transactions' => $this->transactions($user, $filters),
            'budgets' => $this->budgets($user),
            'goals' => $this->goals($user),
            'summary' => $this->summary($user, $filters),
        };
    }

    public function download(User $user, string $name, string $format, array $filters): Response
    {
        $data = $this->dataset($user, $name, $filters);
        [$body, $mime] = match ($format) {
            'csv' => [$this->csv($data['headings'], $data['rows']), 'text/csv; charset=UTF-8'],
            'pdf' => [$this->pdf($user, $data), 'application/pdf'],
            'json' => [$this->json($data), 'application/json'],
        };

        return response($body, 200, [
            'Content-Type' => $mime,
            'Content-Disposition' => "attachment; filename=\"{$name}-export.{$format}\"",
        ]);
    }

    private function transactions(User $user, array $filters): array
    {
        $items = $this->search->query($user, $filters)->with(['category.parent', 'account'])
            ->orderByDesc('date')->orderByDesc('id')->get();

        return [
            'headings' => ['Date', 'Type', 'Category', 'Account', 'Payment Type', 'Amount', 'Note', 'Tags'],
            'rows' => $items->map(fn ($t) => [
                $t->date->toDateString(), $t->type, $t->categoryName(), $t->account->name,
                $t->account->account_type, $t->amount, $t->note, implode('; ', $t->tags ?? []),
            ]),
            'totals' => $this->cashflow($items),
        ];
    }

    private function budgets(User $user): array
    {
        $items = $user->budgets()->with('category.parent')->orderByDesc('year')->orderByDesc('month')->get();

        return [
            'headings' => ['Month', 'Category', 'Monthly Limit', 'Notes'],
            'rows' => $items->map(fn ($b) => [
                sprintf('%d-%02d', $b->year, $b->month), $b->category->fullName(), $b->monthly_limit, $b->notes,
            ]),
            'totals' => ['Total limit' => $items->sum('monthly_limit')],
        ];
    }

    private function goals(User $user): array
    {
        $items = $user->goals()->latest('id')->get();

        return [
            'headings' => ['Goal', 'Category', 'Saved', 'Target', 'Progress (%)', 'Status', 'Target Date', 'Notes'],
            'rows' => $items->map(fn ($g) => [
                $g->name, $g->category, $g->current_amount, $g->target_amount, $g->percentage(),
                $g->status, $g->target_date?->toDateString(), $g->notes,
            ]),
            'totals' => ['Total saved' => $items->sum('current_amount'), 'Total target' => $items->sum('target_amount')],
        ];
    }

    private function summary(User $user, array $filters): array
    {
        $accounts = $user->accounts()->active()->get();
        $rows = $accounts->map(fn ($a) => ['Account', $a->name, $a->account_type, $a->balance, $a->institution_name])
            ->concat($user->budgets()->with('category.parent')->get()->map(
                fn ($b) => ['Budget', $b->category->fullName(), sprintf('%d-%02d', $b->year, $b->month), $b->monthly_limit, 'Monthly limit']
            ))
            ->concat($user->goals()->get()->map(
                fn ($g) => ['Savings goal', $g->name, $g->status, $g->current_amount, 'Target: '.number_format($g->target_amount, 2)]
            ));

        return [
            'headings' => ['Section', 'Name', 'Type / Status', 'Amount', 'Extra'],
            'rows' => $rows,
            'totals' => ['Net worth' => $accounts->sum('balance')] + $this->cashflow($this->search->query($user, $filters)->get()),
        ];
    }

    private function cashflow(Collection $transactions): array
    {
        $income = $transactions->where('type', 'Income')->sum('amount');
        $expense = $transactions->where('type', 'Expense')->sum('amount');

        return ['Total income' => round($income, 2), 'Total expense' => round($expense, 2), 'Net' => round($income - $expense, 2)];
    }

    public function csv(array $headings, iterable $rows): string
    {
        $file = fopen('php://temp', 'r+');
        fwrite($file, "\xEF\xBB\xBF"); // tells Excel the file is UTF-8, so Bangla text is shown correctly
        fputcsv($file, $headings, escape: '');
        foreach ($rows as $row) {
            fputcsv($file, array_map($this->safeCell(...), $row), escape: '');
        }
        rewind($file);

        return stream_get_contents($file);
    }

    /** Excel runs a text cell that starts with = + - @ as a formula. A leading ' keeps it as text. */
    private function safeCell(mixed $value): mixed
    {
        return is_string($value) && preg_match('/^[=+\-@\t\r]/', $value) ? "'".$value : $value;
    }

    private function pdf(User $user, array $data): string
    {
        $pdf = new Dompdf(['defaultFont' => 'DejaVu Sans']);
        $pdf->loadHtml(view('exports.pdf', $data + ['user' => $user])->render());
        $pdf->setPaper('A4', count($data['headings']) > 6 ? 'landscape' : 'portrait');
        $pdf->render();

        return $pdf->output();
    }

    private function json(array $data): string
    {
        return json_encode([
            'title' => $data['title'],
            'exported_at' => now()->toIso8601String(),
            'totals' => $data['totals'],
            'count' => count($data['rows']),
            'rows' => collect($data['rows'])->map(fn ($row) => array_combine($data['headings'], $row)),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
