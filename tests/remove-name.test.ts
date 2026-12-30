import { expect, it, vi } from "vitest";
import { canRemoveName, removeNamePath } from "@/lib/remove-name";

vi.stubEnv("NEXTAUTH_SECRET", "test");
const key = (name: string) => new URLSearchParams(removeNamePath(name).split("?")[1]).get("key");

it("only accepts the link made for that name", () => {
  expect(canRemoveName("rude_one", key("rude_one"))).toBe(true);
  expect(canRemoveName("jerome", key("rude_one"))).toBe(false);
  for (const bad of ["", "x", undefined, ["a"], `${key("rude_one")}x`]) expect(canRemoveName("rude_one", bad)).toBe(false);
});
