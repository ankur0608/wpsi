CREATE TABLE "HtmlLesson" (
    "id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "topic" VARCHAR(120) NOT NULL,
    "description" VARCHAR(600),
    "html" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HtmlLesson_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HtmlLesson_isPublished_createdAt_idx" ON "HtmlLesson"("isPublished", "createdAt");
