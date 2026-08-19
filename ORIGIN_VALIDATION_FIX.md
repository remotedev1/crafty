# Same-Origin Validation Fix

## Symptom
Running a suite from `/admin/testing` returned `403 Invalid request origin.` before any tests started.

## Root cause
`isSameOriginMutation()` compared the browser `Origin` only with `APP_URL` / `NEXT_PUBLIC_APP_URL`. In the demo environment the configured URL can be `127.0.0.1:3000` while the browser is opened through `localhost:3000`, another local port, a LAN hostname, or a trusted reverse proxy. Those requests are still genuinely same-origin from the browser's perspective but were rejected before the test runner could start.

## Fix
The origin guard now accepts an origin only when it matches one of these trusted request origins:

1. configured `APP_URL` / `NEXT_PUBLIC_APP_URL`;
2. the actual incoming request URL origin;
3. forwarded host/protocol only when `TRUST_PROXY=1`.

`Sec-Fetch-Site: cross-site` remains an immediate rejection. Invalid/malformed origins remain rejected.

## Regression coverage
Unit tests now verify configured origin, runtime demo origin, cross-site rejection, and explicitly trusted proxy origin behavior.
