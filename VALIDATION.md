# Release Validation

Edition: Crafty Online Store + PhonePe
Version: `0.8.0-beta.1`

Validated in the packaging environment:

- Prettier formatting
- ESLint
- Strict TypeScript
- 92 built-in tests, including six commerce tests
- Prisma schema parsed with the matching local Prisma 7.8 schema tooling: 58 models and 32 enums
- Next.js 16 Webpack production compilation and route generation
- Production and complete dependency audits: zero known vulnerabilities
- HTTP 200: `/`, `/shop`, `/cart`, `/checkout`, `/sign-in`
- HTTP 401 for a PhonePe webhook without valid authentication

Not executed in the packaging environment:

- A live PostgreSQL migration or transaction
- PhonePe UAT or a real payment
- A real authenticated PhonePe webhook

Run `npm run db:generate`, `npm run db:deploy`, and full PhonePe UAT before enabling online commerce in production.
