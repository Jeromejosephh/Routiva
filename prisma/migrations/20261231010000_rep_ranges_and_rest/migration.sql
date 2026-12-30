ALTER TABLE "User" ADD COLUMN "restSeconds" INTEGER NOT NULL DEFAULT 120;
ALTER TABLE "WorkoutSession" ADD COLUMN "plan" JSONB;
ALTER TABLE "DayExercise" ADD COLUMN "repMin" INTEGER, ADD COLUMN "repMax" INTEGER;

-- each exercise starts with its day's old rep goal
UPDATE "DayExercise" AS e
SET "repMin" = d."targetReps", "repMax" = d."targetReps"
FROM "SplitDay" AS d
WHERE e."splitDayId" = d."id" AND d."targetReps" IS NOT NULL;
