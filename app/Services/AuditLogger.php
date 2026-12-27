<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Throwable;

/** R20: writes one row to the activity history */
class AuditLogger
{
    private const VERBS = ['CREATE' => 'Created', 'UPDATE' => 'Updated', 'DELETE' => 'Deleted'];

    /** e.g. record($user, 'CREATE', 'Account', $account, 'account', $account->name) -> Created account "Cash" */
    public function record(User $user, string $action, string $entity, ?Model $model, string $noun, ?string $label = null): void
    {
        $text = self::VERBS[$action]." {$noun}".($label ? " \"{$label}\"" : '');

        $this->write($user, $action, $entity, $model?->getKey(), $text, $action === 'UPDATE' && $model ? $this->changedFields($model) : []);
    }

    /** A problem in the audit log must never break the user's real request, so errors are only reported. */
    public function write(User $user, string $action, string $entity, ?int $entityId, string $description, array $changed = []): void
    {
        try {
            $user->auditLogs()->create([
                'action' => $action,
                'entity_type' => $entity,
                'entity_id' => $entityId,
                'description' => mb_substr($description, 0, 300),
                'changed_fields' => $changed,
                'ip_address' => request()->ip(),
            ]);
        } catch (Throwable $e) {
            report($e);
        }
    }

    /** Only the NAMES of changed columns are stored, never their values */
    private function changedFields(Model $model): array
    {
        return array_values(array_diff(array_keys($model->getChanges()), ['updated_at', 'password', 'pin_hash']));
    }
}
