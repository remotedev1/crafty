# Crafty Online Store + PhonePe Edition

Version: `0.8.0-beta.1`

This archive includes the complete Crafty catalogue platform plus authenticated online purchasing.

## Online purchasing included

- Dependency-free guest cart stored in the browser
- Authenticated customer checkout
- Server-side price and stock verification
- Transactional inventory reservation
- PhonePe Standard Checkout v2
- OAuth access-token handling
- Payment creation and redirect
- Verified webhook processing
- Order-status reconciliation after redirect
- Idempotent payment and webhook processing
- Reservation expiry and release endpoint
- Customer order history and tracking
- Administrator order management and fulfilment
- Completed-sale and inventory-ledger posting
- Commerce settings for tax, shipping, reservation duration, and quantity limits

## Future payment gateways

The online-order, cart, inventory, sales, and fulfilment domains are independent from PhonePe. Add another gateway by implementing `PaymentProviderAdapter` under `src/modules/commerce/providers/` and registering it in the provider registry.

## Before production

Complete PhonePe UAT for success, failure, pending, delayed callback, duplicate webhook, and reservation-expiry scenarios. Keep online commerce disabled until credentials, HTTPS URLs, webhook authentication, and the scheduled expiry endpoint are configured.
