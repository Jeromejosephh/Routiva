import type { Metadata } from "next";
import { removeName } from "@/app/remove-name/actions";
import CenteredPage from "@/components/CenteredPage";
import { PRIMARY } from "@/components/styles";
import { prisma } from "@/lib/db";
import { canRemoveName } from "@/lib/remove-name";

export const metadata: Metadata = { title: "Remove a username", robots: { index: false }, referrer: "no-referrer" };

//opened from a report email. It asks first, because some email apps open every link
export default async function RemoveNamePage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[]; key?: string | string[] }>;
}) {
  const { name, key } = await searchParams;
  if (!canRemoveName(name, key)) {
    return <CenteredPage title="This link doesn't work" text="Open it from the report email again." />;
  }
  if (await prisma.blockedName.findUnique({ where: { username: name } })) {
    return <CenteredPage title={`${name} is removed`} text="Nobody can pick it again." />;
  }
  return (
    <CenteredPage
      title={`Remove ${name}?`}
      text="They'll get a plain name like user_123456789 until they pick another. Nobody can use this one again."
    >
      <form action={removeName}>
        <input type="hidden" name="name" value={name} />
        <input type="hidden" name="key" value={key} />
        <button type="submit" className={`${PRIMARY} w-full`}>
          Remove username
        </button>
      </form>
    </CenteredPage>
  );
}
