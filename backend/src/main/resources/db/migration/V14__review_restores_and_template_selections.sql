-- Restoring an earlier version and changing a project's templates now go through a change request too.
ALTER TABLE change_requests DROP CONSTRAINT chk_change_requests_target_kind;
ALTER TABLE change_requests
    ADD CONSTRAINT chk_change_requests_target_kind
        CHECK (target_kind IN ('override', 'template', 'restore', 'selection'));
