-- AlterTable
ALTER TABLE "DayExercise" DROP COLUMN "targetReps";

-- AlterTable
ALTER TABLE "SplitDay" ALTER COLUMN "targetReps" DROP NOT NULL,
ALTER COLUMN "targetReps" DROP DEFAULT;

