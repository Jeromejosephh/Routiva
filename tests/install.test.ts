import { expect, it } from "vitest";
import { installOption } from "@/lib/install";

const phone = { userAgent: "", touchPoints: 5, isInstalled: false, canPrompt: false };
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
const ipad = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
const android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36";

it.each([
  ["already installed", { userAgent: iphone, isInstalled: true }, "installed"],
  ["Android that offers it", { userAgent: android, canPrompt: true }, "button"],
  ["Android that doesn't", { userAgent: android }, "android"],
  ["iPhone", { userAgent: iphone }, "ios"],
  ["iPad pretending to be a Mac", { userAgent: ipad }, "ios"],
  ["a real Mac", { userAgent: ipad, touchPoints: 0 }, "other"],
])("%s", (_name, changes, expected) => {
  expect(installOption({ ...phone, ...changes })).toBe(expected);
});
