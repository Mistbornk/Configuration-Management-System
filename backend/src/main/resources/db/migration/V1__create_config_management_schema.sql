CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username varchar(100) NOT NULL UNIQUE,
    email varchar(255) UNIQUE,
    created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_code varchar(100) NOT NULL UNIQUE,
    project_name varchar(255) NOT NULL,
    created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE sites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    site_code varchar(100) NOT NULL UNIQUE,
    site_name varchar(255) NOT NULL,
    created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE environments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    env_code varchar(50) NOT NULL UNIQUE,
    env_name varchar(100) NOT NULL,
    created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE scopes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id),
    site_id uuid REFERENCES sites(id),
    environment_id uuid REFERENCES environments(id),
    parent_id uuid REFERENCES scopes(id),
    created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX idx_scopes_project ON scopes(project_id);
CREATE INDEX idx_scopes_project_site ON scopes(project_id, site_id);
CREATE INDEX idx_scopes_project_environment ON scopes(project_id, environment_id);
CREATE INDEX idx_scopes_project_site_environment ON scopes(project_id, site_id, environment_id);

CREATE UNIQUE INDEX uq_scopes_project_level
    ON scopes(project_id)
    WHERE site_id IS NULL AND environment_id IS NULL;

CREATE UNIQUE INDEX uq_scopes_environment_level
    ON scopes(project_id, environment_id)
    WHERE site_id IS NULL AND environment_id IS NOT NULL;

CREATE UNIQUE INDEX uq_scopes_site_level
    ON scopes(project_id, site_id)
    WHERE site_id IS NOT NULL AND environment_id IS NULL;

CREATE UNIQUE INDEX uq_scopes_site_environment_level
    ON scopes(project_id, site_id, environment_id)
    WHERE site_id IS NOT NULL AND environment_id IS NOT NULL;

CREATE TABLE user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id),
    role varchar(50) NOT NULL,
    project_id uuid REFERENCES projects(id),
    scope_id uuid REFERENCES scopes(id),
    created_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT chk_user_roles_role
        CHECK (role IN ('reader', 'writer', 'approver', 'admin')),
    CONSTRAINT uq_user_roles_user_role_project_scope
        UNIQUE (user_id, role, project_id, scope_id)
);

CREATE TABLE configurations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name varchar(255) NOT NULL,
    format varchar(20) NOT NULL,
    raw_content text NOT NULL,
    parsed_content jsonb NOT NULL,
    version int NOT NULL DEFAULT 1,
    status varchar(20) NOT NULL,
    created_by uuid REFERENCES users(id),
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT chk_configurations_format
        CHECK (format IN ('yaml', 'json')),
    CONSTRAINT chk_configurations_status
        CHECK (status IN ('draft', 'active', 'archived')),
    CONSTRAINT chk_configurations_version_positive
        CHECK (version > 0)
);

CREATE INDEX idx_configurations_status ON configurations(status);
CREATE INDEX idx_configurations_name_version ON configurations(name, version);

CREATE TABLE project_configuration_sources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id),
    template_config_id uuid NOT NULL REFERENCES configurations(id),
    priority int NOT NULL DEFAULT 100,
    enabled boolean NOT NULL DEFAULT true,
    created_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT uq_project_configuration_sources_project_template
        UNIQUE (project_id, template_config_id)
);

CREATE INDEX idx_project_configuration_sources_project_priority
    ON project_configuration_sources(project_id, priority);

CREATE TABLE configuration_overrides (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id),
    scope_id uuid NOT NULL REFERENCES scopes(id),
    config_key varchar(255) NOT NULL,
    value jsonb,
    is_deleted boolean NOT NULL DEFAULT false,
    created_by uuid REFERENCES users(id),
    created_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT uq_configuration_overrides_project_scope_key
        UNIQUE (project_id, scope_id, config_key),
    CONSTRAINT chk_configuration_overrides_value_or_delete
        CHECK (is_deleted = true OR value IS NOT NULL)
);

CREATE TABLE rendered_configs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id),
    scope_id uuid NOT NULL REFERENCES scopes(id),
    content jsonb NOT NULL,
    content_hash varchar(128) NOT NULL,
    rendered_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX idx_rendered_configs_project_scope ON rendered_configs(project_id, scope_id);

CREATE TABLE change_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id),
    scope_id uuid NOT NULL REFERENCES scopes(id),
    requester_id uuid NOT NULL REFERENCES users(id),
    approver_id uuid REFERENCES users(id),
    status varchar(20) NOT NULL,
    reason text,
    created_at timestamp NOT NULL DEFAULT now(),
    reviewed_at timestamp,
    applied_at timestamp,
    CONSTRAINT chk_change_requests_status
        CHECK (status IN ('pending', 'approved', 'rejected', 'applied'))
);

CREATE INDEX idx_change_requests_project_status ON change_requests(project_id, status);
CREATE INDEX idx_change_requests_scope ON change_requests(scope_id);
CREATE INDEX idx_change_requests_requester ON change_requests(requester_id);

CREATE TABLE audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id uuid REFERENCES users(id),
    action varchar(50) NOT NULL,
    target_type varchar(50) NOT NULL,
    target_id uuid NOT NULL,
    before_data jsonb,
    after_data jsonb,
    created_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT chk_audit_logs_action
        CHECK (action IN ('create', 'update', 'delete', 'approve', 'reject', 'apply', 'render')),
    CONSTRAINT chk_audit_logs_target_type
        CHECK (target_type IN ('template', 'override', 'change_request', 'rendered_config'))
);

CREATE INDEX idx_audit_logs_target ON audit_logs(target_type, target_id);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
