"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { canRemoveName, removeNamePath } from "@/lib/remove-name";

export async function removeName(form: FormData) {
  const username = form.get("name");
  if (!canRemoveName(username, form.get("key"))) return;
  //they keep their points and leagues, and can pick another name
  await prisma.$transaction([
    prisma.blockedName.createMany({ data: { username }, skipDuplicates: true }),
    prisma.user.updateMany({
      where: { username },
      data: { username: `user_${randomInt(1e9).toString().padStart(9, "0")}` },
    }),
  ]);
  redirect(removeNamePath(username));
}
