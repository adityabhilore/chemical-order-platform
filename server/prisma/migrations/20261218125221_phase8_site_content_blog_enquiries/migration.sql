-- CreateEnum
CREATE TYPE "ContentPageKey" AS ENUM ('ABOUT', 'PRIVACY', 'RETURNS', 'TERMS', 'SHIPPING');

-- CreateEnum
CREATE TYPE "BlogPostStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'CLOSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'ENQUIRY_ADMIN';
ALTER TYPE "NotificationType" ADD VALUE 'ENQUIRY_CUSTOMER';

-- AlterTable
ALTER TABLE "NotificationLog" ADD COLUMN     "enquiryId" UUID;

-- CreateTable
CREATE TABLE "SiteSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "brandName" TEXT NOT NULL DEFAULT 'Bhilore',
    "tagline" TEXT,
    "logoUrl" TEXT,
    "logoPublicId" TEXT,
    "phone" TEXT,
    "whatsappNumber" TEXT,
    "email" TEXT,
    "addressLine" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "mapUrl" TEXT,
    "openingHours" TEXT,
    "gstin" TEXT,
    "instagramUrl" TEXT,
    "facebookUrl" TEXT,
    "linkedinUrl" TEXT,
    "youtubeUrl" TEXT,
    "xUrl" TEXT,
    "announcement" TEXT,
    "heroTitle" TEXT,
    "heroSubtitle" TEXT,
    "heroImageUrl" TEXT,
    "heroImagePublicId" TEXT,
    "heroImageAlt" TEXT,
    "highlights" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" UUID,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentPage" (
    "key" "ContentPageKey" NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentPage_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "BlogPost" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "excerpt" TEXT,
    "content" TEXT NOT NULL DEFAULT '',
    "coverImageUrl" TEXT,
    "coverImagePublicId" TEXT,
    "coverImageAlt" TEXT,
    "tags" TEXT[],
    "status" "BlogPostStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "authorId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlogPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "companyName" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "message" TEXT NOT NULL,
    "productId" UUID,
    "productName" TEXT,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "internalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BlogPost_slug_key" ON "BlogPost"("slug");

-- CreateIndex
CREATE INDEX "BlogPost_status_publishedAt_idx" ON "BlogPost"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "Enquiry_status_createdAt_idx" ON "Enquiry"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Enquiry_productId_idx" ON "Enquiry"("productId");

-- CreateIndex
CREATE INDEX "NotificationLog_enquiryId_idx" ON "NotificationLog"("enquiryId");

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "Enquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogPost" ADD CONSTRAINT "BlogPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------
-- Added by hand (Prisma cannot express these)
-- ---------------------------------------------------------------------

-- Site settings: exactly one row
ALTER TABLE "SiteSettings" ADD CONSTRAINT "SiteSettings_single_row_chk" CHECK ("id" = 1);

-- A published post always has a publish date
ALTER TABLE "BlogPost" ADD CONSTRAINT "BlogPost_published_date_chk"
  CHECK ("status" <> 'PUBLISHED' OR "publishedAt" IS NOT NULL);

-- Enquiry email stored in lower case, like user emails
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_email_lowercase_chk" CHECK ("email" = lower("email"));

-- The settings row and the five page slots exist from the start: empty and unpublished,
-- so nothing appears on the website until the owner writes it (no invented content).
INSERT INTO "SiteSettings" ("id", "updatedAt") VALUES (1, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO "ContentPage" ("key", "title", "updatedAt") VALUES
  ('ABOUT', 'About us', CURRENT_TIMESTAMP),
  ('PRIVACY', 'Privacy policy', CURRENT_TIMESTAMP),
  ('RETURNS', 'Returns and refunds', CURRENT_TIMESTAMP),
  ('TERMS', 'Terms and conditions', CURRENT_TIMESTAMP),
  ('SHIPPING', 'Shipping and delivery', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;
