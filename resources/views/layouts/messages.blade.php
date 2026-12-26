@foreach (['success' => ['good', 'circle-check'], 'warning' => ['warn', 'triangle-alert'], 'error' => ['bad', 'circle-alert']] as $key => [$style, $icon])
    @if (session($key))
        <div class="alert {{ $style }}" role="status"><x-icon :name="$icon" /> {{ session($key) }}</div>
    @endif
@endforeach

@if ($errors->any())
    @if (old('_modal'))
        {{-- app.js opens the modal again and shows the errors inside it --}}
        <script type="application/json" id="failed-form">{!! json_encode(['old' => old(), 'errors' => $errors->all()], JSON_HEX_TAG | JSON_HEX_AMP) !!}</script>
    @else
        <div class="alert bad" role="alert"><x-icon name="circle-alert" />
            <ul>@foreach ($errors->all() as $message)<li>{{ $message }}</li>@endforeach</ul>
        </div>
    @endif
@endif
