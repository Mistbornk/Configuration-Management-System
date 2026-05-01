ALTER TABLE configurations
ADD COLUMN kind varchar(20) NOT NULL DEFAULT 'configuration';

ALTER TABLE configurations
ADD CONSTRAINT chk_configurations_kind
    CHECK (kind IN ('configuration', 'template'));

CREATE INDEX idx_configurations_kind_updated_at
    ON configurations(kind, updated_at DESC);
