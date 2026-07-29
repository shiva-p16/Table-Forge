#!/usr/bin/env python3
"""Extract the selected departments from the supplied timetable PDF.

Requires PyMuPDF (``pip install pymupdf``) and writes a browser-friendly JSON
catalog. The coordinates intentionally mirror the PDF's fixed table columns.
"""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "Time Table - sem 1 26-27.pdf"
OUTPUT = ROOT / "src" / "data" / "catalog.json"
PREFIXES = {"CS", "MATH", "BITS", "GS", "HSS"}
DAY_MAP = {"M": "Monday", "T": "Tuesday", "W": "Wednesday", "TH": "Thursday", "F": "Friday", "S": "Saturday"}
DAY_TOKENS = set(DAY_MAP)
COURSE_CODE_RE = re.compile(r"^[A-Z]{2,5}\s+[A-Z]\d{3,4}[A-Z]?$", re.I)


def clean(words):
    return " ".join(word[4] for word in sorted(words, key=lambda item: (round(item[1], 1), item[0]))).strip()


def normalise_title(value):
    words = value.split()
    for size in range(len(words) // 2, 0, -1):
        if words[-size:] == words[-2 * size:-size]:
            return " ".join(words[:-size])
    return value


def normalise_date(value: str | None):
    if not value or value == "TBA":
        return None
    match = re.search(r"(\d{2})/(\d{2})/(\d{2,4})", value)
    if not match:
        return None
    day, month, year = match.groups()
    return f"{('20' + year) if len(year) == 2 else year}-{month}-{day}"


def parse_time(value: str | None):
    if not value or value == "TBA":
        return None
    match = re.search(r"(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)", value, re.I)
    if not match:
        return None
    h1, m1, meridiem1, h2, m2, meridiem2 = match.groups()

    def to_minutes(hour, minute, meridiem):
        hour = int(hour) % 12
        if meridiem.upper() == "PM":
            hour += 12
        return hour * 60 + int(minute)

    return {"start": to_minutes(h1, m1, meridiem1), "end": to_minutes(h2, m2, meridiem2), "label": value}


def parse_credits(value: str):
    values = re.findall(r"\d+", value)
    # The table's credit column is formatted as L, P, U; U is the course's
    # total credit value.
    return int(values[-1]) if values else None


def hour_minutes(hour: int):
    return 8 * 60 + (hour - 1) * 60


def parse_schedule(value: str):
    value = re.sub(r"\s+", " ", value.strip()).upper()
    if not value or value == "TBA":
        return []

    # A small number of courses specify clock times instead of timetable hours.
    clock = re.fullmatch(r"(M|T|W|TH|F|S)(?:\s+(M|T|W|TH|F|S))*\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s+TO\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)", value)
    if clock:
        day_tokens = re.findall(r"\b(?:M|T|W|TH|F|S)\b", value.split(" TO ")[0])
        start_h, start_m, start_meridiem, end_h, end_m, end_meridiem = clock.group(3), clock.group(4) or "00", clock.group(5) or "PM", clock.group(6), clock.group(7) or "00", clock.group(8)
        def to_minutes(hour, minute, meridiem):
            hour = int(hour) % 12 + (12 if meridiem == "PM" else 0)
            return hour * 60 + int(minute)
        return [{"day": DAY_MAP[day], "start": to_minutes(start_h, start_m, start_meridiem), "end": to_minutes(end_h, end_m, end_meridiem)} for day in day_tokens]

    tokens = value.split()
    meetings, index = [], 0
    while index < len(tokens):
        if tokens[index] not in DAY_TOKENS:
            index += 1
            continue
        days = []
        while index < len(tokens) and tokens[index] in DAY_TOKENS:
            days.append(tokens[index])
            index += 1
        hours = []
        while index < len(tokens) and tokens[index] not in DAY_TOKENS:
            if tokens[index].isdigit():
                hours.append(int(tokens[index]))
            index += 1
        for day in days:
            for hour in hours:
                if 1 <= hour <= 11:
                    meetings.append({"day": DAY_MAP[day], "start": hour_minutes(hour), "end": hour_minutes(hour) + 50})
    return meetings


def row_anchors(words):
    anchors = []
    by_y = defaultdict(list)
    for word in words:
        if word[0] < 90:
            by_y[round(word[1], 1)].append(word)
    for y, row_words in by_y.items():
        candidate = clean(row_words)
        if COURSE_CODE_RE.match(candidate):
            anchors.append(y)
    return sorted(anchors)


def extract_rows(page):
    words = [word for word in page.get_text("words") if word[1] > 70]
    anchors = row_anchors(words)
    rows = []
    for index, start_y in enumerate(anchors):
        end_y = anchors[index + 1] if index + 1 < len(anchors) else 900
        row = [word for word in words if start_y - 0.2 <= word[1] < end_y - 0.2]
        code = clean([word for word in row if word[0] < 95 and abs(word[1] - start_y) < 0.3])
        if not COURSE_CODE_RE.match(code):
            continue
        title = normalise_title(clean([word for word in row if 95 <= word[0] < 220]))
        credits = clean([word for word in row if 220 <= word[0] < 290 and abs(word[1] - start_y) < 0.3])
        component = clean([word for word in row if 290 <= word[0] < 320 and abs(word[1] - start_y) < 0.3])
        section_words = [word for word in row if 320 <= word[0] < 350 and abs(word[1] - start_y) < 0.3]
        section = section_words[0][4] if section_words else ""
        instructor = clean([word for word in row if 350 <= word[0] < 503])
        schedule = clean([word for word in row if 503 <= word[0] < 560])
        room = clean([word for word in row if 560 <= word[0] < 603])
        compre = clean([word for word in row if 603 <= word[0] < 674])
        midsem_date = clean([word for word in row if 673 <= word[0] < 731])
        midsem_time = clean([word for word in row if word[0] >= 731])
        if not title or component not in {"L", "T", "P", "R", "I"}:
            continue
        rows.append({
            "code": code.upper(), "title": title, "credits": parse_credits(credits), "component": component, "section": section or "—",
            "instructor": instructor or None, "schedule": schedule, "room": room or None,
            "comprehensive": compre or None, "midsemDate": midsem_date or None, "midsemTime": midsem_time or None,
        })
    return rows


def main():
    document = fitz.open(PDF)
    grouped = {}
    for page in document:
        for row in extract_rows(page):
            prefix = row["code"].split()[0]
            if prefix not in PREFIXES:
                continue
            course = grouped.setdefault(row["code"], {"code": row["code"], "title": row["title"], "credits": row["credits"], "components": [], "exam": {"midsem": None, "comprehensive": None}})
            if course["credits"] is None and row["credits"] is not None:
                course["credits"] = row["credits"]
            component = {key: row[key] for key in ("component", "section", "instructor", "schedule", "room")}
            component["meetings"] = parse_schedule(row["schedule"])
            if component not in course["components"]:
                course["components"].append(component)
            if row["midsemDate"] and not course["exam"]["midsem"]:
                course["exam"]["midsem"] = {"date": normalise_date(row["midsemDate"]), "time": parse_time(row["midsemTime"]), "raw": f'{row["midsemDate"]} {row["midsemTime"]}'.strip()}
            if row["comprehensive"] and not course["exam"]["comprehensive"]:
                session = "FN" if "FN" in row["comprehensive"] else "AN" if "AN" in row["comprehensive"] else None
                course["exam"]["comprehensive"] = {"date": normalise_date(row["comprehensive"]), "session": session, "raw": row["comprehensive"]}
    courses = sorted(grouped.values(), key=lambda item: (item["code"].split()[0], item["code"]))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(courses, indent=2) + "\n")
    print(f"Wrote {len(courses)} courses to {OUTPUT}")


if __name__ == "__main__":
    main()
