//whether, and how, this device can add Routiva to its Home Screen
export type InstallOption = "installed" | "button" | "ios" | "android" | "other";

export function installOption(device: {
  userAgent: string;
  touchPoints: number;
  isInstalled: boolean;
  canPrompt: boolean;
}): InstallOption {
  if (device.isInstalled) return "installed";
  if (device.canPrompt) return "button";
  if (/iPhone|iPad|iPod/.test(device.userAgent)) return "ios";
  //iPads say they're Macs, but no Mac has a touchscreen
  if (/Macintosh/.test(device.userAgent) && device.touchPoints > 1) return "ios";
  if (/Android/.test(device.userAgent)) return "android";
  return "other";
}
