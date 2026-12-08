// Import checks for exports that are loaded together. Run with Playwright's
// Chromium:
//
//   node build/check-imports.mjs
//   TARGET=path/to/another/build.html node build/check-imports.mjs
//
// Needs `playwright` resolvable (npm i -D playwright, or set
// PLAYWRIGHT_MODULE to its index.mjs). The files are made up here, with
// invented students, in the exact shape NWEA exports them.
//
// What it holds the page to:
//   - a fall Projection ASG export loaded with that term's Class Profiles is
//     still a projection: one window, every projection kept, no growth pair,
//     and the Class Profile's instructional areas added to each record;
//   - Class Profile term names read as the page's own window names
//     ("Fall 2026", not "Fall 2026-2027 (Most Recent)");
//   - an invalid, unscored attempt is not counted as a second window;
//   - screening tests (TestName "Screening: ...") are never read: only Growth
//     tests count, and a screener cannot replace or merge into a growth test;
//   - a real fall-to-spring growth export loaded with a spring Class Profile
//     still merges into growth records;
//   - the Grouping table reads grade level strictly, like the goal sheet, while
//     flags and groups ignore a shortfall inside measurement error (3 RIT);
//   - the goal sheet says what grade level a score has reached on the US norms
//     (the highest grade whose typical score it has reached: strict, never
//     "about"), and every student's sheets print as exactly two pages, however many
//     subjects or areas they have and however long the name (a hard limit);
//   - a gap to grade level inside measurement error is not counted as short;
//   - wall posters never draw a figure for a handful of children: a subject
//     fewer than five students sat has no row, no ladder and no median, the
//     explainer quotes no RIT across subjects, a poster says "close together"
//     rather than naming a weakest subject on a few points, one test left open
//     does not flatten the test-length chart, and the poster copy makes no
//     claim the figures cannot carry;
//   - the columns of the support list, the strengths list, the grouping table
//     and the goals table can be chosen, on a fall file and on a spring file: a
//     Columns button once the table has rows, tick-boxes for every column with
//     the first always shown, a Key columns and an All columns preset that keep
//     what each table is for, a choice for one table that leaves the others
//     alone, the choice remembered as column keys only (a hostile stored value
//     is dropped), a CSV export that is the same whatever is shown, nothing
//     printed, and Escape to close;
//   - the page still carries its copyright and licence notice, and the open
//     site shows the credit line in a footer (CREDIT_FOOTER=absent holds a
//     build that carries none to the opposite).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const playwrightModule = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(playwrightModule);
const TARGET = path.resolve(process.env.TARGET || "index.html");

let failures = 0;
function check(condition, message) {
  if (condition) console.log("  ok   " + message);
  else { failures += 1; console.log("  FAIL " + message); }
}

const csv = (rows) => rows.map((row) => row.map((cell) => /[",]/.test(String(cell)) ? '"' + String(cell).replace(/"/g, '""') + '"' : String(cell)).join(",")).join("\n") + "\n";
const students = [
  ["90001", "ALPHA", "AMAL"], ["90002", "BRAVO", "BASMA"], ["90003", "CHARLIE", "CYRUS"],
  ["90004", "DELTA", "DANA"], ["90005", "ECHO", "EMAN"], ["90006", "FOXTROT", "FARAH"]
];
const math = [187, 194, 170, 207, 149, 221];
const read = [181, 186, 187, 205, 156, 211];
const pct = (rit) => Math.max(1, Math.min(99, Math.round((rit - 150) * 1.2)));

const asgHeader = ["TermTested", "TermRostered", "DistrictName", "SchoolName", "Teacher", "ClassName", "Subject", "Course", "ASGType", "NormsReferenceData", "GrowthComparisonPeriod", "WIStartTerm", "WIEndTerm", "StudentID", "StudentLastName", "StudentFirstName", "StudentGrade", "TestDate", "StartRIT", "StartRITSEM", "StartPercentile", "StartTestDuration", "EndTestDate", "EndRIT", "EndRITSEM", "EndPercentile", "EndTestDuration", "ProjectedRIT", "ProjectedGrowth", "ObservedGrowth", "ConditionalGrowthPercentile"];
function projectionASG() {
  const rows = [asgHeader];
  [["Mathematics", "Math K-12", math, "9/21/26"], ["Language Arts", "Reading", read, "9/22/26"]].forEach(([subject, course, rits, date]) => {
    students.forEach(([id, last, first], i) => {
      rows.push(["Fall 2026-2027", "Fall 2026-2027", "Test District", "Test School", "Teacher, Test", "5.4", subject, course, "Projection", "2025", "Fall 2026 - Spring 2027", "4", "32", id, last, first, "5", date, rits[i], "3.3", pct(rits[i]), "50", "", "", "", "", "", (rits[i] + 9).toFixed(2), "9", "", ""]);
    });
  });
  return csv(rows);
}
const cpHeader = ["StudentID", "StudentLastName", "StudentFirstName", "StudentMiddleInitial", "Grade", "TermTested", "TermRostered", "SchoolName", "InstructorName", "ClassName", "Subject", "Course", "TestName", "Status", "Reason", "PercentRapidGuessed", "Duration", "DateTested", "RitScore", "StandardError", "AchievementPercentile", "InstructionalArea1Name", "InstructionalArea1RIT", "InstructionalArea2Name", "InstructionalArea2RIT"];
function classProfile(subject, course, rits, date, term, withInvalid) {
  const rows = [cpHeader];
  students.forEach(([id, last, first], i) => {
    rows.push([id, last, first, "", "5", term, term, "Test School", "Teacher, Test", "5.4", subject, course, "Growth: " + course, "Growth Event", "N/A", "0", "50", date, rits[i], "3.3", pct(rits[i]), "Area one", rits[i] - 3, "Area two", rits[i] + 2]);
  });
  if (withInvalid) {
    const [id, last, first] = students[4];
    rows.push([id, last, first, "", "5", term, term, "Test School", "Teacher, Test", "5.4", subject, course, "Screening: " + course, "Invalid test", "SEM too high", "", "", "09/08/26", "", "", "", "", "", "", ""]);
  }
  return csv(rows);
}
// A Class Profile that also lists screening tests: one with a score and a later
// date for a student who also has a growth test, and one with no score. Only
// Growth tests are used, so neither may reach a record.
function classProfileWithScreeners(subject, course, rits, date, term) {
  const rows = [cpHeader];
  students.forEach(([id, last, first], i) => {
    rows.push([id, last, first, "", "5", term, term, "Test School", "Teacher, Test", "5.4", subject, course, "Growth: " + course + " (with Screen Reader Compatibility)", "Growth Event", "N/A", "0", "50", date, rits[i], "3.3", pct(rits[i]), "Area one", rits[i] - 3, "Area two", rits[i] + 2]);
  });
  const [id, last, first] = students[1];
  rows.push([id, last, first, "", "5", term, term, "Test School", "Teacher, Test", "5.4", subject, course, "Screening: " + course + " 1.1 (with Screen Reader Compatibility)", "Growth Event", "N/A", "0", "20", "09/29/26", 150, "3.5", pct(150), "Area one", 147, "Area two", 152]);
  const [id2, last2, first2] = students[4];
  rows.push([id2, last2, first2, "", "5", term, term, "Test School", "Teacher, Test", "5.4", subject, course, "Screening: " + course + " 1.1", "Invalid test", "SEM too high", "", "", "09/08/26", "", "", "", "", "", "", ""]);
  return csv(rows);
}
// Fall to spring in mathematics. Each student gains 8 RIT unless gains says otherwise.
function growthASG(gains) {
  const rows = [asgHeader];
  students.forEach(([id, last, first], i) => {
    const gain = gains ? gains[i] : 8;
    rows.push(["Spring 2026-2027", "Spring 2026-2027", "Test District", "Test School", "Teacher, Test", "5.4", "Mathematics", "Math K-12", "Class", "2025", "Fall 2026 - Spring 2027", "4", "32", id, last, first, "5", "9/21/26", math[i], "3.3", pct(math[i]), "50", "5/20/27", math[i] + gain, "3.3", pct(math[i] + gain), "50", (math[i] + 9).toFixed(2), "9", String(gain), gains ? (gain >= 14 ? "80" : "30") : "48"]);
  });
  return csv(rows);
}

const browser = await chromium.launch();
async function load(files) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem("asg-dashboard-preferences", JSON.stringify({ reducedMotion: true, supportPromptOff: true, supportPromptLastShown: Date.now(), view: "full" }));
    } catch (error) { /* storage may be unavailable */ }
  });
  await page.goto(pathToFileURL(TARGET).href);
  await page.setInputFiles("#csvInput", files.map(([name, text]) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) })));
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => ({
    mode: state.dataWindow.mode,
    window: state.dataWindow.currentWindowLabel,
    rows: state.allRows.filter((row) => row.hasCurrentScore).length,
    projections: state.allRows.filter((row) => row.forwardProjection).length,
    pairs: state.allRows.filter((row) => row.hasGrowthPair).length,
    areas: state.allRows.filter((row) => row.hasInstructionalAreas).length,
    projectionView: isProjectionView(),
    status: document.getElementById("statusText") ? document.getElementById("statusText").textContent : "",
    quality: document.getElementById("qualityDetail") ? document.getElementById("qualityDetail").innerText : "",
    names: Array.from(new Set(state.allRows.map((row) => row.studentName))).sort(),
    records: state.allRows.length,
    screeners: state.allRows.filter((row) => /^\s*screening/i.test(row.testName || "")).length,
    screeningCount: state.diagnostics ? state.diagnostics.screeningCount : 0,
    readingRIT: Object.fromEntries(state.allRows.filter((row) => row.subject === "Reading").map((row) => [row.studentID, row.currentRIT])),
    statusLine: document.getElementById("statusLine") ? document.getElementById("statusLine").textContent : ""
  }));
  await page.close();
  return { info, errors };
}

console.log("Fall projection with its Class Profiles");
const combined = await load([
  ["projection.csv", projectionASG()],
  ["CP_Math_Fall2026.csv", classProfile("Mathematics", "Math K-12", math, "09/21/26", "Fall 2026-2027 (Most Recent)", false)],
  ["CP_Reading_Fall2026.csv", classProfile("Language Arts", "Reading", read, "09/22/26", "Fall 2026-2027 (Most Recent)", true)]
]);
const c = combined.info;
check(c.mode === "baseline" && c.projectionView, "read as one window with NWEA's projection, not as growth (" + c.mode + ")");
check(c.projections === 12 && c.pairs === 0 && c.rows === 12, "every projection kept, no growth pair, one record per student and subject (" + JSON.stringify({ projections: c.projections, pairs: c.pairs, rows: c.rows }) + ")");
check(c.areas === 12, "the Class Profile's instructional areas sit on the projection records (" + c.areas + ")");
check(c.window === "Fall 2026", "the window is named Fall 2026 (" + c.window + ")");
check(!/Two test windows/.test(c.quality), "an invalid, unscored attempt is not counted as a second window");
check(c.names.includes("Amal Alpha") && !c.names.some((name) => name === name.toUpperCase()), "names are in proper case (" + c.names.slice(0, 3).join(", ") + ")");
check(combined.errors.length === 0, "no page errors" + (combined.errors.length ? ": " + combined.errors.join(" | ") : ""));

console.log("Class Profiles alone");
const cps = await load([
  ["CP_Math_Fall2026.csv", classProfile("Mathematics", "Math K-12", math, "09/21/26", "Fall 2026-2027 (Most Recent)", false)],
  ["CP_Reading_Fall2026.csv", classProfile("Language Arts", "Reading", read, "09/22/26", "Fall 2026-2027 (Most Recent)", false)]
]);
check(cps.info.mode === "baseline" && cps.info.window === "Fall 2026" && cps.info.rows === 12, "one fall window named Fall 2026 (" + cps.info.window + ")");

console.log("Screening tests");
const screened = await load([
  ["projection.csv", projectionASG()],
  ["CP_Math_Fall2026.csv", classProfile("Mathematics", "Math K-12", math, "09/21/26", "Fall 2026-2027 (Most Recent)", false)],
  ["CP_Reading_Fall2026.csv", classProfileWithScreeners("Language Arts", "Reading", read, "09/22/26", "Fall 2026-2027 (Most Recent)")]
]);
const sc = screened.info;
check(sc.screeners === 0 && sc.screeningCount === 2, "screening tests are left out, not read (" + sc.screeners + " kept, " + sc.screeningCount + " left out)");
check(sc.records === 12 && sc.projections === 12 && sc.pairs === 0 && sc.mode === "baseline", "the records are the growth tests only, still a projection (" + JSON.stringify({ records: sc.records, projections: sc.projections, pairs: sc.pairs, mode: sc.mode }) + ")");
check(sc.readingRIT["90002"] === read[1], "a later screening score does not replace the student's growth score (" + sc.readingRIT["90002"] + ", expected " + read[1] + ")");
check(/Screening tests left out/.test(sc.quality) && /2 screening tests were left out/.test(sc.statusLine), "the Data Check and the status line say what was left out");
check(screened.errors.length === 0, "no page errors");
// A growth test whose name only mentions the screen reader version is kept.
const screenReader = await load([
  ["CP_Reading_Fall2026.csv", classProfileWithScreeners("Language Arts", "Reading", read, "09/22/26", "Fall 2026-2027 (Most Recent)")]
]);
check(screenReader.info.records === 6 && screenReader.info.screeningCount === 2, "a Growth test with \u201cScreen Reader Compatibility\u201d in its name is kept (" + screenReader.info.records + " records)");
const onlyScreeners = await load([["CP_Screening.csv", (() => {
  const lines = classProfileWithScreeners("Language Arts", "Reading", read, "09/22/26", "Fall 2026-2027 (Most Recent)").trim().split("\n");
  return lines.filter((line, index) => index === 0 || /Screening/.test(line)).join("\n") + "\n";
})()]]);
check(onlyScreeners.info.records === 0 && /only Growth tests are used/.test(onlyScreeners.info.statusLine), "a file of nothing but screening tests says so (" + onlyScreeners.info.statusLine + ")");

console.log("Growth export with a spring Class Profile");
const growth = await load([
  ["growth.csv", growthASG()],
  ["CP_Math_Spring2027.csv", classProfile("Mathematics", "Math K-12", math.map((rit) => rit + 8), "05/20/27", "Spring 2026-2027 (Most Recent)", false)]
]);
const g = growth.info;
check(g.mode === "growth" && g.pairs === 6 && g.rows === 6 && g.areas === 6, "still merges into growth records with the areas added (" + JSON.stringify({ mode: g.mode, pairs: g.pairs, rows: g.rows, areas: g.areas }) + ")");
check(growth.errors.length === 0, "no page errors");

console.log("Grade level in the Grouping table");
{
  // Grade 5 fall maths: the typical Grade 4 score is 197, Grade 5 206, Grade 6 210.
  const fives = [205, 202, 206, 210, 160, 209];
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => { try { localStorage.clear(); } catch (error) { /* storage may be unavailable */ } });
  await page.goto(pathToFileURL(TARGET).href);
  await page.setInputFiles("#csvInput", [{ name: "CP_Math_Fall2026.csv", mimeType: "text/csv", buffer: Buffer.from(classProfile("Mathematics", "Math K-12", fives, "09/21/26", "Fall 2026-2027 (Most Recent)", false)) }]);
  await page.waitForTimeout(2200);
  const seen = await page.evaluate(() => {
    const byRit = {};
    state.allRows.forEach((row) => {
      byRit[row.currentRIT] = {
        label: row.usNormEquivalentLabel, gap: row.usNormGradeGap, planning: row.usNormPlanningGap, delta: row.usNormDeltaRIT,
        cell: usNormGradeCell(row).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        risk: /status-risk/.test(usNormGradeCell(row)), watch: /status-watch/.test(usNormGradeCell(row)),
        reason: getBaselineFocusReasons(row).filter((text) => /Has reached/.test(text)).join(" | "),
        level: usNormLevelText(row)
      };
    });
    return {
      byRit,
      watchWithPlanningZero: suggestBaselineGroup({ currentPercentile: 50, usNormPlanningGap: 0 }),
      watchWithPlanningBehind: suggestBaselineGroup({ currentPercentile: 50, usNormPlanningGap: -1 })
    };
  });
  const r = seen.byRit;
  check(r[205].label === "4" && r[205].gap === -1 && r[205].level === "Grade 4" && /Norm level 4/.test(r[205].cell) && /vs grade 5 \(-1 grade\)/.test(r[205].cell),
    "the Grouping table is strict: a Grade 5 student one point under the Grade 5 fall score is Norm level 4, -1 grade (" + r[205].cell + ")");
  check(r[206].label === "5" && r[206].gap === 0 && r[209].label === "5" && r[209].gap === 0 && r[210].label === "6" && r[210].gap === 1,
    "on the Grade 5 score, or above it short of Grade 6, is level 5; on the Grade 6 score is level 6 (+1)");
  check(r[205].planning === 0 && r[205].risk === false && r[205].watch === true && r[205].reason === "",
    "a shortfall inside measurement error is described but not flagged: not red, no behind reason (planning gap " + r[205].planning + ")");
  check(r[202].planning === -1 && r[202].risk === true && /Has reached Grade 4, not yet the typical score for grade 5/.test(r[202].reason),
    "beyond 3 RIT it is flagged, and the reason says what was reached (" + r[202].reason + ")");
  check(r[160].level === "Grade 1", "a score far below still gets the grade it has reached (" + r[160].level + ")");
  check(seen.watchWithPlanningZero === "Core Instruction" && seen.watchWithPlanningBehind === "Watch Group",
    "mid-band students are grouped as Watch only when behind beyond measurement error");
  check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await page.close();
}

console.log("Choosing columns");
{
  // A fall file with NWEA's projection (one window), and a spring file with two
  // windows in which some students gained a great deal and one very little.
  const gains = [20, 2, 14, 25, 16, 11];
  const sets = {
    "a fall file": [
      ["projection.csv", projectionASG()],
      ["CP_Math_Fall2026.csv", classProfile("Mathematics", "Math K-12", math, "09/21/26", "Fall 2026-2027 (Most Recent)", false)],
      ["CP_Reading_Fall2026.csv", classProfile("Language Arts", "Reading", read, "09/22/26", "Fall 2026-2027 (Most Recent)", true)]
    ],
    "a spring file": [
      ["growth.csv", growthASG(gains)],
      ["CP_Math_Spring2027.csv", classProfile("Mathematics", "Math K-12", math.map((rit, i) => rit + gains[i]), "05/20/27", "Spring 2026-2027 (Most Recent)", false)]
    ]
  };
  // What each table is for, as the columns Key columns must keep.
  // Each also names a column to switch off by hand: [key, heading].
  const tables = [
    ["priority", "the support list", "exportPriority", { "a fall file": ["Subject", "Why it is flagged", "Action"], "a spring file": ["Subject", "Priority Reason", "Action"] }, ["studentID", "Student ID"]],
    ["grouping", "the grouping table", "exportGrouping", { "a fall file": ["Subject", "Planning group", "Suggested teacher action"], "a spring file": ["Subject", "Suggested Group", "Suggested Teacher Action"] }, ["studentID", "Student ID"]],
    ["celebration", "the strengths list", "exportCelebration", { "a fall file": ["Subject", "Strength", "Extension"], "a spring file": ["Subject", "Celebration Reason", "Next Extension"] }, ["studentID", "Student ID"]],
    ["goal", "the goals table", "exportGoals", { "a fall file": ["Subject", "NWEA target", "Gain to grade level"], "a spring file": ["Subject", "Keep-pace target", "Gain to grade level"] }, ["currentPercentile", "Current %ile"]]
  ];
  async function openWith(files, prefs) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((stored) => {
      try {
        localStorage.clear();
        localStorage.setItem("asg-dashboard-preferences", JSON.stringify(Object.assign({ reducedMotion: true, supportPromptOff: true, supportPromptLastShown: Date.now(), view: "full" }, stored)));
      } catch (error) { /* storage may be unavailable */ }
    }, prefs || {});
    await page.goto(pathToFileURL(TARGET).href);
    await page.setInputFiles("#csvInput", files.map(([name, text]) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) })));
    await page.waitForTimeout(2500);
    return { page, errors };
  }
  const headsOf = (page, table) => page.evaluate((id) => [...document.querySelectorAll("#" + id + "Table thead th")].map((th) => th.textContent.trim()), table);
  const buttonText = (page, table) => page.evaluate((id) => document.getElementById(id + "ColumnsBtn").textContent, table);
  const csvOf = (page, fn) => page.evaluate((name) => {
    let out = "";
    const original = window.downloadText;
    window.downloadText = (file, text) => { out = text; };
    window[name]();
    window.downloadText = original;
    return out;
  }, fn);
  const panelOf = (page, table) => page.evaluate((id) => {
    const button = document.getElementById(id + "ColumnsBtn");
    const panel = document.getElementById(id + "Columns");
    const first = panel.querySelector("input[data-col-key]");
    return { hidden: button.hidden, text: button.textContent, open: !panel.hidden, expanded: button.getAttribute("aria-expanded"), rows: document.querySelectorAll("#" + id + "Table tbody tr").length, boxes: panel.querySelectorAll("input[data-col-key]").length, firstFixed: Boolean(first && first.checked && first.disabled) };
  }, table);

  const everyHeads = {};
  for (const [setName, files] of Object.entries(sets)) {
    const { page, errors } = await openWith(files);
    const all = {};
    for (const [table] of tables) all[table] = await headsOf(page, table);
    everyHeads[setName] = all;
    check(await page.evaluate(() => ["sec-priority", "sec-grouping", "sec-celebration", "sec-goals"].every((id) => /Columns/.test(SECTION_HELP[id].act))), "the help for the four tables says there is a Columns button (" + setName + ")");

    for (const [table, label, exportFn, mustKeepBySet, [dropKey, dropHeading]] of tables) {
      const where = label + " on " + setName;
      const mustKeep = mustKeepBySet[setName];
      const mine = all[table];
      const start = await panelOf(page, table);
      check(start.rows > 0 && !start.hidden && start.text === "Columns" && !start.open && start.expanded === "false", where + ": a Columns button, closed, every column on to begin with (" + mine.length + " columns)");
      const csvAll = await csvOf(page, exportFn);
      await page.click("#" + table + "ColumnsBtn");
      const opened = await panelOf(page, table);
      check(opened.open && opened.expanded === "true" && opened.boxes === mine.length && opened.firstFixed, where + ": it opens a tick-box for every column, the first ticked and fixed (" + opened.boxes + ")");
      const said = await page.evaluate((id) => document.querySelector("#" + id + "Columns .col-panel-head").innerText, table);
      check(/does not change a CSV export/.test(said) && !/keep every column/i.test(said), where + ": the list says hiding a column does not change a CSV export, and claims no more (" + said.replace(/\s+/g, " ").trim() + ")");
      await page.emulateMedia({ media: "print" });
      const printed = await page.evaluate((id) => ({ button: getComputedStyle(document.getElementById(id + "ColumnsBtn")).display, panel: getComputedStyle(document.getElementById(id + "Columns")).display }), table);
      await page.emulateMedia({ media: "screen" });
      check(printed.button === "none" && printed.panel === "none", where + ": neither the button nor the open list of columns is printed");

      if (table === "goal") await page.evaluate(() => { document.getElementById("goalCards").firstElementChild.__kept = true; });
      await page.uncheck("#" + table + 'Columns input[data-col-key="' + dropKey + '"]');
      await page.waitForTimeout(150);
      const afterOne = await headsOf(page, table);
      const buttonOne = await buttonText(page, table);
      check(afterOne.length === mine.length - 1 && !afterOne.includes(dropHeading) && buttonOne === "Columns · " + (mine.length - 1) + " of " + mine.length, where + ": unticking " + dropHeading + " takes it out and the button says how many are shown (" + buttonOne + ")");
      if (table === "goal") check(await page.evaluate(() => Boolean(document.getElementById("goalCards").firstElementChild.__kept)), where + ": choosing columns leaves the cards above the table as they were");
      const others = [];
      for (const [other] of tables) if (other !== table) others.push(JSON.stringify(await headsOf(page, other)) === JSON.stringify(all[other]) && (await buttonText(page, other)) === "Columns");
      check(others.every(Boolean), where + ": the other tables are left alone");
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("asg-dashboard-preferences")));
      const first = await page.evaluate(() => Array.from(new Set(state.allRows.map((row) => row.studentName.split(/\s+/)[0]).filter((name) => name.length > 2))));
      check(JSON.stringify(stored.columns) === JSON.stringify({ [table]: [dropKey] }) && !first.some((name) => JSON.stringify(stored).includes(name)), where + ": the choice is remembered as column keys only, with no name in it (" + JSON.stringify(stored.columns) + ")");
      check((await csvOf(page, exportFn)) === csvAll, where + ": an export is unchanged, every row and every column of it");

      await page.click("#" + table + 'Columns [data-col-preset="key"]');
      await page.waitForTimeout(150);
      const key = await headsOf(page, table);
      const expected = await page.evaluate((id) => {
        const keys = new Set(COLUMN_CHOICES[id].key);
        return columnLists[id].filter((column, index) => index === 0 || keys.has(column[1])).map((column) => column[0]);
      }, table);
      check(key.length >= 5 && key.length < mine.length && JSON.stringify(key) === JSON.stringify(expected) && key[0] === mine[0] && mustKeep.every((name) => key.includes(name)), where + ": Key columns keeps the student and what the table is for (" + key.join(", ") + ")");
      check((await csvOf(page, exportFn)) === csvAll, where + ": and an export is unchanged");
      const widths = await page.evaluate((id) => { const box = document.getElementById(id + "Table"); return { content: box.scrollWidth, shown: box.clientWidth }; }, table);
      check(widths.content <= widths.shown + 1, where + ": with the key columns the table fits the page and does not scroll sideways (" + widths.content + " in " + widths.shown + ")");

      await page.click("#" + table + 'Columns [data-col-preset="all"]');
      await page.waitForTimeout(150);
      const restored = await headsOf(page, table);
      const storedAfter = await page.evaluate(() => JSON.parse(localStorage.getItem("asg-dashboard-preferences")));
      check(JSON.stringify(restored) === JSON.stringify(mine) && !storedAfter.columns[table] && (await buttonText(page, table)) === "Columns", where + ": All columns brings every column back and forgets the choice");

      await page.focus("#" + table + 'Columns input[data-col-key="subject"]');
      await page.keyboard.press("Escape");
      check(await page.evaluate((id) => document.getElementById(id + "Columns").hidden && document.activeElement === document.getElementById(id + "ColumnsBtn") && document.getElementById(id + "ColumnsBtn").getAttribute("aria-expanded") === "false", table), where + ": Escape closes the list of columns and returns to the button");
    }
    check(errors.length === 0, "no page errors on " + setName + (errors.length ? ": " + errors.join(" | ") : ""));
    await page.close();
  }

  // Each table keeps its own choice at the same time, and a stored choice is
  // honoured; a hand-edited one cannot do harm.
  const fall = sets["a fall file"];
  const kept = await openWith(fall, { columns: { priority: ["studentID", "className"], grouping: ["studentID", "className", "subject"], celebration: ["className"], goal: ["currentPercentile", "studentGrade"] } });
  const keptHeads = {};
  for (const [table] of tables) keptHeads[table] = await headsOf(kept.page, table);
  const dropped = { priority: 2, grouping: 3, celebration: 1, goal: 2 };
  check(tables.every(([table]) => keptHeads[table].length === everyHeads["a fall file"][table].length - dropped[table]) && !keptHeads.priority.includes("Student ID") && !keptHeads.grouping.includes("Subject") && !keptHeads.celebration.includes("Class") && keptHeads.celebration.includes("Student ID") && !keptHeads.goal.includes("Current %ile") && !keptHeads.goal.includes("Grade") && keptHeads.goal.includes("Subject"),
    "a remembered choice for each of the four tables is there when the page opens (" + tables.map(([table]) => table + " " + keptHeads[table].length).join(", ") + " columns)");
  check(kept.errors.length === 0, "no page errors with remembered choices");
  await kept.page.close();
  const hostile = await openWith(fall, { columns: {
    priority: ["studentName", "<img src=x onerror=alert(1)>", 5, null, "a".repeat(80), "subject"],
    grouping: ["studentName", "x".repeat(41), { toString: "no" }, "subject", "subject"],
    celebration: [5, null, "studentID"],
    goal: ["studentName", "currentPercentile", "currentPercentile", "<b>bold</b>"],
    nothing: ["subject"],
    __proto__: { polluted: true }
  } });
  const hostileHeads = {};
  for (const [table] of tables) hostileHeads[table] = await headsOf(hostile.page, table);
  const hostileStored = await hostile.page.evaluate(() => state.prefs.columns);
  const every = everyHeads["a fall file"];
  check(JSON.stringify(hostileStored) === JSON.stringify({ priority: ["studentName", "subject"], grouping: ["studentName", "subject"], celebration: ["studentID"], goal: ["studentName", "currentPercentile"] })
    && tables.every(([table]) => hostileHeads[table][0] === every[table][0]) && hostileHeads.priority.length === every.priority.length - 1 && hostileHeads.grouping.length === every.grouping.length - 1 && hostileHeads.celebration.length === every.celebration.length - 1 && hostileHeads.goal.length === every.goal.length - 1,
    "a hand-edited choice is cleaned: odd keys, repeats and other tables dropped, and no first column can be switched off (" + JSON.stringify(hostileStored) + ")");
  check(hostile.errors.length === 0 && (await hostile.page.evaluate(() => ({}).polluted === undefined)), "and does no harm");
  await hostile.page.close();
}

console.log("Goal sheets");
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem("asg-dashboard-preferences", JSON.stringify({ reducedMotion: true, supportPromptOff: true, supportPromptLastShown: Date.now(), view: "full" }));
    } catch (error) { /* storage may be unavailable */ }
  });
  await page.goto(pathToFileURL(TARGET).href);
  await page.setInputFiles("#csvInput", [
    ["projection.csv", projectionASG()],
    ["CP_Math_Fall2026.csv", classProfile("Mathematics", "Math K-12", math, "09/21/26", "Fall 2026-2027 (Most Recent)", false)],
    ["CP_Reading_Fall2026.csv", classProfile("Language Arts", "Reading", read, "09/22/26", "Fall 2026-2027 (Most Recent)", false)]
  ].map(([name, text]) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) })));
  await page.waitForTimeout(2500);
  const html = await page.evaluate(() => {
    window.__sheets = "";
    window.open = () => ({ document: { open() { }, write(text) { window.__sheets += text; }, close() { } }, focus() { }, print() { } });
    printGoalSheets();
    return window.__sheets;
  });
  const sheetPage = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await sheetPage.setContent(html);
  await sheetPage.emulateMedia({ media: "print" });
  const sheets = await sheetPage.evaluate(() => ({ sheets: document.querySelectorAll(".sheet").length, lines: document.querySelectorAll(".gs-gradelevel").length, text: document.body.innerText }));
  const pdf = await sheetPage.pdf({ preferCSSPageSize: true, printBackground: true });
  const pdfPages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
  await sheetPage.close();
  check(sheets.sheets === 12 && pdfPages === 12, "each of the 6 students' goal sheets, with Mathematics and Reading, prints as two pages (" + pdfPages + " pages, " + sheets.sheets + " sheets)");
  check(sheets.lines === 12 && /(At my grade level|Grade\s\d level|Kindergarten level)/.test(sheets.text) && /Typical score in the (fall|winter|spring): /.test(sheets.text) && !/About Grade/.test(sheets.text),
    "every subject on the goal sheet says what grade level the score has reached on the US norms (" + sheets.lines + " lines)");
  // Safari lays a printed page out 1.25 times as wide as the paper is in
  // points (744px for A4, not 794) and shrinks that to fit, which prints
  // everything about 7% larger than its size here and wraps it differently:
  // a page that measured as fitting ran onto a second sheet, four pages a
  // student. A document that is itself A4 wide is laid out at 794px and
  // printed at its true size, so the sheets must stay A4 wide in a narrower
  // window.
  {
    const narrow = await browser.newPage({ viewport: { width: 744, height: 1052 } });
    await narrow.setContent(html);
    await narrow.emulateMedia({ media: "print" });
    const widths = await narrow.evaluate(() => ({
      body: document.body.getBoundingClientRect().width,
      sheet: document.querySelector(".sheet").getBoundingClientRect().width,
      scroll: document.documentElement.scrollWidth
    }));
    await narrow.close();
    check(Math.abs(widths.body - 793.7) < 1 && Math.abs(widths.sheet - 793.7) < 1 && widths.scroll >= 793,
      "the goal sheets stay A4 wide in a narrower print window, so Safari prints them at true size (body " + widths.body.toFixed(0) + "px, sheet " + widths.sheet.toFixed(0) + "px, scroll " + widths.scroll + "px)");
  }
  // A sheet showing one subject, or Reading and Language together, is one
  // page; any other mix is two, the data and then the plan. Two is a hard
  // limit (front and back of one sheet of paper):
  // however many subjects or areas a student has, and however long the name,
  // the printed file never runs to a third page.
  const printedPages = async (shape) => {
    const printed = await page.evaluate((shape) => {
      const saved = state.filteredRows;
      const savedFit = window.measureGoalSheets;
      const base = saved.filter((row) => row.goals || row.forwardProjection);
      const rows = saved.slice();
      const extra = { five: 3, eight: 6, twelve: 10 }[shape.subjects] || 0;
      for (let k = 0; k < extra; k++) base.forEach((row) => rows.push(Object.assign({}, row, { subject: "Extra subject number " + (k + 1) })));
      if (shape.areas) rows.forEach((row) => {
        if (!Number.isFinite(row.currentRIT)) return;
        row.hasInstructionalAreas = true;
        row.instructionalAreas = Array.from({ length: 8 }, (_, i) => ({ name: "Operations and Algebraic Thinking strand " + (i + 1), rit: row.currentRIT + (i % 3) * 4 - 4, delta: (i % 3) * 4 - 4 - (i === 0 ? 6 : 0) }));
      });
      if (shape.single) { const keep = rows[0].subject; for (let i = rows.length - 1; i >= 0; i--) if (rows[i].subject !== keep) rows.splice(i, 1); }
      if (shape.english) rows.forEach((row, i) => { rows[i] = Object.assign({}, row, { subject: /math/i.test(row.subject) ? "Language" : row.subject === "Language" ? "Language" : "Reading" }); });
      if (shape.name) rows.forEach((row) => { row.studentName = "Abdulrahman Mohammed Al Nahyan Al Mazrouei Bin Khalifa Al Qubaisi Al Hamed"; });
      if (shape.noFit) window.measureGoalSheets = () => null;
      if (shape.noMeasure) { const create = document.createElement.bind(document); document.createElement = (tag, ...rest) => { if (String(tag).toLowerCase() === "iframe") throw new Error("blocked"); return create(tag, ...rest); }; }
      state.filteredRows = rows;
      window.__sheets = "";
      const open = window.open;
      window.open = () => ({ document: { open() { }, write(text) { window.__sheets += text; }, close() { } }, focus() { }, print() { } });
      try { printGoalSheets(); } finally { window.open = open; state.filteredRows = saved; window.measureGoalSheets = savedFit; }
      return { html: window.__sheets, students: new Set(rows.filter((row) => row.goals || row.forwardProjection).map((row) => studentKey(row))).size };
    }, shape);
    if (shape.noMeasure) await page.reload();
    const view = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await view.setContent(printed.html);
    await view.emulateMedia({ media: "print" });
    const inked = await view.evaluate(() => Math.max(...[...document.querySelectorAll(".sheet")].map((sheet) => {
      const top = sheet.getBoundingClientRect().top;
      let lowest = 0;
      sheet.querySelectorAll("*").forEach((el) => { const box = el.getBoundingClientRect(); if (box.width > 0 && box.height > 0) lowest = Math.max(lowest, box.bottom - top); });
      return lowest / 96 * 25.4;
    })));
    const out = await view.pdf({ preferCSSPageSize: true, printBackground: true });
    await view.close();
    return { pages: (out.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length, students: printed.students, lowest: inked };
  };
  const plain = await printedPages({});
  check(plain.pages === plain.students * 2, "a sheet with Mathematics and Reading prints as two pages, the data and then the plan (" + plain.pages + " pages for " + plain.students + " students)");
  const single = await printedPages({ single: true });
  check(single.pages === single.students, "filtered to one subject, every sheet is one page (" + single.pages + " pages for " + single.students + " students)");
  check(single.lowest <= 294.5, "  and nothing on it runs past the page (lowest content at " + single.lowest.toFixed(0) + " mm of 297)");
  const english = await printedPages({ english: true });
  check(english.pages === english.students, "Reading and Language together, English, is one page (" + english.pages + " pages for " + english.students + " students)");
  check(english.lowest <= 294.5, "  and nothing on it runs past the page (lowest content at " + english.lowest.toFixed(0) + " mm of 297)");
  const stress = [
    ["5 subjects", { subjects: "five" }],
    ["8 subjects", { subjects: "eight" }],
    ["12 subjects (only the first 8 are printed)", { subjects: "twelve" }],
    ["8 areas in every subject", { areas: true }],
    ["a 70-character name", { name: true }],
    ["8 subjects, 8 areas each and the long name", { subjects: "eight", areas: true, name: true }]
  ];
  for (const [label, shape] of stress) {
    const result = await printedPages(shape);
    check(result.pages >= result.students && result.pages <= result.students * 2, "goal sheets with " + label + " print as one or two pages per student, never more (" + result.pages + " pages for " + result.students + " students)");
    check(result.lowest <= 294.5, "  and nothing on any of them runs past the page (lowest content at " + result.lowest.toFixed(0) + " mm of 297)");
  }
  // The page-size box alone must hold the limit even if nothing was shrunk.
  const unfitted = await printedPages({ subjects: "twelve", areas: true, name: true, noFit: true });
  check(unfitted.pages <= unfitted.students * 2, "even with no measuring and no shrinking, the page box keeps it to two pages per student at most (" + unfitted.pages + " pages for " + unfitted.students + " students)");
  const crowded = await printedPages({ subjects: "eight" });
  check(crowded.pages === crowded.students * 2, "a student with 8 subjects gets the two-page sheet, not one page shrunk past reading (" + crowded.pages + " pages for " + crowded.students + " students)");
  // Grade level on the goal sheet is strict: the highest grade whose typical
  // score in that season the score has reached, with no "about" and no
  // allowance. A Grade 5 child under the typical Grade 5 score is placed in
  // Grade 4, so that "Grade 5 level" never reads as "working at Grade 5" to a
  // family when the score has not got there.
  const cases = await page.evaluate(() => {
    const line = (subject, season, grade, rit) => {
      const level = goalSheetGradeLevel({ subject, currentSeason: season, usNormStudentGrade: grade, currentRIT: rit });
      return level ? level.headline + " | " + level.detail : null;
    };
    const stretch = (acceleration) => needsStretchGoal({ alreadyAtOrAbove: false, acceleration });
    return {
      k: line("Mathematics", "fall", "5", 145),
      below: line("Mathematics", "fall", "5", 140),
      oneUnder: line("Mathematics", "fall", "5", 205),
      onIt: line("Mathematics", "fall", "5", 206),
      aboveIt: line("Mathematics", "fall", "5", 209),
      nextGrade: line("Mathematics", "fall", "5", 210),
      top: line("Mathematics", "fall", "5", 230),
      shared: line("Reading", "fall", "7", 216),
      sharedNoGrade: line("Reading", "fall", null, 216),
      sharedBelow: line("Reading", "fall", "11", 216),
      topNoGrade: line("Mathematics", "fall", null, 230),
      none: goalSheetGradeLevel({ subject: "Mathematics", currentSeason: null, usNormStudentGrade: "5", currentRIT: 200 }),
      noGrade: line("Reading", "fall", null, 190),
      stretchInside: stretch(3), stretchOutside: stretch(4)
    };
  });
  check(/^Kindergarten level \|/.test(cases.k) && /Kindergarten = 141, Grade 5 = 206/.test(cases.k), "a Grade 5 student on 145 in fall maths has reached the Kindergarten score, not Grade 1 (" + cases.k + ")");
  check(/^Below Kindergarten level/.test(cases.below), "under the lowest typical score it says below, not a grade (" + cases.below + ")");
  check(/^Grade 4 level \|/.test(cases.oneUnder) && /Grade 4 = 197, Grade 5 = 206/.test(cases.oneUnder),
    "a Grade 5 student one point under the Grade 5 fall score is placed in Grade 4, with both scores (" + cases.oneUnder + ")");
  // At or above the child's own grade, the sheet says "at my grade level" and
  // nothing higher: a family reads "Grade 6 level" on a Grade 5 child as "no
  // need to do more". The table a teacher plans from still shows the level.
  check([cases.onIt, cases.aboveIt, cases.nextGrade, cases.top, cases.shared].every((text) => /^At my grade level \| Typical score in the (fall|winter|spring): Grade 5 = 206\.$/.test(text) || /^At my grade level \| Typical score in the fall: Grade 7 = 212\.$/.test(text)),
    "on, above or well above the child's own grade's typical score is \u201cat my grade level\u201d, never a higher grade (" + [cases.onIt, cases.nextGrade, cases.top].join(" / ") + ")");
  check(/^Grade 8 to 9 level \|/.test(cases.sharedNoGrade) && /^Above Grade 12 level/.test(cases.topNoGrade) && /^Grade 8 to 9 level \| Typical score in the fall: Grades 8 and 9 = 216, Grade 11 = 218\.$/.test(cases.sharedBelow),
    "with no grade recorded, or below the child's own grade, grades that share a score are named together and past the top of the table says above");
  check(![cases.k, cases.below, cases.oneUnder, cases.onIt, cases.nextGrade, cases.top, cases.shared, cases.sharedNoGrade].some((text) => /About /i.test(text)), "the wording never says \u201cabout\u201d");
  check(cases.none === null && /^Grade 3 level \| Typical score in the fall: Grade 3 = 185\.$/.test(cases.noGrade), "no season gives no line; no recorded grade gives the grade reached without a comparison");
  check(cases.stretchInside === false && cases.stretchOutside === true, "a stretch of 3 RIT or less to grade level is inside measurement error; 4 is not");
  check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await page.close();
}

console.log("Wall posters");
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem("asg-dashboard-preferences", JSON.stringify({ reducedMotion: true, supportPromptOff: true, supportPromptLastShown: Date.now(), view: "full" }));
    } catch (error) { /* storage may be unavailable */ }
  });
  await page.goto(pathToFileURL(TARGET).href);
  await page.setInputFiles("#csvInput", [{ name: "projection.csv", mimeType: "text/csv", buffer: Buffer.from(projectionASG()) }]);
  await page.waitForTimeout(2500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const result = await page.evaluate(() => {
    const base = state.filteredRows.find((row) => row.goals && Number.isFinite(row.currentRIT));
    // A made-up class: [subject, how many students sat it, percentile].
    const make = (spec) => {
      const rows = [];
      spec.forEach(([subject, count, percentile]) => {
        for (let i = 0; i < count; i += 1) {
          const pct = Array.isArray(percentile) ? percentile[i % percentile.length] : percentile;
          rows.push(Object.assign({}, base, {
            subject, studentID: "T-" + subject + "-" + i, studentName: "Pupil " + subject + " " + i,
            currentPercentile: pct, currentBand: getBand(pct), currentRIT: 200 + i,
            currentDuration: 40 + (i % 5), shortTest: false, rapidGuessed: false
          }));
        }
      });
      return rows;
    };
    const withRows = (rows, fn) => {
      const saved = state.filteredRows;
      state.filteredRows = rows;
      state.posterStudentCountCache = null;
      try { return fn(rows); } finally { state.filteredRows = saved; state.posterStudentCountCache = null; }
    };
    const poster = (id, rows, scope) => POSTERS.find((entry) => entry.id === id).body(scope || { rows, subject: null, label: null });
    const text = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.textContent; };
    const labels = (html) => { const d = document.createElement("div"); d.innerHTML = html; return [...d.querySelectorAll(".poster-strip-label")].map((node) => node.firstChild.textContent); };
    const out = {};
    // Rows per subject on the whole-class bands poster.
    out.bandsSmallDropped = withRows(make([["Mathematics", 12, [20, 50, 70]], ["Reading", 12, [30, 60, 90]], ["Science", 3, 40]]), (rows) => {
      const html = poster("bands", rows);
      return { labels: labels(html), lead: text(html).match(/\d+of us[^.]*?(?=One mark|Each band)/)[0] };
    });
    out.bandsPooled = withRows(make([["Mathematics", 12, [20, 50, 70]], ["Science", 3, 40], ["Art", 3, 55]]), (rows) => labels(poster("bands", rows)));
    out.bandsAllSmall = withRows(make([["Mathematics", 4, 20], ["Reading", 4, 50], ["Science", 4, 70], ["Art", 4, 90]]), (rows) => {
      const html = poster("bands", rows);
      return { labels: labels(html), hasRow: /One row per subject/.test(text(html)), lead: text(html).match(/\d+of us[^.]*?(?=One mark|Each band)/)[0] };
    });
    out.bandsOneEach = withRows(make([["Mathematics", 12, [20, 50, 70]]]), (rows) => text(poster("bands", rows, { rows, subject: "Mathematics", label: "Mathematics" })).match(/\d+of us[^.]*?(?=One mark|Each band)/)[0]);
    // The ladder: a median on a wall must stand on at least five children.
    out.ladder = withRows(make([["Mathematics", 12, 50], ["Science", 3, 50]]), (rows) => {
      const ladder = posterLadder(rows);
      return ladder ? ladder.panels.map((panel) => panel.subject) : null;
    });
    out.ladderNone = withRows(make([["Mathematics", 4, 50], ["Science", 4, 50]]), (rows) => posterLadder(rows));
    // The explainer's RIT is quoted for one subject only.
    out.explainerOne = withRows(make([["Mathematics", 12, 50]]), (rows) => text(poster("explainer", rows)));
    out.explainerMany = withRows(make([["Mathematics", 12, 50], ["Reading", 12, 50]]), (rows) => text(poster("explainer", rows)));
    // Subjects: a few points apart is "close", a real gap names a focus.
    out.subjectsClose = withRows(make([["Mathematics", 12, 50], ["Reading", 12, 52]]), (rows) => text(poster("subjects", rows)));
    out.subjectsApart = withRows(make([["Mathematics", 12, 50], ["Reading", 12, 70]]), (rows) => text(poster("subjects", rows)));
    // Test length: one test left open must not flatten every other bar.
    out.effort = withRows(make([["Mathematics", 20, 50]]), (rows) => {
      rows[0].currentDuration = 200;
      const strip = posterDurationStrip(rows);
      const heights = [...strip.html.matchAll(/class="poster-sky-bar[^"]*" style="height:([0-9.]+)%/g)].map((match) => Number(match[1]));
      return { heights, label: (strip.html.match(/poster-sky-max"><b>([^<]*)</) || [])[1], median: strip.median };
    });
    // Learning areas: a lone strength is a card on an empty sheet.
    const analysis = (areas) => ({ subjects: [{ subject: "Mathematics", areas }] });
    const area = (name, verdict) => ({ name, verdict, meanDelta: verdict === "gap" ? -3 : 3 });
    const areasOffered = (areas) => { state.strandAnalysis = analysis(areas); return POSTERS.find((entry) => entry.id === "areas").available(); };
    out.areas = {
      none: areasOffered([area("A", "even")]),
      oneStrength: areasOffered([area("A", "strength")]),
      twoStrengths: areasOffered([area("A", "strength"), area("B", "strength")]),
      oneGap: areasOffered([area("A", "gap")])
    };
    state.strandAnalysis = analysis([area("A", "strength"), area("B", "strength")]);
    out.areasStrengthMessage = POSTERS.find((entry) => entry.id === "areas").message();
    state.strandAnalysis = analysis([area("A", "gap")]);
    out.areasGapMessage = POSTERS.find((entry) => entry.id === "areas").message();
    // The sheet a poster is printed on is a fraction of a millimetre shorter
    // than the paper. Exactly the paper's height overflowed by a rounding error
    // in Safari's engine, and every A3 landscape or A4 portrait poster came out
    // as two pages with a blank one after it.
    out.pageBoxes = withRows(make([["Mathematics", 12, [20, 50, 70]], ["Reading", 12, [30, 60, 90]]]), () => Object.keys(POSTER_PAGES).map((orientation) => {
      els.posterOrientation.value = orientation;
      window.__posterHtml = "";
      const open = window.open;
      window.open = () => ({ document: { open() { }, write(html) { window.__posterHtml += html; }, close() { } }, focus() { }, print() { } });
      printPosters();
      window.open = open;
      const box = /\.poster-page \{ width: ([0-9.]+)mm; height: ([0-9.]+)mm;/.exec(window.__posterHtml);
      return { orientation, paper: POSTER_PAGES[orientation].paper, width: box && Number(box[1]), height: box && Number(box[2]) };
    }));
    return out;
  });
  check(JSON.stringify(result.bandsSmallDropped.labels) === JSON.stringify(["Mathematics", "Reading"]) && /of us, with 24 results across 2 subjects/.test(result.bandsSmallDropped.lead),
    "a subject only three children sat gets no row on the whole-class poster, and its results are not counted in it (" + result.bandsSmallDropped.labels.join(", ") + "; " + result.bandsSmallDropped.lead + ")");
  check(JSON.stringify(result.bandsPooled) === JSON.stringify(["Mathematics", "Other subjects"]), "small subjects are pooled into one row when the pool is big enough (" + result.bandsPooled.join(", ") + ")");
  check(result.bandsAllSmall.labels.length === 0 && !result.bandsAllSmall.hasRow && /of us, with 16 results across 4 subjects/.test(result.bandsAllSmall.lead),
    "when every subject is small the class is one strip with no subject rows (" + result.bandsAllSmall.lead + ")");
  check(/of us took the mathematics test/.test(result.bandsOneEach),
    "one result per child is not said twice (" + result.bandsOneEach + ")");
  check(JSON.stringify(result.ladder) === JSON.stringify(["Mathematics"]) && result.ladderNone === null,
    "a ladder is drawn only for a subject at least five students sat (" + JSON.stringify(result.ladder) + ")");
  check(/Ours: 20\d/.test(result.explainerOne) && /One per subject/.test(result.explainerMany) && !/Ours:/.test(result.explainerMany),
    "the explainer quotes the class's RIT for one subject and never a median across subjects");
  check(/How close we are\s*2 points/.test(result.subjectsClose) && !/Next focus/.test(result.subjectsClose) && /Next focus\s*Mathematics/.test(result.subjectsApart) && !/How close we are/.test(result.subjectsApart),
    "two subjects a few points apart are \u201cclose\u201d, not a strongest and a weakest; a real gap names the next focus");
  const heights = result.effort.heights;
  check(heights.length === 20 && Math.max(...heights) === 100 && heights.filter((height) => height === 100).length === 1 && Math.min(...heights) > 40 && /\+ min$/.test(result.effort.label),
    "one test left open does not flatten the test-length chart: it stops at twice the middle and the scale says so (" + result.effort.label + ", shortest bar " + Math.min(...heights) + "%)");
  check(result.areas.none === false && result.areas.oneStrength === false && result.areas.twoStrengths === true && result.areas.oneGap === true,
    "the learning-areas poster needs a gap, or two strengths, to have anything to say");
  check(!/Being behind/.test(result.areasStrengthMessage) && /Being behind/.test(result.areasGapMessage), "the learning-areas message follows what the poster shows");
  check(result.pageBoxes.length === 4 && result.pageBoxes.every((box) => box.width === box.paper.width && box.height < box.paper.height && box.height > box.paper.height - 3),
    "a poster's page box is just under the paper's height, so it cannot spill onto a second page in Safari (" + result.pageBoxes.map((box) => box.orientation + " " + box.height + "/" + box.paper.height).join(", ") + ")");
  // Copy the figures cannot carry. These were all on a wall once.
  const source = fs.readFileSync(TARGET, "utf8");
  const posterSource = source.slice(source.indexOf("const POSTERS = ["), source.indexOf("// Records for the catching-up poster"));
  const banned = [
    [/your age|our age|people your age/i, "\u201cstudents your age\u201d (a percentile compares a grade, not an age)"],
    [/40 percentile points/, "\u201cat least 40 percentile points\u201d for two bands (it is 21)"],
    [/how hard you have been working|how hard you worked|how hard you work/i, "growth as a measure of effort"],
    [/overtaking a (lot|fifth)/i, "overtaking claims for a band move"],
    [/\bslipped\b/i, "\u201cslipped\u201d for a percentile that moved down"],
    [/own starting point/i, "the growth score as a comparison with your own start"]
  ];
  banned.forEach(([pattern, what]) => check(!pattern.test(posterSource), "poster copy has no " + what));
  check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await page.close();
}

console.log("Notice");
{
  const source = fs.readFileSync(TARGET, "utf8");
  check(/Copyright \(c\) 2026 Christopher Raine/.test(source) && /Attribution Licence/.test(source) && /<meta name="author" content="Christopher Raine">/.test(source),
    "the page still carries its copyright and licence notice");
  // The open site shows the credit line. A build that deliberately carries
  // none (CREDIT_FOOTER=absent) is held to the opposite: no footer at all,
  // with the notice above still in its source.
  const footerAbsent = process.env.CREDIT_FOOTER === "absent";
  const footer = /<footer class="site-credit">[\s\S]*?Built on the NWEA MAP Growth Teacher Dashboard by Christopher Raine[\s\S]*?https:\/\/github\.com\/rainetech\/teachermapdata\.github\.io[\s\S]*?<\/footer>/.test(source);
  check(footerAbsent ? !/class="site-credit"/.test(source) : footer, footerAbsent ? "this build carries no credit footer" : "the open site shows the credit line in its footer");
}

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll import checks passed");
process.exit(failures ? 1 : 0);
