ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS rc2_ref TEXT UNIQUE;

CREATE TABLE IF NOT EXISTS rc2_prescription_deliveries (
  prescription_id INTEGER PRIMARY KEY REFERENCES prescriptions(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_rc2_pending_deliveries
  ON rc2_prescription_deliveries(prescription_id) WHERE acknowledged_at IS NULL;

INSERT INTO rc2_prescription_deliveries (prescription_id)
SELECT id FROM prescriptions
WHERE rc2_ref IS NULL AND COALESCE(notes, '') NOT LIKE '[RC2 %'
  AND created_at >= NOW() - INTERVAL '7 days'
ON CONFLICT DO NOTHING;
