-- 0001: accounts, wallet, ledger, macro snapshots, game turns (issue #77, A.11 card A of four).
-- Plain PostgreSQL 13+ only (gen_random_uuid() is core since 13). No Neon-only or Replit-only features.
-- Source of truth: SPEC.md A.11 (columns), A.22 LedgerTag + ledger effective-turn contract, A.9 (accounts).
-- Rules: UUID primary keys, timestamptz (UTC), signed integer cents (bigint), no float money.
-- Rollback: 0001_accounts_wallet_ledger_turns.down.sql

BEGIN;

-- ---------------------------------------------------------------- users (A.11 "User")
CREATE TABLE users (
  id                            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- A.9: 3–20 lowercase ASCII letters/digits/underscores, start/end with letter or digit, no "__".
  -- Stored already normalized (lowercase), so a plain UNIQUE is the normalized-unique constraint.
  username                      text        NOT NULL,
  password_hash                 text        NOT NULL,
  age_confirmed_at              timestamptz NOT NULL,
  age_policy_version            text        NOT NULL,
  role                          text        NOT NULL DEFAULT 'player',
  fresh_start_uses_consumed     integer     NOT NULL DEFAULT 0,
  lesson_0_completed_at         timestamptz NULL,
  starting_cash_grant_ledger_id uuid        NULL,  -- FK to ledger_entries added below (F22 one-time grant)
  username_changed_at           timestamptz NULL,
  version                       integer     NOT NULL DEFAULT 0,
  created_at                    timestamptz NOT NULL DEFAULT now(),
  deleted_at                    timestamptz NULL,
  CONSTRAINT users_username_key UNIQUE (username),
  CONSTRAINT users_username_format CHECK (
    username ~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$' AND position('__' IN username) = 0
  ),
  CONSTRAINT users_role_check CHECK (role IN ('admin', 'viewer', 'player')),  -- A.22 AccountMeResponse.role
  CONSTRAINT users_fresh_start_uses_nonneg CHECK (fresh_start_uses_consumed >= 0),
  CONSTRAINT users_starting_cash_grant_ledger_id_key UNIQUE (starting_cash_grant_ledger_id)
);

-- ---------------------------------------------------------------- sessions (A.11 "Session")
CREATE TABLE sessions (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  session_hash text        NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz NULL,
  CONSTRAINT sessions_session_hash_key UNIQUE (session_hash)
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- ---------------------------------------------------------------- recovery_codes (A.11 "RecoveryCode")
CREATE TABLE recovery_codes (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  code_hash  text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz NULL,
  CONSTRAINT recovery_codes_code_hash_key UNIQUE (code_hash)
);
CREATE INDEX recovery_codes_user_id_idx ON recovery_codes (user_id);

-- ---------------------------------------------------------------- wallets (A.11 "Wallet")
CREATE TABLE wallets (
  id                              uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                         uuid    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  balance_cents                   bigint  NOT NULL DEFAULT 0,  -- signed: a wallet may go below zero (F1)
  version                         integer NOT NULL DEFAULT 0,
  pending_overdraft_crossing      boolean NOT NULL DEFAULT false,
  pending_crossing_effective_turn integer NULL,
  last_overdraft_fee_week         integer NULL,
  CONSTRAINT wallets_user_id_key UNIQUE (user_id),
  CONSTRAINT wallets_id_user_id_key UNIQUE (id, user_id)  -- lets ledger_entries prove wallet/user agree
);

-- ---------------------------------------------------------------- macro_snapshots (A.11 "MacroSnapshot")
CREATE TABLE macro_snapshots (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id        text        NOT NULL,
  observation_date date        NOT NULL,
  value            numeric     NOT NULL,  -- FRED observation value (not money)
  retrieved_at     timestamptz NOT NULL,
  source_url       text        NOT NULL,
  stale            boolean     NOT NULL DEFAULT false,
  CONSTRAINT macro_snapshots_series_id_observation_date_key UNIQUE (series_id, observation_date)
);

-- ---------------------------------------------------------------- game_turns (A.11 "GameTurn")
CREATE TABLE game_turns (
  id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  turn_number        integer     NOT NULL,
  simulation_version text        NOT NULL,
  seed               text        NOT NULL,  -- A.14.1 rng01 joins key parts as UTF-8 text
  macro_snapshot_id  uuid        NULL REFERENCES macro_snapshots (id),
  status             text        NOT NULL,
  started_at         timestamptz NOT NULL DEFAULT now(),
  completed_at       timestamptz NULL,
  CONSTRAINT game_turns_user_id_turn_number_key UNIQUE (user_id, turn_number),
  CONSTRAINT game_turns_turn_number_positive CHECK (turn_number >= 1)
);

-- ---------------------------------------------------------------- ledger_entries (A.11 "LedgerEntry")
CREATE TABLE ledger_entries (
  id                     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                uuid        NOT NULL REFERENCES users (id),
  wallet_id              uuid        NOT NULL,
  turn_id                uuid        NULL REFERENCES game_turns (id),  -- null until the effective turn row exists
  effective_turn_number  integer     NOT NULL,
  effective_week_number  integer     NOT NULL,
  report_period_end_turn integer     NOT NULL,
  tag                    text        NOT NULL,
  amount_cents           bigint      NOT NULL,  -- signed: credit > 0, debit < 0
  balance_after_cents    bigint      NOT NULL,
  reference_type         text        NOT NULL,
  reference_id           uuid        NULL,
  idempotency_key        text        NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ledger_entries_wallet_user_fkey FOREIGN KEY (wallet_id, user_id) REFERENCES wallets (id, user_id),
  CONSTRAINT ledger_entries_id_user_id_key UNIQUE (id, user_id),
  -- A.22 LedgerTag: the only allowed values.
  CONSTRAINT ledger_entries_tag_check CHECK (tag IN (
    'business_receipts', 'inventory_purchase', 'sales_tax', 'platform_fee', 'rent_utilities',
    'personal_loan_proceeds', 'business_loan_proceeds', 'loan_principal', 'loan_interest',
    'debt_interest', 'overdraft_fee', 'starting_cash', 'fresh_start_credit', 'savings_deposit',
    'savings_withdrawal', 'business_slot_purchase', 'other_credits', 'other_debits'
  )),
  -- A.22 ledger effective-turn contract.
  CONSTRAINT ledger_entries_effective_turn_positive CHECK (effective_turn_number >= 1),
  CONSTRAINT ledger_entries_effective_week_check
    CHECK (effective_week_number = (effective_turn_number - 1) / 7 + 1),
  CONSTRAINT ledger_entries_report_period_check
    CHECK (report_period_end_turn = ((effective_turn_number + 29) / 30) * 30)
);
-- Unique (user_id, idempotency_key) where the key is present.
CREATE UNIQUE INDEX ledger_entries_user_id_idempotency_key_key
  ON ledger_entries (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX ledger_entries_wallet_id_created_at_idx ON ledger_entries (wallet_id, created_at);
CREATE INDEX ledger_entries_turn_id_idx ON ledger_entries (turn_id);

-- Append-only (A.11; F1 edge cases / D3: corrections are compensating entries, never edits).
-- The single allowed UPDATE is filling turn_id once, from NULL, when the effective GameTurn row is created
-- (A.11: "turn_id nullable until effective turn is created"). Every other UPDATE, every DELETE and TRUNCATE is refused.
CREATE FUNCTION ledger_entries_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.turn_id IS NULL
     AND NEW.turn_id IS NOT NULL
     AND (to_jsonb(NEW) - 'turn_id') = (to_jsonb(OLD) - 'turn_id') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'ledger_entries is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER ledger_entries_no_update_delete
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION ledger_entries_append_only();

CREATE TRIGGER ledger_entries_no_truncate
  BEFORE TRUNCATE ON ledger_entries
  FOR EACH STATEMENT EXECUTE FUNCTION ledger_entries_append_only();

-- User.starting_cash_grant_ledger_id → the grant's own ledger row (same user). Added after both tables exist.
ALTER TABLE users
  ADD CONSTRAINT users_starting_cash_grant_ledger_fkey
  FOREIGN KEY (starting_cash_grant_ledger_id, id) REFERENCES ledger_entries (id, user_id);

COMMIT;
