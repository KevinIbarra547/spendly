-- Rollback for 0001_accounts_wallet_ledger_turns.sql (issue #77).
-- Drops everything 0001 created. DESTROYS all account, wallet and ledger data: run only on a database
-- that has been backed up (A.9 backups), or on an empty development database.

BEGIN;

ALTER TABLE IF EXISTS users DROP CONSTRAINT IF EXISTS users_starting_cash_grant_ledger_fkey;

DROP TABLE IF EXISTS ledger_entries;
DROP FUNCTION IF EXISTS ledger_entries_append_only();
DROP TABLE IF EXISTS game_turns;
DROP TABLE IF EXISTS macro_snapshots;
DROP TABLE IF EXISTS wallets;
DROP TABLE IF EXISTS recovery_codes;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;

COMMIT;
