-- Rollback for 0002_businesses.sql (issue #142).
-- Drops only what 0002 created. DESTROYS all business data: run only on a database that has been
-- backed up (A.9 backups), or on an empty development database.

BEGIN;

DROP TABLE IF EXISTS businesses;
DROP TABLE IF EXISTS business_catalog;

COMMIT;
