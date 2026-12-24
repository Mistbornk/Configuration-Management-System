ALTER TABLE configurations ADD COLUMN lock_version bigint NOT NULL DEFAULT 0;
ALTER TABLE configuration_overrides ADD COLUMN lock_version bigint NOT NULL DEFAULT 0;
