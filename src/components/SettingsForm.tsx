'use client';

import { useRouter } from 'next/navigation';
import { toast } from "@/lib/toast";

interface SettingsFormProps {
  userSettings: {
    timezone: string | null;
  } | null;
  timeZones: string[];
}

export default function SettingsForm({ userSettings, timeZones }: SettingsFormProps) {
  const router = useRouter();

  async function handleSubmit(formData: FormData) {
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to update settings');
      }

      router.refresh();
    } catch (error) {
      console.error('Failed to update settings:', error);
      toast({ message: "Couldn't save that. Try again.", variant: "error" });
    }
  }

  return (
    <form action={handleSubmit} className="flex items-center justify-between gap-4">
      <label htmlFor="timezone" className="font-medium">
        Timezone
      </label>
      <select
        key={userSettings?.timezone}
        id="timezone"
        name="timezone"
        defaultValue={userSettings?.timezone || "UTC"}
        className="h-11 min-w-0 max-w-56 rounded-xl bg-raised px-3 text-sm"
        //saves as soon as you pick one
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {timeZones.map((zone) => (
          <option key={zone} value={zone}>
            {zone.replaceAll("_", " ")}
          </option>
        ))}
      </select>
    </form>
  );
}
