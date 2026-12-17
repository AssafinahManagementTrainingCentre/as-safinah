-- Existing Development projects already applied the original migration.
-- Align their column defaults with fresh installs without changing configured rows.
alter table public.reply_settings
  alter column test_recipient set default '',
  alter column alert_email set default '',
  alter column reply_to set default '';
