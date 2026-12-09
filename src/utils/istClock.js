const IST = "Asia/Kolkata";

const blank = { date: "", hour: "12", minute: "00", ampm: "AM" };

/** Wall-clock parts of an instant in IST. */
export function istParts(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const bag = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: IST,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  let hour = Number(bag.hour);
  const ampm = hour >= 12 ? "PM" : "AM";
  hour %= 12;
  if (hour === 0) hour = 12;
  return {
    date: `${bag.year}-${bag.month}-${bag.day}`,
    hour: String(hour),
    minute: bag.minute,
    ampm,
  };
}

/** IST date, 1–12 hour, minute, and AM/PM → UTC instant. */
export function istToIso(parts) {
  if (!parts?.date) return "";
  let hour = Number(parts.hour);
  if (!Number.isFinite(hour) || hour < 1 || hour > 12) hour = 12;
  let minute = Number(parts.minute);
  if (!Number.isFinite(minute) || minute < 0 || minute > 59) minute = 0;
  if (parts.ampm === "AM") {
    if (hour === 12) hour = 0;
  } else if (hour !== 12) {
    hour += 12;
  }
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  const date = new Date(`${parts.date}T${hh}:${mm}:00+05:30`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

export function emptyIstParts() {
  return { ...blank };
}

export function selfCheckIstClock() {
  const iso = "2026-12-09T09:36:00.000Z";
  const parts = istParts(iso);
  if (parts.date !== "2026-12-09" || parts.hour !== "3" || parts.minute !== "06" || parts.ampm !== "PM") {
    throw new Error(`parts ${JSON.stringify(parts)}`);
  }
  if (istToIso(parts) !== iso) throw new Error(`round trip ${istToIso(parts)}`);
  if (istToIso({ date: "2026-12-09", hour: "12", minute: "00", ampm: "AM" }) !== "2026-12-08T18:30:00.000Z") {
    throw new Error("12 AM");
  }
  if (istToIso({ date: "2026-12-09", hour: "12", minute: "00", ampm: "PM" }) !== "2026-12-09T06:30:00.000Z") {
    throw new Error("12 PM");
  }
}
