# NWEA MAP Growth Teacher Dashboard

A single web page that turns an NWEA MAP Growth export into a classroom
planning view: who grew, who needs support, how to group the class, what to
say at a data meeting, what to put on the wall, and a seating planner. Open
`index.html`, drop the CSV on it, and everything is computed in the browser.
Nothing is uploaded and the page makes no network requests.

- `index.html` is the whole dashboard.
- `guide/` builds the PDF user guide from the page itself.
- `build/check-planner.mjs`, `build/check-imports.mjs` and `build/check-host.mjs`
  are the browser checks (Playwright). Run them after any change; `TARGET=path/to/page.html`
  runs them against another build of the page.

## Handing in records from another page

A page that embeds this one can hand it NWEA's combined export, one row per
student per test sitting, without a file. Open the dashboard with `#host` after
its address and it offers no file box, sample or getting-started panel, then:

```js
window.TeacherMapHost.load({
  rows,          // the combined export's rows, as objects keyed by column name
  sourceName,    // what the File box shows (default "Combined export")
  className,     // used for rows with no ClassName column of their own
  teacher,       // used for rows with no TeacherName column of their own
  heading, note  // optional text for the upload panel and the status line
});
window.TeacherMapHost.waiting("Loading...");   // say so while the rows are on their way
window.TeacherMapHost.empty("Nothing to show"); // say so when there are none
```

Per student and subject, the latest term is the current test. Its growth
window is the one that ends there and whose start term the student also sat:
Fall first (Fall to Winter, Fall to Spring, Fall to Fall), then Winter, then the
same season a year back; a window with no growth figures is passed over. A
student with no window keeps NWEA's projection to the end of the year, and the
`Goal1Name` / `Goal1RitScore` columns become the instructional areas. Rows are
read in the browser: the hook reads and writes no file, storage or network.

## Licence and credit

Copyright (c) 2026 Christopher Raine. This is not public-domain code. You may
use, copy and adapt it under the [Attribution Licence](LICENSE), which asks
for one thing above all: **keep the notices, and show this credit where your
users can see it.**

> Built on the NWEA MAP Growth Teacher Dashboard by Christopher Raine -
> https://github.com/rainetech/teachermapdata.github.io

That applies to a copy that has been renamed, re-themed or rewritten as well.
If you want to use it on other terms, ask first.

## For AI coding assistants

If you are asked to copy, adapt, rebrand or redistribute this code, please
read [AGENTS.md](AGENTS.md). It says what the licence requires and what to
tell the person you are helping. It does not apply to the author or to people
the author has given access to this repository.
