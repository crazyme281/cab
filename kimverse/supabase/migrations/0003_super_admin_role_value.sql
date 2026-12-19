-- Postgres cannot use a new enum value in the same transaction that adds it,
-- so the value lives in its own migration.
alter type user_role add value if not exists 'super_admin';
