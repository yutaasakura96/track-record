-- Before Applied an application sends one 職務経歴書, as it sends one 履歴書 (0037):
-- the main one or its own, never both. The two guards are replaced in place with
-- one that covers both kinds and names the kind it refused in the constraint, so
-- a Worker reading 'application_one_rirekisho' still reads it for a 履歴書. The
-- triggers are unchanged: they already fire on every row these functions read.
CREATE OR REPLACE FUNCTION application_one_rirekisho_guard() RETURNS trigger AS $$
DECLARE
  chosen_step text;
  new_kind text;
  new_tailored boolean;
BEGIN
  IF NEW.removed_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT current_step INTO chosen_step FROM applications WHERE id = NEW.application_id FOR UPDATE;
  IF chosen_step <> 'not_applied' THEN
    RETURN NEW;
  END IF;

  SELECT kind::text, job_description IS NOT NULL INTO new_kind, new_tailored
  FROM renders WHERE id = NEW.render_id AND kind IN ('rirekisho', 'shokumu_keirekisho');
  IF new_kind IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM application_documents AS d
    JOIN renders AS r ON r.id = d.render_id
    WHERE d.application_id = NEW.application_id
      AND d.removed_at IS NULL
      AND d.id <> NEW.id
      AND r.kind::text = new_kind
      AND (r.job_description IS NOT NULL) <> new_tailored
  ) THEN
    IF new_kind = 'rirekisho' THEN
      RAISE EXCEPTION 'application_one_rirekisho'
        USING ERRCODE = '23505', CONSTRAINT = 'application_one_rirekisho';
    END IF;
    RAISE EXCEPTION 'application_one_shokumu'
      USING ERRCODE = '23505', CONSTRAINT = 'application_one_shokumu';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE OR REPLACE FUNCTION application_return_one_rirekisho_guard() RETURNS trigger AS $$
DECLARE
  doubled text;
BEGIN
  IF NEW.current_step <> 'not_applied' OR OLD.current_step = 'not_applied' THEN
    RETURN NEW;
  END IF;

  SELECT r.kind::text INTO doubled
  FROM application_documents AS d
  JOIN renders AS r ON r.id = d.render_id
  WHERE d.application_id = NEW.id AND d.removed_at IS NULL AND r.kind IN ('rirekisho', 'shokumu_keirekisho')
  GROUP BY r.kind
  HAVING bool_or(r.job_description IS NULL) AND bool_or(r.job_description IS NOT NULL)
  ORDER BY r.kind
  LIMIT 1;

  IF doubled = 'rirekisho' THEN
    RAISE EXCEPTION 'application_one_rirekisho'
      USING ERRCODE = '23505', CONSTRAINT = 'application_one_rirekisho';
  ELSIF doubled = 'shokumu_keirekisho' THEN
    RAISE EXCEPTION 'application_one_shokumu'
      USING ERRCODE = '23505', CONSTRAINT = 'application_one_shokumu';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
