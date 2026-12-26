{{-- An amount in the user's currency. With the "masked" class on <html> only the dots are visible (R3). --}}
@props(['value', 'sign' => false])
@php $prefix = $value < 0 ? '−' : ($sign && $value > 0 ? '+' : ''); @endphp
<span class="money"><span class="amount">{{ $prefix }}{{ auth()->user()->currencySymbol() }}{{ number_format(abs($value), 2) }}</span><span class="dots" aria-label="hidden">••••••</span></span>