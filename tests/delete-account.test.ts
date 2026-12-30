import { expect, it, vi } from "vitest";

const { deleted, tx } = vi.hoisted(() => {
  const deleted: string[] = [];
  const table = (name: string) => ({
    deleteMany: async () => void deleted.push(name),
    delete: async () => void deleted.push(name),
  });
  const tx = new Proxy({}, { get: (_, name) => table(String(name)) });
  return { deleted, tx };
});
vi.mock("next-auth", () => ({
  getServerSession: async () => ({ user: { id: "u1" } }),
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => ({ id: "u1" }) },
    $transaction: (run: (t: unknown) => Promise<void>) => run(tx),
  },
}));

const { DELETE } = await import("@/app/api/user/delete/route");

//the database refuses to remove exercises that still have logged workouts
it("deletes workouts before the user and their exercises", async () => {
  expect((await DELETE()).status).toBe(200);
  expect(deleted).toContain("workoutSession");
  expect(deleted.indexOf("workoutSession")).toBeLessThan(deleted.indexOf("user"));
});
