CREATE TABLE payment_trackers (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  snapshot jsonb NOT NULL
);
CREATE INDEX payment_trackers_user_id_idx ON payment_trackers (user_id);
CREATE TRIGGER payment_trackers_feed AFTER INSERT OR UPDATE OR DELETE ON payment_trackers
  FOR EACH ROW EXECUTE FUNCTION record_ledger_change('tracker');
