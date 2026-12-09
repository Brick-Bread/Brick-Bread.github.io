# Shifts (remake)

A 24-hour timetable, one row per hour, starting at the visitor's current hour
and ending on the hour before it. Day rows (07:00–19:00) carry the player side
of UnstableMC, night rows the machine side. Each row is lit with the light of
its hour (day sky #CFE3F2, night #10213A, sodium #F6B04A for the current-minute
line); 07:00 and 19:00 show the twenty-minute crossing as a band.

- Build: `npm install && npm run build` → `../../designs/shifts/`.
- Content: `../shared/portfolio.json` plus real artefacts in `public/img/`
  (from the owner's asset folder; the maintenance card is by ezals / UnstableMC).
- Only one block has a real clock time: the maintenance on Fri 30 Oct 2026 at
  20:00 UK. The script moves it to the visitor's matching hour. Everything else
  sits in the half of the day it belongs to; no restart/backup/peak times are
  shown because none were supplied.
- "Stop the clock" freezes the light and lets you pick the hour the day starts
  from. `?shift=day` / `?shift=night` still work (13:00 / 01:00).
- Live: players online, fetched client-side, cached 5 minutes, shown with the
  time it was checked, or a plain sentence if the server didn't answer.
- No JS: rows in 00:00–23:00 order, already coloured by hour.
