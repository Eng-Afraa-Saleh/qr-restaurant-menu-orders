# QR Restaurant Menu & Orders

A bilingual (Arabic/English) QR-based restaurant menu and ordering system.

## Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Laravel API, Sanctum authentication
- Realtime: Laravel Reverb / Laravel Echo
- Database: MySQL

## Requirements

- Node.js (current LTS) and npm
- PHP version supported by the installed Laravel dependencies
- Composer
- MySQL
- A local network connection when customers scan table QR codes from phones

## Backend setup

In PowerShell:

```powershell
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Configure the database credentials and network addresses in `backend/.env`. Set strong, unique passwords for the seeded manager, kitchen, and cashier accounts. Configure the matching Reverb app credentials and the frontend origins before exposing the service on a network.

Then run:

```powershell
php artisan migrate --seed
php artisan storage:link
php artisan serve --host 0.0.0.0
```

Run Reverb in a separate terminal:

```powershell
cd backend
php artisan reverb:start --host=0.0.0.0 --port=8080
```

## Frontend setup

From the repository root:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL` to the Laravel API base URL (including `/api/v1`). Set the Vite Reverb variables to match the backend Reverb configuration. Restart Vite after changing environment variables.

## Validation

Frontend:

```powershell
npm run lint
npm run build
```

Backend:

```powershell
cd backend
php artisan route:list
php artisan migrate:status
php artisan test
```

## Staff workspaces

- Manager: restaurant administration and kitchen display.
- Kitchen: order queue and order-status workflow.
- Cashier: authentication is available; invoice/payment workspace is not yet implemented.

## Network deployment notes

- Set `APP_DEBUG=false` in production.
- Use HTTPS for customer and staff traffic.
- Restrict CORS origins to trusted frontend origins.
- Do not commit `.env` files, credentials, or generated caches.
- Configure a stable LAN hostname/IP for QR URLs and Reverb.
- Back up the database and uploaded menu images regularly.
