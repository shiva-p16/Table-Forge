# BITS Goa Semester Timetable Builder

A fast, client-side course planner for BITS Pilani, Goa Campus — Semester 1, 2026–27. Search the course catalogue, choose sections, and build a timetable that works before registration.

## Highlights

- Browse and filter the BITS, CS, GS, HSS, and MATH course catalogue.
- Choose lecture, tutorial, practical, and project sections independently.
- See a visual weekly timetable with overlapping classes laid out side by side.
- Detect class and exam clashes, then remove either conflicting course directly from the alert.
- View Midsem and Compre dates in separate mini-calendars.
- See the instructor for an offering when it is listed in the source timetable.
- Track the total credits in your current selection.
- Share an exact course-and-section selection with a link.
- Keep selections in browser storage between visits.

## Getting started

### Prerequisites

- Node.js 20 or later
- npm

### Install and run

```bash
npm install
npm run dev
```

Vite will print a local URL (normally `http://localhost:5173`) to open in your browser.

## Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm test` | Run the timetable logic tests. |
| `npm run build` | Create an optimized production build in `dist/`. |
| `npm run preview` | Preview the production build locally. |

## Sharing a timetable

Select the courses and sections you want, then use **Share timetable**. The generated URL encodes the current selection, so anyone opening it sees the same timetable. No account or server is required.

## Course data

The bundled catalogue was generated from `Time Table - sem 1 26-27.pdf`. It contains the selected BITS, CS, GS, HSS, and MATH departments, including section schedules, rooms, instructors, exams, and course credits.

To regenerate `src/data/catalog.json` after replacing the source PDF:

```bash
python3 scripts/import_timetable.py
```

The importer requires [PyMuPDF](https://pymupdf.readthedocs.io/) (`fitz`):

```bash
pip install pymupdf
```

## Tech stack

- React
- Vite
- Vitest
- Plain CSS

## Notes

This is a planning tool. Always confirm your final registration, room assignments, and exam schedule with the official BITS Goa timetable and announcements.
