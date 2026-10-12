# Vinext Cloudflare adapters

The Node application keeps its existing SQLite schema and client. The Worker uses a separate PostgreSQL schema and Prisma client through Hyperdrive so interactive `$transaction` callbacks use PostgreSQL transactions. Each Worker model operation creates and disconnects a client; each transaction uses one client for its whole callback. The generated PostgreSQL client and initial schema migration are prepared, but no Hyperdrive binding has been added and the migration has not been applied. Existing SQLite data has not been copied. D1 is not used because Prisma's D1 adapter does not preserve these transactions.

## R2 uploads

The Worker path requires the `UPLOADS` R2 binding. Add it to the Worker configuration after provisioning the bucket in your Cloudflare account:

```jsonc
"r2_buckets": [{ "binding": "UPLOADS", "bucket_name": "<your-existing-bucket>" }]
```

The application continues to enforce the existing 25 MiB upload limit and download authorization. Keep the bucket private; do not attach a public R2 domain. The binding is optional for Node and local development.

## Worker email

`wrangler.jsonc` declares the `EMAIL` `send_email` binding. Configure `SMTP_FROM` as an address on a sender domain verified with Cloudflare Email Service, and restrict `allowed_sender_addresses` to that exact address before production. Worker mail uses this binding, while Node continues to use the complete SMTP configuration. No SMTP credentials are needed for the Worker path.

Neither the bucket nor a verified sender domain/address is provisioned by this repository change.
