-- AlterTable: one generic metadata column
ALTER TABLE "specimen" ADD COLUMN "metadata" JSONB NOT NULL DEFAULT '{}';

-- Copy the tribe values into it
UPDATE "specimen" SET "metadata" = jsonb_build_object('tribe', "tribe", 'crossTribes', to_jsonb("crossTribes"))
WHERE "tribe" IS NOT NULL;

-- Drop the two dedicated columns
ALTER TABLE "specimen" DROP COLUMN "tribe",
DROP COLUMN "crossTribes";
