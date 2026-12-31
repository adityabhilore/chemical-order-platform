-- AlterTable
ALTER TABLE "ContentPage" ADD COLUMN     "contentUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Existing pages: their text last changed at their last save.
UPDATE "ContentPage" SET "contentUpdatedAt" = "updatedAt";

-- New default titles for the two policies shown in the main menu. Only rows that still
-- have the old default are renamed, so a title the admin typed is kept.
UPDATE "ContentPage" SET "title" = 'Privacy Policy' WHERE "key" = 'PRIVACY' AND "title" = 'Privacy policy';
UPDATE "ContentPage" SET "title" = 'Return & Refund Policy' WHERE "key" = 'RETURNS' AND "title" = 'Returns and refunds';
