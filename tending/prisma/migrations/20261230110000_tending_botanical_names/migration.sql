-- Botanical names for the tending tables (data is kept; plain renames)
ALTER TABLE "loan" RENAME TO "tending";
ALTER TABLE "tending" RENAME COLUMN "borrowedAt" TO "tendedAt";
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT table_name FROM information_schema.columns WHERE table_schema = current_schema() AND column_name = 'loanId' LOOP
    EXECUTE format('ALTER TABLE %I RENAME COLUMN "loanId" TO "tendingId"', r.table_name);
  END LOOP;
END $$;
