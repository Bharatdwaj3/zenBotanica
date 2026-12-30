-- Botanical names for the specimen table (data is kept; plain renames)
ALTER TYPE "Genre" RENAME TO "Kind";
ALTER TABLE "specimen" RENAME COLUMN "genre" TO "kind";
ALTER TABLE "specimen" RENAME COLUMN "totalCopies" TO "totalStock";
ALTER TABLE "specimen" RENAME COLUMN "availableCopies" TO "availableStock";
ALTER TABLE "specimen" RENAME COLUMN "weeklyRead" TO "weeklyBloom";
