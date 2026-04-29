ALTER TABLE configurations
DROP CONSTRAINT chk_configurations_format;

ALTER TABLE configurations
ADD CONSTRAINT chk_configurations_format
    CHECK (format IN ('yaml', 'json', 'properties'));
