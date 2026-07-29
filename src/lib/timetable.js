export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export const START_OF_DAY = 8 * 60;
export const END_OF_DAY = 18 * 60 + 50;

export const timeLabel = (minutes) => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const suffix = hours >= 12 ? "pm" : "am";
  const hour = hours % 12 || 12;
  return `${hour}:${String(mins).padStart(2, "0")} ${suffix}`;
};

export const dateLabel = (isoDate) => {
  if (!isoDate) return "TBA";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${isoDate}T00:00:00`));
};

export function offeringGroups(course) {
  const grouped = new Map();
  for (const item of course.components) {
    const key = `${item.component}:${item.section}`;
    const current = grouped.get(key) ?? { ...item, key, meetings: [], schedules: [], instructors: [] };
    current.meetings.push(...item.meetings);
    if (item.schedule) current.schedules.push(item.schedule);
    if (item.instructor && !current.instructors.includes(item.instructor)) current.instructors.push(item.instructor);
    if (!current.room && item.room) current.room = item.room;
    grouped.set(key, current);
  }
  return [...grouped.values()];
}

export function defaultOfferings(course) {
  const seen = new Set();
  return offeringGroups(course)
    .filter((offering) => !seen.has(offering.component) && seen.add(offering.component))
    .map((offering) => offering.key);
}

export function selectedOfferings(courses, selections) {
  return selections.flatMap(({ code, offeringKeys }) => {
    const course = courses.find((item) => item.code === code);
    if (!course) return [];
    return offeringGroups(course)
      .filter((offering) => offeringKeys.includes(offering.key))
      .flatMap((offering) => offering.meetings.map((meeting) => ({ ...meeting, course, offering })));
  });
}

export function classConflicts(events) {
  const result = [];
  const seen = new Set();
  for (let left = 0; left < events.length; left += 1) {
    for (let right = left + 1; right < events.length; right += 1) {
      const a = events[left];
      const b = events[right];
      if (a.course.code === b.course.code || a.day !== b.day || a.start >= b.end || b.start >= a.end) continue;
      const key = [a.course.code, b.course.code, a.day, Math.max(a.start, b.start), Math.min(a.end, b.end)].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ a, b, start: Math.max(a.start, b.start), end: Math.min(a.end, b.end) });
    }
  }
  return result.sort((a, b) => a.a.day.localeCompare(b.a.day) || a.start - b.start);
}

export function examAlerts(selectedCourses) {
  const alerts = [];
  for (let i = 0; i < selectedCourses.length; i += 1) {
    for (let j = i + 1; j < selectedCourses.length; j += 1) {
      const a = selectedCourses[i];
      const b = selectedCourses[j];
      for (const type of ["midsem", "comprehensive"]) {
        const first = a.exam[type];
        const second = b.exam[type];
        if (!first?.date || !second?.date || first.date !== second.date) continue;
        if (type === "midsem" && first.time && second.time) {
          alerts.push({ type, severity: first.time.start < second.time.end && second.time.start < first.time.end ? "conflict" : "warning", a, b, date: first.date, detail: `${first.time.label} · ${second.time.label}` });
        } else if (type === "comprehensive" && first.session && first.session === second.session) {
          alerts.push({ type, severity: "conflict", a, b, date: first.date, detail: `${first.session} session` });
        } else {
          alerts.push({ type, severity: "warning", a, b, date: first.date, detail: type === "comprehensive" ? "different or unannounced session" : "time TBA" });
        }
      }
    }
  }
  return alerts;
}

export function layoutDay(events) {
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end);
  const columns = [];
  return sorted.map((event) => {
    let column = columns.findIndex((end) => end <= event.start);
    if (column === -1) column = columns.length;
    columns[column] = event.end;
    const overlapCount = sorted.filter((other) => other !== event && other.start < event.end && event.start < other.end).length + 1;
    return { ...event, column, columns: Math.max(overlapCount, column + 1) };
  });
}
