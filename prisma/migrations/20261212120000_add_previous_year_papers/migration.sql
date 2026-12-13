CREATE TYPE "PyqLanguage" AS ENUM ('English', 'Gujarati', 'Hindi');

CREATE TABLE "PreviousYearPaper" (
    "id" UUID NOT NULL,
    "examId" VARCHAR(32) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "year" INTEGER NOT NULL,
    "language" "PyqLanguage" NOT NULL,
    "description" TEXT,
    "pdfUrl" TEXT NOT NULL,
    "answerKeyUrl" TEXT,
    "sourceUrl" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PreviousYearPaper_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PreviousYearPaper_isPublished_year_id_idx" ON "PreviousYearPaper"("isPublished", "year", "id");
CREATE INDEX "PreviousYearPaper_examId_isPublished_year_id_idx" ON "PreviousYearPaper"("examId", "isPublished", "year", "id");
