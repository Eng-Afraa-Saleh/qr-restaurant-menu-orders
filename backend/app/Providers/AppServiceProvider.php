<?php

namespace App\Providers;

use App\Models\Category;
use App\Models\Invoice;
use App\Models\MenuItem;
use App\Models\RestaurantTable;
use App\Models\Setting;
use App\Models\User;
use App\Observers\RestaurantDataObserver;
use App\Models\Order;
use App\Models\TableSession;
use App\Policies\InvoicePolicy;
use App\Policies\OrderPolicy;
use App\Policies\TableSessionPolicy;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Model::shouldBeStrict(! $this->app->isProduction());

        foreach ([Category::class, MenuItem::class, RestaurantTable::class, Setting::class, User::class, TableSession::class, Invoice::class] as $model) {
            $model::observe(RestaurantDataObserver::class);
        }

        Gate::policy(Order::class, OrderPolicy::class);
        Gate::policy(TableSession::class, TableSessionPolicy::class);
        Gate::policy(Invoice::class, InvoicePolicy::class);

        RateLimiter::for('auth-login', function (Request $request): Limit {
            $username = strtolower((string) $request->input('username', ''));

            return Limit::perMinute(10)->by($username.'|'.$request->ip());
        });

        RateLimiter::for('customer-orders', function (Request $request): Limit {
            $token = (string) $request->route('qrToken', 'unknown');

            return Limit::perMinute(20)->by($token.'|'.$request->ip());
        });
    }
}
