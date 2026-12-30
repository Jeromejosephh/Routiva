import { requireUserApi } from "@/lib/auth-helpers";
import { workoutsCsv } from "@/lib/history";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import { logger } from "@/lib/logger";
import { findWorkouts } from "@/lib/workout-queries";

export async function GET() {
  try {
    const { user, res } = await requireUserApi();
    if (res) return res;

    const workouts = await findWorkouts({ userId: user.id });
    const today = toLocalDate(new Date(), isValidTimeZone(user.timezone) ? user.timezone : "UTC");
    //the marker at the start makes Excel read accents correctly
    return new Response(`\uFEFF${workoutsCsv(workouts.reverse())}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="routiva-workouts-${today}.csv"`,
      },
    });
  } catch (error) {
    logger.error("Workout export error", {
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return Response.json({ error: "Failed to export workouts" }, { status: 500 });
  }
}
