// Builds and downloads a calendar file with alerts 24 hours and 2 hours before.
function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function downloadCalendarInvite(opts: { id: string; title: string; start: string; minutes: number; details: string }) {
  const start = new Date(opts.start);
  const end = new Date(start.getTime() + opts.minutes * 60_000);
  const alarm = (trigger: string) =>
    ["BEGIN:VALARM", `TRIGGER:${trigger}`, "ACTION:DISPLAY", `DESCRIPTION:${opts.title}`, "END:VALARM"];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kusuka//Bookings//EN",
    "BEGIN:VEVENT",
    `UID:${opts.id}@kusuka`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${opts.title}`,
    `DESCRIPTION:${opts.details.replace(/\n/g, "\\n")}`,
    ...alarm("-PT24H"),
    ...alarm("-PT2H"),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "kusuka-booking.ics";
  a.click();
  URL.revokeObjectURL(url);
}
