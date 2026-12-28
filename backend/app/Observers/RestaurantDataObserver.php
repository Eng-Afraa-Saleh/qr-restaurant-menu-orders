<?php

namespace App\Observers;

use App\Events\RestaurantDataChanged;
use App\Support\SafeBroadcast;
use Illuminate\Support\Facades\DB;
use App\Models\Category;
use App\Models\Invoice;
use App\Models\MenuItem;
use App\Models\RestaurantTable;
use App\Models\Setting;
use App\Models\TableSession;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class RestaurantDataObserver
{
    public function created(Model $model): void
    {
        $this->broadcast($model, 'created');
    }

    public function updated(Model $model): void
    {
        $this->broadcast($model, 'updated');
    }

    public function deleted(Model $model): void
    {
        $this->broadcast($model, 'deleted');
    }

    private function broadcast(Model $model, string $action): void
    {
        $entity = match (true) {
            $model instanceof Category => 'category',
            $model instanceof MenuItem => 'menu_item',
            $model instanceof RestaurantTable => 'table',
            $model instanceof TableSession => 'table_session',
            $model instanceof Setting => 'setting',
            $model instanceof User => 'staff',
            $model instanceof Invoice => 'invoice',
            default => null,
        };

        if ($entity === null) {
            return;
        }

        DB::afterCommit(function () use ($entity, $action, $model): void {
            SafeBroadcast::run(
                fn () => event(new RestaurantDataChanged($entity, $action, $model->getKey())),
                RestaurantDataChanged::class
            );
        });
    }
}
