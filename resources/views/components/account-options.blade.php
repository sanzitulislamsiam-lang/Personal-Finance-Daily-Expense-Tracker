@props(['accounts', 'selected' => null])
@foreach ($accounts as $account)
    <option value="{{ $account->id }}" @selected($selected == $account->id)>{{ $account->name }} ({{ $account->account_type }})</option>
@endforeach
