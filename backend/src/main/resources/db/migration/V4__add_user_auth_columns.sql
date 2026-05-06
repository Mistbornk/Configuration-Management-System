ALTER TABLE users
    ADD COLUMN password_hash varchar(255),
    ADD COLUMN is_active boolean NOT NULL DEFAULT true,
    ADD COLUMN last_login_at timestamp,
    DROP COLUMN IF EXISTS email;

CREATE INDEX idx_users_username ON users(username);
