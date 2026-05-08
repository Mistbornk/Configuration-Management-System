CREATE TABLE template_types (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code varchar(50) NOT NULL UNIQUE,
    name varchar(100) NOT NULL,
    description text,
    created_at timestamp NOT NULL DEFAULT now()
);

INSERT INTO template_types (code, name, description)
VALUES
    ('general', 'General', 'Fallback type for templates created before type variants were introduced.'),
    ('db', 'DB', 'Database-related configuration variant.'),
    ('agent', 'Agent', 'Agent runtime configuration variant.'),
    ('login', 'Login', 'Login and authentication configuration variant.');

ALTER TABLE configurations
ADD COLUMN template_type_id uuid REFERENCES template_types(id);

UPDATE configurations
SET template_type_id = (SELECT id FROM template_types WHERE code = 'general')
WHERE kind = 'template' AND template_type_id IS NULL;

ALTER TABLE configurations
ADD CONSTRAINT chk_template_requires_template_type
    CHECK (kind <> 'template' OR template_type_id IS NOT NULL);

CREATE INDEX idx_configurations_template_type
    ON configurations(template_type_id)
    WHERE kind = 'template';
