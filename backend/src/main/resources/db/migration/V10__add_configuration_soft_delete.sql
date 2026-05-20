-- Templates are soft-deleted so their version snapshots stay referentially
-- valid and the deletion remains visible in version history.
ALTER TABLE configurations ADD COLUMN deleted_at timestamp;
