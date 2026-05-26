ALTER TABLE configuration_overrides
ADD COLUMN template_config_id uuid REFERENCES configurations(id);

ALTER TABLE configuration_override_history
ADD COLUMN template_config_id uuid REFERENCES configurations(id);

DROP INDEX IF EXISTS idx_override_history_project_scope_key;

ALTER TABLE configuration_overrides
DROP CONSTRAINT IF EXISTS uq_configuration_overrides_project_scope_key;

DELETE FROM configuration_overrides
WHERE template_config_id IS NULL;

ALTER TABLE configuration_overrides
ALTER COLUMN template_config_id SET NOT NULL;

ALTER TABLE configuration_overrides
ADD CONSTRAINT uq_configuration_overrides_project_scope_template_key
    UNIQUE (project_id, scope_id, template_config_id, config_key);

CREATE INDEX idx_override_history_project_scope_template_key
    ON configuration_override_history(project_id, scope_id, template_config_id, config_key, created_at DESC);
