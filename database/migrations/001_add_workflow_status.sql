ALTER TABLE workflows
ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'draft'
CHECK (status IN ('draft', 'active', 'inactive'));

UPDATE workflows
SET status = CASE
    WHEN is_active = TRUE THEN 'active'
    ELSE 'draft'
END
WHERE status = 'draft' AND is_active = TRUE;