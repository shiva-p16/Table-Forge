import { useEffect, useMemo, useState } from "react";
import catalog from "./data/catalog.json";
import {
  DAYS, END_OF_DAY, START_OF_DAY, classConflicts, dateLabel, defaultOfferings,
  examAlerts, layoutDay, offeringGroups, selectedOfferings, timeLabel,
} from "./lib/timetable";

const STORAGE_KEY = "goa-semester-timetable-selections";
const SLOT_LABELS = Array.from({ length: 11 }, (_, index) => START_OF_DAY + index * 60);
const COURSE_TYPES = ["All", ...new Set(catalog.map((course) => course.code.split(/\s+/)[0]))];

function courseName(course) {
  return `${course.code} · ${course.title}`;
}

function formatOffering(offering) {
  const room = offering.room ? ` · ${offering.room}` : "";
  return `${offering.component} ${offering.section}${room}`;
}

function instructorLabel(offering) {
  return offering.instructors?.length ? `Prof. ${offering.instructors.join(", ")}` : "";
}

function decodeSharedSelection() {
  try {
    const value = new URLSearchParams(window.location.search).get("schedule");
    if (!value) return null;
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
    const parsed = JSON.parse(atob(base64));
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item?.code === "string" && Array.isArray(item.offeringKeys)) : null;
  } catch {
    return null;
  }
}

function encodeSharedSelection(selections) {
  return btoa(JSON.stringify(selections)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function App() {
  const [query, setQuery] = useState("");
  const [courseType, setCourseType] = useState("All");
  const [selected, setSelected] = useState(() => {
    const sharedSelection = decodeSharedSelection();
    if (sharedSelection) return sharedSelection;
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []; } catch { return []; }
  });
  const [shareStatus, setShareStatus] = useState("");

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(selected)); }, [selected]);

  const selectedCourses = useMemo(() => selected.map(({ code }) => catalog.find((course) => course.code === code)).filter(Boolean), [selected]);
  const totalCredits = useMemo(() => selectedCourses.reduce((total, course) => total + (course.credits ?? 0), 0), [selectedCourses]);
  const events = useMemo(() => selectedOfferings(catalog, selected), [selected]);
  const conflicts = useMemo(() => classConflicts(events), [events]);
  const alerts = useMemo(() => examAlerts(selectedCourses), [selectedCourses]);
  const unscheduled = useMemo(() => selected.flatMap(({ code, offeringKeys }) => {
    const course = catalog.find((item) => item.code === code);
    return course ? offeringGroups(course).filter((offering) => offeringKeys.includes(offering.key) && !offering.meetings.length).map((offering) => ({ course, offering })) : [];
  }), [selected]);
  const matches = useMemo(() => {
    const search = query.trim().toLowerCase();
    return catalog.filter((course) => {
      const matchesType = courseType === "All" || course.code.startsWith(`${courseType} `);
      const matchesSearch = !search || courseName(course).toLowerCase().includes(search);
      return matchesType && matchesSearch;
    }).slice(0, search ? 40 : 18);
  }, [courseType, query]);

  const addCourse = (course) => setSelected((current) => current.some((item) => item.code === course.code) ? current : [...current, { code: course.code, offeringKeys: defaultOfferings(course) }]);
  const removeCourse = (code) => setSelected((current) => current.filter((item) => item.code !== code));
  const setOffering = (code, component, key) => setSelected((current) => current.map((item) => item.code !== code ? item : {
    ...item,
    offeringKeys: [...item.offeringKeys.filter((value) => !value.startsWith(`${component}:`)), key],
  }));
  const shareLink = useMemo(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("schedule", encodeSharedSelection(selected));
    return url.toString();
  }, [selected]);
  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setShareStatus("Link copied");
    } catch {
      setShareStatus("Copy the link below");
    }
  };

  return (
    <main>
      <header className="masthead">
        <div><p className="eyebrow">BITS Pilani, Goa · Semester 1 2026–27</p><h1>Build a semester that fits.</h1></div>
        <div className="masthead-actions"><button className="quiet-button" onClick={copyShareLink}>Share timetable</button><button className="quiet-button" onClick={() => setSelected([])} disabled={!selected.length}>Clear timetable</button></div>
      </header>

      <section className="workspace">
        <aside className="course-panel">
          <label className="search-label" htmlFor="course-search">Course catalogue <span>{catalog.length} courses</span></label>
          <input id="course-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search CS F213 or Computer Architecture" />
          <div className="course-filters" aria-label="Filter courses by type">
            {COURSE_TYPES.map((type) => <button key={type} className={courseType === type ? "active" : ""} aria-pressed={courseType === type} onClick={() => setCourseType(type)}>{type}</button>)}
          </div>
          <div className="results" aria-live="polite">
            {matches.map((course) => {
              const isAdded = selected.some((item) => item.code === course.code);
              return <article className="course-result" key={course.code}><div><strong>{course.code}</strong><span>{course.title}</span></div><button className={isAdded ? "added" : "add"} onClick={() => addCourse(course)} disabled={isAdded}>{isAdded ? "Added" : "Add"}</button></article>;
            })}
          </div>
          <p className="catalogue-note">Filter by course type or search by course code and title.</p>
        </aside>

        <section className="schedule-column">
          <section className="selected-section">
            <div className="section-heading"><div><p className="eyebrow">Your registration</p><h2>{selectedCourses.length ? `${selectedCourses.length} course${selectedCourses.length === 1 ? "" : "s"} selected` : "Choose courses to begin"}</h2></div>{selectedCourses.length > 0 && <span className="total-credits">{totalCredits} {totalCredits === 1 ? "credit" : "credits"}</span>}</div>
            {shareStatus && <div className="share-link"><label htmlFor="share-link">{shareStatus}</label><input id="share-link" value={shareLink} readOnly onFocus={(event) => event.target.select()} /></div>}
            {selectedCourses.length > 0 && <div className="selected-courses">
              {selectedCourses.map((course) => {
                const selection = selected.find((item) => item.code === course.code);
                const groups = offeringGroups(course);
                const byComponent = groups.reduce((result, offering) => {
                  (result[offering.component] ??= []).push(offering);
                  return result;
                }, {});
                return <article className="selection-card" key={course.code}>
                  <div className="card-title"><div><strong>{course.code}</strong><span>{course.title}</span></div><button onClick={() => removeCourse(course.code)} aria-label={`Remove ${courseName(course)}`}>×</button></div>
                  <div className="offering-options">
                    {Object.entries(byComponent).map(([component, options]) => <fieldset key={component}><legend>{component}</legend>{options.map((offering) => <label key={offering.key}><input type="radio" name={`${course.code}-${component}`} checked={selection.offeringKeys.includes(offering.key)} onChange={() => setOffering(course.code, component, offering.key)} /><span>{formatOffering(offering)} <small>{offering.schedules.join(" + ") || "TBA"}</small>{instructorLabel(offering) && <small className="instructor">{instructorLabel(offering)}</small>}</span></label>)}</fieldset>)}
                  </div>
                </article>;
              })}
            </div>}
          </section>

          <section className="grid-card">
            <div className="section-heading"><div><p className="eyebrow">Weekly view</p><h2>8:00 am — 6:50 pm</h2></div><span className="event-count">{events.length} weekly meetings</span></div>
            <TimetableGrid events={events} />
          </section>
          {unscheduled.length > 0 && <section className="unscheduled"><strong>Unscheduled / TBA</strong>{unscheduled.map(({ course, offering }) => <span key={`${course.code}-${offering.key}`}>{course.code} · {formatOffering(offering)}</span>)}</section>}
        </section>

        <aside className="insights-panel">
          <section className="insight"><p className="eyebrow">Class conflicts</p><h2>{conflicts.length ? `${conflicts.length} found` : "No conflicts"}</h2>{conflicts.length ? conflicts.map((conflict, index) => <div className="alert conflict" key={`${conflict.a.course.code}-${conflict.b.course.code}-${index}`}><strong>{conflict.a.course.code} × {conflict.b.course.code}</strong><span>{conflict.a.day} · {timeLabel(conflict.start)}–{timeLabel(conflict.end)}</span><small>{conflict.a.offering.room || "Room TBA"} / {conflict.b.offering.room || "Room TBA"}</small><div className="conflict-actions"><button onClick={() => removeCourse(conflict.a.course.code)}>Remove {conflict.a.course.code}</button><button onClick={() => removeCourse(conflict.b.course.code)}>Remove {conflict.b.course.code}</button></div></div>) : <p className="empty-copy">Selected meetings do not overlap.</p>}</section>
          <section className="insight exams"><p className="eyebrow">Exams</p><h2>Midsem & compre</h2>{selectedCourses.length ? <><div className="exam-calendars"><ExamCalendar title="Midsem" courses={selectedCourses} examType="midsem" /><ExamCalendar title="Compre" courses={selectedCourses} examType="comprehensive" /></div>{alerts.length > 0 && <div className="exam-alerts">{alerts.map((alert, index) => <div className={`alert ${alert.severity}`} key={`${alert.type}-${index}`}><strong>{alert.severity === "conflict" ? "Clash" : "Same-day warning"} · {alert.type}</strong><span>{alert.a.code} × {alert.b.code}</span><small>{dateLabel(alert.date)} · {alert.detail}</small></div>)}</div>}</> : <p className="empty-copy">Exam schedules appear here after you add a course.</p>}</section>
        </aside>
      </section>
    </main>
  );
}

function TimetableGrid({ events }) {
  const byDay = Object.fromEntries(DAYS.map((day) => [day, layoutDay(events.filter((event) => event.day === day))]));
  return <div className="timetable" role="grid" aria-label="Weekly timetable"><div className="time-axis">{SLOT_LABELS.map((time) => <span key={time}>{timeLabel(time)}</span>)}</div>{DAYS.map((day) => <div className="day-column" key={day} role="gridcell"><h3>{day.slice(0, 3)}</h3><div className="day-body">{SLOT_LABELS.map((time) => <div className="hour-line" key={time} />)}{byDay[day].map((event, index) => <div className="class-event" key={`${event.course.code}-${event.offering.key}-${index}`} style={{ top: `${((event.start - START_OF_DAY) / 60) * 72}px`, height: `${Math.max(38, ((event.end - event.start) / 60) * 72 - 4)}px`, left: `calc(${(event.column / event.columns) * 100}% + 3px)`, width: `calc(${100 / event.columns}% - 6px)` }}><strong>{event.course.code}</strong><span>{event.course.title}</span><small>{event.offering.component} {event.offering.section} · {event.offering.room || "Room TBA"}</small></div>)}</div></div>)}</div>;
}

function ExamCalendar({ title, courses, examType }) {
  const entries = courses.flatMap((course) => {
    const exam = course.exam?.[examType];
    return exam?.date ? [{ course, exam }] : [];
  });
  if (!entries.length) return <section className="exam-calendar"><h3>{title}</h3><p className="empty-copy">Dates TBA</p></section>;

  const months = [...new Set(entries.map(({ exam }) => exam.date.slice(0, 7)))];
  return <section className="exam-calendar"><h3>{title}</h3>{months.map((month) => <CalendarMonth key={month} month={month} entries={entries.filter(({ exam }) => exam.date.startsWith(month))} examType={examType} />)}</section>;
}

function CalendarMonth({ month, entries, examType }) {
  const [year, monthIndex] = month.split("-").map(Number);
  const firstDay = new Date(year, monthIndex - 1, 1).getDay();
  const daysInMonth = new Date(year, monthIndex, 0).getDate();
  const entriesByDay = new Map();
  entries.forEach((entry) => {
    const day = Number(entry.exam.date.slice(-2));
    entriesByDay.set(day, [...(entriesByDay.get(day) ?? []), entry]);
  });
  const monthName = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(year, monthIndex - 1, 1));
  return <div className="calendar-month"><p>{monthName}</p><div className="calendar-weekdays">{["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-days">{Array.from({ length: firstDay }, (_, index) => <span key={`blank-${index}`} />)}{Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const dayEntries = entriesByDay.get(day) ?? [];
    return <div className={dayEntries.length ? "exam-day has-exam" : "exam-day"} key={day}><span>{day}</span>{dayEntries.map(({ course, exam }) => <small key={course.code}>{course.code.replace(/\s/g, "")}{examType === "comprehensive" && exam.session ? ` ${exam.session}` : ""}</small>)}</div>;
  })}</div></div>;
}

export default App;
