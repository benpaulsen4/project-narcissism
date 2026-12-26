export const CAREER_START = 2020;

const BRISBANE = "Australia/Brisbane";

export const STATUS_WORDS = [
  "sleeping",
  "waking up",
  "working",
  "cooking",
  "projecting",
  "relaxing",
  "fiddling with the homelab",
] as const;
type StatusWord = (typeof STATUS_WORDS)[number];

export function brisbaneParts(now: Date): { hour: number; weekday: boolean } {
  const fmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: BRISBANE,
    hour: "2-digit",
    hour12: false,
    weekday: "short",
  });

  const parts = fmt.formatToParts(now);
  const hourPart = parts.find((p) => p.type === "hour")?.value ?? "0";
  const dayPart = parts.find((p) => p.type === "weekday")?.value ?? "Mon";

  // en-AU can format midnight as 24.
  const hour = Number(hourPart) % 24;
  const weekday = !["Sat", "Sun"].includes(dayPart);

  return { hour, weekday };
}

export function careerYears(now: Date = new Date()): number {
  const year = Number(
    new Intl.DateTimeFormat("en-AU", {
      timeZone: BRISBANE,
      year: "numeric",
    }).format(now),
  );
  return year - CAREER_START;
}

export function statusWord(now: Date = new Date()): StatusWord {
  const { hour, weekday } = brisbaneParts(now);

  if (hour < 7) return "sleeping";
  if (hour < 8) return "waking up";
  if (weekday && hour < 17) return "working";
  if (hour >= 17 && hour < 19) return "cooking";
  if (hour >= 19 && hour < 22) return weekday ? "projecting" : "relaxing";
  if (hour >= 22) return "fiddling with the homelab";
  return "projecting";
}

export const statusLine = (short: boolean, now?: Date) =>
  `${short ? "" : "brisbane · "}currently ${statusWord(now)}`;
