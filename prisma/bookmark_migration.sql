-- Safe, non-destructive migration for BookmarkCollection and multi-type Bookmarks.
-- Does NOT touch Admin, ProviderApplication, or any other existing tables/columns.

CREATE TABLE IF NOT EXISTS "BookmarkCollection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "color" VARCHAR(24) NOT NULL DEFAULT 'blue',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookmarkCollection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BookmarkCollection_userId_name_key" ON "BookmarkCollection"("userId", "name");
CREATE INDEX IF NOT EXISTS "BookmarkCollection_userId_createdAt_idx" ON "BookmarkCollection"("userId", "createdAt");

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'BookmarkCollection_userId_fkey'
    ) THEN
        ALTER TABLE "BookmarkCollection"
            ADD CONSTRAINT "BookmarkCollection_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

ALTER TABLE "Bookmark"
    ALTER COLUMN "mcqId" DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS "itemType" VARCHAR(24) NOT NULL DEFAULT 'MCQ',
    ADD COLUMN IF NOT EXISTS "itemId" TEXT,
    ADD COLUMN IF NOT EXISTS "collectionId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Bookmark_userId_itemType_itemId_key" ON "Bookmark"("userId", "itemType", "itemId");
CREATE INDEX IF NOT EXISTS "Bookmark_userId_itemType_createdAt_idx" ON "Bookmark"("userId", "itemType", "createdAt");
CREATE INDEX IF NOT EXISTS "Bookmark_userId_collectionId_idx" ON "Bookmark"("userId", "collectionId");

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Bookmark_collectionId_fkey'
    ) THEN
        ALTER TABLE "Bookmark"
            ADD CONSTRAINT "Bookmark_collectionId_fkey"
            FOREIGN KEY ("collectionId") REFERENCES "BookmarkCollection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
