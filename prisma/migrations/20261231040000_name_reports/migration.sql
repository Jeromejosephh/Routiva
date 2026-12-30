CREATE TABLE "NameReport" (
    "reporterId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NameReport_pkey" PRIMARY KEY ("reporterId","username")
);

CREATE TABLE "BlockedName" (
    "username" TEXT NOT NULL,

    CONSTRAINT "BlockedName_pkey" PRIMARY KEY ("username")
);

CREATE INDEX "NameReport_username_idx" ON "NameReport"("username");

ALTER TABLE "NameReport" ADD CONSTRAINT "NameReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
