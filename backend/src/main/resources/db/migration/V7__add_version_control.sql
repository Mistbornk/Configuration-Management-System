CREATE TABLE change_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    type varchar(20) NOT NULL,
    actor_id uuid REFERENCES users(id),
    cr_id uuid REFERENCES change_requests(id),
    title text,
    notes text,
    created_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT chk_change_sessions_type
        CHECK (type IN ('cr', 'direct', 'rollback', 'system'))
);

CREATE INDEX idx_change_sessions_actor ON change_sessions(actor_id);
CREATE INDEX idx_change_sessions_cr ON change_sessions(cr_id);
CREATE INDEX idx_change_sessions_created_at ON change_sessions(created_at DESC);

CREATE TABLE configuration_override_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES change_sessions(id),
    project_id uuid NOT NULL REFERENCES projects(id),
    scope_id uuid NOT NULL REFERENCES scopes(id),
    config_key varchar(255) NOT NULL,
    before_value jsonb,
    after_value jsonb,
    before_deleted boolean NOT NULL DEFAULT false,
    after_deleted boolean NOT NULL DEFAULT false,
    created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX idx_override_history_session
    ON configuration_override_history(session_id);
CREATE INDEX idx_override_history_project_scope_key
    ON configuration_override_history(project_id, scope_id, config_key, created_at DESC);

CREATE TABLE configuration_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    configuration_id uuid NOT NULL REFERENCES configurations(id),
    version int NOT NULL,
    session_id uuid REFERENCES change_sessions(id),
    raw_content text NOT NULL,
    parsed_content jsonb NOT NULL,
    created_by uuid REFERENCES users(id),
    created_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT uq_configuration_snapshots_config_version
        UNIQUE (configuration_id, version)
);

CREATE INDEX idx_configuration_snapshots_config
    ON configuration_snapshots(configuration_id, version DESC);

ALTER TABLE change_requests
    ADD COLUMN session_id uuid REFERENCES change_sessions(id);
