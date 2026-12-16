# Existing Development project upgrade

The SQL file in this folder is for the existing personal Development project only. It is not part of the canonical fresh-project migration set in `supabase/migrations` and must not be applied to the centre's project.

The Development database already has the course, payment, delivery, and paid-access tables, but has no Supabase CLI migration history or the main branch's contacts and reply queue. The upgrade adds only the verified form's fields and service-role RPC. It keeps all existing applications, reference numbers, price snapshots, payment records, delivery records, and access grants. It does not enable automatic email or change payment settings.

Before applying it, use a backup of the Development database and confirm the project's schema. Run the entire SQL file as one transaction in the Development SQL Editor. The script checks its expected tables and stops if it sees the main branch's contacts or reader tables. Afterward, deploy `submit-verified-application` from the integration branch to the same Development project, keeping the existing Turnstile and test-only Sham Cash secrets. The old `submit-application` remains available for the previous test form. Only then point a local browser preview at the Development endpoint. Do not update GitHub Pages during this check.

Local validation uses an in-memory PostgreSQL-compatible copy: all Development migrations, an existing application, this upgrade, and submissions for all seven programmes through the Edge Function handler. The test also checks price snapshots, delivery queues, and that `anon` cannot call the new RPC.
