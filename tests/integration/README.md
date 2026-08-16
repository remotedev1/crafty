# Database integration tests

These tests execute real Prisma/PostgreSQL transactions and intentionally mutate data. They are disabled by default.

Use a dedicated disposable/test database. Do not point `DATABASE_URL` at production.

## Run all database integration tests

PowerShell:

```powershell
$env:RUN_DB_INTEGRATION_TESTS="true"
npm run test:integration
```

Windows Command Prompt:

```bat
set RUN_DB_INTEGRATION_TESTS=true
npm run test:integration
```

macOS/Linux:

```bash
RUN_DB_INTEGRATION_TESTS=true npm run test:integration
```

## Part 1: inventory only

```powershell
$env:RUN_DB_INTEGRATION_TESTS="true"
npm run test:integration:inventory
```

The inventory suite creates unique fixture users/products/variants/inventory records and cleans them up after each test. It verifies persistence, movement history, audit history, idempotency, reserved-stock protection, transaction rollback, and optimistic version checks.
