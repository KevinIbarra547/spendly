-- 0002: business catalog and player businesses (issue #142; unblocks #83).
-- Plain PostgreSQL 13+ only. No Neon-only or Replit-only features.
-- Source of truth: SPEC.md A.11 rows "BusinessCatalog" and "Business"; A.2 catalog (base types, models,
-- price scale, cost ratio) and "Make Your Own" (custom businesses: catalog_id null, price_scale 1.00).
-- Column types the spec leaves open were decided by Ethan on #142:
--   price_scale NUMERIC(4,2), cost_ratio NUMERIC(3,2), catalog_version text,
--   slot_number a plain 1-or-2 integer (a business_slots table comes in a later card),
--   slug limited to lowercase kebab-case.
-- Rules: UUID primary keys, timestamptz (UTC), integer cents (bigint), no float money.
-- No hard delete of a business in MVP: closing sets active=false and closed_at (A.11 data rules).
-- Rollback: 0002_businesses.down.sql

BEGIN;

-- ---------------------------------------------------------------- business_catalog (A.11 "BusinessCatalog")
CREATE TABLE business_catalog (
  id               uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             text         NOT NULL,
  name             text         NOT NULL,
  base_type        text         NOT NULL,
  model            text         NOT NULL,
  price_scale      numeric(4,2) NOT NULL,  -- A.2 template multiplier, e.g. 1.00, 1.50, 20.00
  visitors_per_day integer      NOT NULL,
  job_cap          integer      NULL,      -- services only
  pack_size        integer      NULL,      -- goods only (restock pack units)
  cost_ratio       numeric(3,2) NOT NULL,  -- A.2 unit supply-cost ratio: 0.30 / 0.65 / 0
  mvp_enabled      boolean      NOT NULL DEFAULT true,
  asset_key        text         NOT NULL,
  catalog_version  text         NOT NULL,
  CONSTRAINT business_catalog_slug_key UNIQUE (slug),
  CONSTRAINT business_catalog_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT business_catalog_base_type_check CHECK (base_type IN ('make_goods', 'resell', 'service')),
  CONSTRAINT business_catalog_model_check CHECK (model IN ('online', 'physical')),
  CONSTRAINT business_catalog_price_scale_positive CHECK (price_scale > 0),
  CONSTRAINT business_catalog_visitors_nonneg CHECK (visitors_per_day >= 0),
  CONSTRAINT business_catalog_job_cap_nonneg CHECK (job_cap IS NULL OR job_cap >= 0),
  CONSTRAINT business_catalog_pack_size_nonneg CHECK (pack_size IS NULL OR pack_size >= 0),
  CONSTRAINT business_catalog_cost_ratio_range CHECK (cost_ratio >= 0 AND cost_ratio <= 1)
);

-- ---------------------------------------------------------------- businesses (A.11 "Business")
CREATE TABLE businesses (
  id              uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  catalog_id      uuid         NULL REFERENCES business_catalog (id),  -- null for a custom business
  name            text         NOT NULL,
  base_type       text         NOT NULL,
  model           text         NOT NULL,
  price_cents     bigint       NOT NULL,
  price_scale     numeric(4,2) NOT NULL,
  unit_cost_cents bigint       NOT NULL,
  inventory_units integer      NOT NULL DEFAULT 0,
  job_cap         integer      NULL,
  slot_number     integer      NOT NULL,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  closed_at       timestamptz  NULL,
  active          boolean      NOT NULL DEFAULT true,
  version         integer      NOT NULL DEFAULT 0,
  CONSTRAINT businesses_base_type_check CHECK (base_type IN ('make_goods', 'resell', 'service')),
  CONSTRAINT businesses_model_check CHECK (model IN ('online', 'physical')),
  CONSTRAINT businesses_price_cents_min CHECK (price_cents >= 1),  -- A.2: $0.01 minimum price
  CONSTRAINT businesses_price_scale_positive CHECK (price_scale > 0),
  CONSTRAINT businesses_unit_cost_nonneg CHECK (unit_cost_cents >= 0),
  CONSTRAINT businesses_inventory_nonneg CHECK (inventory_units >= 0),
  CONSTRAINT businesses_job_cap_nonneg CHECK (job_cap IS NULL OR job_cap >= 0),
  CONSTRAINT businesses_slot_number_check CHECK (slot_number IN (1, 2)),
  -- Closing a business sets active=false and closed_at together; an open business has neither.
  CONSTRAINT businesses_closed_state_check CHECK (
    (active AND closed_at IS NULL) OR (NOT active AND closed_at IS NOT NULL)
  )
);
CREATE INDEX businesses_user_id_idx ON businesses (user_id);
CREATE INDEX businesses_catalog_id_idx ON businesses (catalog_id);

COMMIT;
