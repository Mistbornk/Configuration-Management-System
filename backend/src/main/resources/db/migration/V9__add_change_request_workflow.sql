-- change_requests was modelled for override-only changes; widen it so a CR can
-- also target a template, and carry the proposed (not-yet-applied) payload.
ALTER TABLE change_requests ALTER COLUMN project_id DROP NOT NULL;
ALTER TABLE change_requests ALTER COLUMN scope_id DROP NOT NULL;

ALTER TABLE change_requests
    ADD COLUMN target_kind varchar(20) NOT NULL DEFAULT 'override',
    ADD COLUMN configuration_id uuid REFERENCES configurations(id),
    ADD COLUMN title text,
    ADD COLUMN proposed_payload jsonb;

ALTER TABLE change_requests
    ADD CONSTRAINT chk_change_requests_target_kind
        CHECK (target_kind IN ('override', 'template'));

-- GitHub-PR-style conversation: user comments interleaved with lifecycle events.
CREATE TABLE change_request_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    change_request_id uuid NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    author_id uuid REFERENCES users(id),
    event_type varchar(20) NOT NULL DEFAULT 'comment',
    body text,
    created_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT chk_cr_comment_event
        CHECK (event_type IN ('comment', 'opened', 'approved', 'rejected'))
);

CREATE INDEX idx_cr_comments_request
    ON change_request_comments(change_request_id, created_at);
