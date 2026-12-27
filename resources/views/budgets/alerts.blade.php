{{-- R11: 80% and 100% budget alerts. Needs $alerts. --}}
@foreach ($alerts as $alert)
    <div class="alert {{ $alert->level === 'exceeded' ? 'bad' : 'warn' }}" role="status">
        <x-icon name="triangle-alert" />
        <div><strong>{{ $alert->category->fullName() }}:</strong>
            {{ $alert->level === 'exceeded' ? 'limit reached' : 'close to the limit' }}, {{ $alert->percentage }}% used
            (<x-money :value="$alert->spent" /> of <x-money :value="$alert->monthly_limit" />)</div>
    </div>
@endforeach
