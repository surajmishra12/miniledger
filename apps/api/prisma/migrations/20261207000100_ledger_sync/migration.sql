ALTER TABLE people ADD COLUMN version integer NOT NULL DEFAULT 1;
ALTER TABLE repayments ADD COLUMN version integer NOT NULL DEFAULT 1;

CREATE TABLE ledger_changes (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  kind text NOT NULL,
  entity_id uuid NOT NULL,
  revision bigserial NOT NULL,
  data jsonb,
  PRIMARY KEY (user_id, kind, entity_id)
);
CREATE INDEX ledger_changes_user_id_revision_idx ON ledger_changes (user_id, revision);

CREATE TABLE ledger_operations (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  id uuid NOT NULL,
  digest text NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE FUNCTION bump_ledger_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.version := OLD.version + 1;
  RETURN NEW;
END;
$$;
CREATE TRIGGER people_version BEFORE UPDATE ON people
  FOR EACH ROW EXECUTE FUNCTION bump_ledger_version();
CREATE TRIGGER repayments_version BEFORE UPDATE ON repayments
  FOR EACH ROW EXECUTE FUNCTION bump_ledger_version();

CREATE FUNCTION record_ledger_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  row_data jsonb := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  owner_id uuid := (row_data->>'user_id')::uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = owner_id) THEN
    RETURN NULL;
  END IF;
  -- Keep committed revisions ordered for each account.
  PERFORM pg_advisory_xact_lock(hashtextextended(owner_id::text, 41));
  INSERT INTO ledger_changes (user_id, kind, entity_id, data)
  VALUES (owner_id, TG_ARGV[0], (row_data->>'id')::uuid,
    CASE WHEN TG_OP = 'DELETE' THEN NULL
         WHEN TG_ARGV[0] = 'tracker' THEN row_data->'snapshot'
         ELSE row_data - 'user_id' END)
  ON CONFLICT (user_id, kind, entity_id)
  DO UPDATE SET revision = EXCLUDED.revision, data = EXCLUDED.data;
  RETURN NULL;
END;
$$;

CREATE TRIGGER people_feed AFTER INSERT OR UPDATE OR DELETE ON people
  FOR EACH ROW EXECUTE FUNCTION record_ledger_change('person');
CREATE TRIGGER loans_feed AFTER INSERT OR UPDATE OR DELETE ON loans
  FOR EACH ROW EXECUTE FUNCTION record_ledger_change('loan');
CREATE TRIGGER repayments_feed AFTER INSERT OR UPDATE OR DELETE ON repayments
  FOR EACH ROW EXECUTE FUNCTION record_ledger_change('repayment');

INSERT INTO ledger_changes (user_id, kind, entity_id, data)
SELECT user_id, 'person', id, to_jsonb(p) - 'user_id' FROM people p
UNION ALL SELECT user_id, 'loan', id, to_jsonb(l) - 'user_id' FROM loans l
UNION ALL SELECT user_id, 'repayment', id, to_jsonb(r) - 'user_id' FROM repayments r;
