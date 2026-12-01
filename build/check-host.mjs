// Checks for the combined export reader and the host hook (TeacherMapHost).
// Run with Playwright's Chromium:
//
//   node build/check-host.mjs
//   TARGET=path/to/another/build.html node build/check-host.mjs
//
// Needs `playwright` resolvable, or PLAYWRIGHT_MODULE set to its index.mjs.
// The rows are made up here, with invented students, in the shape of NWEA's
// combined export: one row per student per test sitting, the growth columns of a
// window written on the row of the test that ends it.
//
// What it holds the page to:
//   - a student's latest term is the current test, and its growth window is the
//     one that ends there and whose start term the student also sat, Fall first;
//   - a window with no growth figures is passed over for the next one;
//   - a student with no window keeps NWEA's projection to the end of the year,
//     read as a projection export is, and one with neither is a plain result;
//   - the goal columns become instructional areas, a screener is left out, and
//     Reading and Language Usage stay two subjects;
//   - the page opened with #host offers no file box, sample or getting-started
//     panel, shows what the host hands in, and makes no request of any kind;
//   - rows the host hands in are read in the browser only (no file, no network).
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

const FALL25 = "Fall 2025-2026", WINTER25 = "Winter 2025-2026", SPRING25 = "Spring 2025-2026";
const FALL26 = "Fall 2026-2027", WINTER26 = "Winter 2026-2027", SPRING26 = "Spring 2026-2027";

function sitting(id, last, first, term, subject, course, rit, pct, extra = {}) {
  return {
    TermName: term, DistrictName: "Test District", SchoolName: "Test School", StudentID: id,
    StudentLastName: last, StudentFirstName: first, Grade: "5", Subject: subject, Course: course,
    TestName: "Growth: " + course, TestType: "Growth", GrowthMeasureYN: "True", NormsReferenceData: "2025",
    TestRITScore: String(rit), TestPercentile: String(pct), TestStandardError: "3.2", TestDurationMinutes: "45",
    TestStartDate: extra.date || "2026-09-21",
    ...extra.cols
  };
}
const MATH = ["Mathematics", "Math K-12"];

const rows = [];
// 90001: Fall 2026 and Winter 2026: Fall to Winter growth, with goal columns.
rows.push(sitting("90001", "ALPHA", "AMAL", FALL26, ...MATH, 190, 50, { date: "2026-09-21", cols: { FallToWinterProjectedGrowth: "5", FallToSpringProjectedGrowth: "9" } }));
rows.push(sitting("90001", "ALPHA", "AMAL", WINTER26, ...MATH, 198, 58, { date: "2027-01-20", cols: {
  FallToWinterProjectedGrowth: "5", FallToWinterObservedGrowth: "8", FallToWinterObservedGrowthSE: "2.1", FallToWinterMetProjectedGrowth: "Yes",
  FallToWinterConditionalGrowthIndex: "0.8", FallToWinterConditionalGrowthPercentile: "79",
  Goal1Name: "Operations and Algebraic Thinking", Goal1RitScore: "200", Goal1StdErr: "4", Goal1Adjective: "HiAvg", Goal1Range: "196-204",
  Goal2Name: "Geometry", Goal2RitScore: "193", Goal2StdErr: "4", Goal2Adjective: "LoAvg", Goal2Range: "189-197" } }));
// 90002: Fall 2026 only: the projection to spring is kept.
rows.push(sitting("90002", "BRAVO", "BASMA", FALL26, ...MATH, 172, 22, { cols: { FallToSpringProjectedGrowth: "10", FallToWinterProjectedGrowth: "6" } }));
// 90003: Winter 2026 with a Fall start but no growth figures, and last winter: Winter to Winter is used.
rows.push(sitting("90003", "CHARLIE", "CYRUS", WINTER25, ...MATH, 180, 40, { date: "2026-01-19" }));
rows.push(sitting("90003", "CHARLIE", "CYRUS", FALL26, ...MATH, 188, 45, { date: "2026-09-22" }));
rows.push(sitting("90003", "CHARLIE", "CYRUS", WINTER26, ...MATH, 196, 52, { date: "2027-01-21", cols: {
  WinterToWinterProjectedGrowth: "12", WinterToWinterObservedGrowth: "16", WinterToWinterMetProjectedGrowth: "Yes", WinterToWinterConditionalGrowthPercentile: "70" } }));
// 90004: Spring 2027 alone: no projection exists past spring, a plain result.
rows.push(sitting("90004", "DELTA", "DANA", SPRING26, ...MATH, 215, 77, { date: "2027-05-18" }));
// 90005: Fall 2026 with last fall: Fall to Fall, and a screener that must be left out.
rows.push(sitting("90005", "ECHO", "EMAN", FALL25, ...MATH, 170, 30, { date: "2025-09-20" }));
rows.push(sitting("90005", "ECHO", "EMAN", FALL26, ...MATH, 186, 48, { cols: {
  FallToFallProjectedGrowth: "13", FallToFallObservedGrowth: "16", FallToFallMetProjectedGrowth: "Yes", FallToFallConditionalGrowthPercentile: "66" } }));
rows.push({ ...sitting("90005", "ECHO", "EMAN", FALL26, "Mathematics", "Math K-12", 250, 99), TestName: "Screening: Math K-12", GrowthMeasureYN: "False", TestStartDate: "2026-09-23" });
// 90007: both Fall to Winter and Winter to Winter have figures: Fall is preferred.
rows.push(sitting("90007", "GOLF", "GHADA", WINTER25, ...MATH, 175, 35, { date: "2026-01-19" }));
rows.push(sitting("90007", "GOLF", "GHADA", FALL26, ...MATH, 184, 44, { date: "2026-09-22" }));
rows.push(sitting("90007", "GOLF", "GHADA", WINTER26, ...MATH, 193, 51, { date: "2027-01-21", cols: {
  FallToWinterProjectedGrowth: "5", FallToWinterObservedGrowth: "9", FallToWinterMetProjectedGrowth: "Yes", FallToWinterConditionalGrowthPercentile: "75",
  WinterToWinterProjectedGrowth: "13", WinterToWinterObservedGrowth: "18", WinterToWinterMetProjectedGrowth: "Yes", WinterToWinterConditionalGrowthPercentile: "72" } }));
// 90006: Reading and Language Usage are two subjects.
rows.push(sitting("90006", "FOXTROT", "FARAH", FALL26, "Language Arts", "Reading", 181, 36, { cols: { FallToSpringProjectedGrowth: "8" } }));
rows.push(sitting("90006", "FOXTROT", "FARAH", FALL26, "Language Arts", "Language Usage", 192, 51, { cols: { FallToSpringProjectedGrowth: "7" } }));

const browser = await chromium.launch();
async function open(url, arrange) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => { if (!/^(file|data|blob|about):/.test(request.url())) requests.push(request.url()); });
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem("asg-dashboard-preferences", JSON.stringify({ reducedMotion: true, supportPromptOff: true, supportPromptLastShown: Date.now(), view: "full" }));
    } catch (error) { /* storage may be unavailable */ }
  });
  await page.goto(url);
  return { page, errors, requests };
}

console.log("Reading a combined export");
const target = pathToFileURL(TARGET).href;
{
  const { page, errors, requests } = await open(target + "#host");
  const before = await page.evaluate(() => ({
    hostClass: document.documentElement.classList.contains("host-managed"),
    dropZone: getComputedStyle(document.getElementById("dropZone")).display,
    onboarding: getComputedStyle(document.getElementById("onboarding")).display,
    sample: getComputedStyle(document.querySelector(".upload-controls")).display,
    hook: typeof window.TeacherMapHost
  }));
  check(before.hostClass && before.dropZone === "none" && before.onboarding === "none" && before.sample === "none", "opened with #host, the page offers no file box, sample or getting-started panel (" + JSON.stringify(before) + ")");
  check(before.hook === "object", "the host hook is there once the page has loaded");

  const result = await page.evaluate((input) => window.TeacherMapHost.load({ rows: input, sourceName: "Combined export", className: "Class A", teacher: "Test Teacher" }), rows);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const byKey = (id, subject) => state.allRows.find((row) => row.studentID === id && row.subject === subject);
    const pick = (row) => row && ({
      pair: row.hasGrowthPair, projection: Boolean(row.forwardProjection), rit: row.currentRIT, startRIT: row.startRIT, endRIT: row.endRIT,
      projected: row.projectedGrowth, projectedRIT: row.projectedRIT, observed: row.observedGrowth, met: row.metGrowth, cgp: row.conditionalGrowthPercentile,
      window: row.currentWindowLabel, prior: row.priorWindowLabel, areas: row.instructionalAreas.map((a) => a.name + ":" + a.rit), className: row.className, teacher: row.teacher,
      name: row.studentName, season: row.currentSeason
    });
    return {
      total: state.allRows.length,
      mode: state.dataWindow.mode,
      s1: pick(byKey("90001", "Mathematics")), s2: pick(byKey("90002", "Mathematics")), s3: pick(byKey("90003", "Mathematics")),
      s4: pick(byKey("90004", "Mathematics")), s5: pick(byKey("90005", "Mathematics")), s7: pick(byKey("90007", "Mathematics")),
      s6r: pick(byKey("90006", "Reading")), s6l: pick(byKey("90006", "Language")),
      hasData: document.body.classList.contains("has-data"),
      change: getComputedStyle(document.getElementById("changeFileBtn")).display,
      fileName: document.getElementById("fileName").textContent,
      students: document.getElementById("studentCount").textContent
    };
  });
  check(result.ok === true && result.records === 8, "load() reports the records it read (" + JSON.stringify(result) + ")");
  check(info.total === 8, "one record per student and subject: seven students, eight records (" + info.total + ")");
  check(info.s1 && info.s1.pair && info.s1.startRIT === 190 && info.s1.endRIT === 198 && info.s1.observed === 8 && info.s1.projected === 5 && info.s1.met === true && info.s1.cgp === 79,
    "Fall to Winter growth is filled from the winter row and the fall row (" + JSON.stringify(info.s1) + ")");
  check(info.s1 && info.s1.prior === "Fall 2026" && info.s1.window === "Winter 2026-2027", "the two windows are named as the page names them (" + (info.s1 && info.s1.prior) + " to " + (info.s1 && info.s1.window) + ")");
  check(info.s1 && info.s1.projectedRIT === 195, "the projected RIT is the start RIT plus the projected growth (" + (info.s1 && info.s1.projectedRIT) + ")");
  check(info.s1 && info.s1.areas.join("|") === "Operations and Algebraic Thinking:200|Geometry:193", "goal columns become instructional areas (" + (info.s1 && info.s1.areas.join("|")) + ")");
  check(info.s2 && !info.s2.pair && info.s2.projection && info.s2.rit === 172 && info.s2.projected === 10 && info.s2.projectedRIT === 182,
    "a student with one term keeps the projection to spring (" + JSON.stringify(info.s2) + ")");
  check(info.s2 && info.s2.window === "Fall 2026", "the projection's current window is the fall (" + (info.s2 && info.s2.window) + ")");
  check(info.s3 && info.s3.pair && info.s3.startRIT === 180 && info.s3.endRIT === 196 && info.s3.observed === 16 && info.s3.cgp === 70,
    "a window with no growth figures is passed over: Winter to Winter is used (" + JSON.stringify(info.s3) + ")");
  check(info.s7 && info.s7.pair && info.s7.startRIT === 184 && info.s7.observed === 9 && info.s7.prior === "Fall 2026", "with two windows to choose from, the one that starts in the fall is used (" + JSON.stringify(info.s7) + ")");
  check(info.s4 && !info.s4.pair && !info.s4.projection && info.s4.rit === 215 && info.s4.season === "spring", "a spring result with nothing ahead is a plain result (" + JSON.stringify(info.s4) + ")");
  check(info.s5 && info.s5.pair && info.s5.startRIT === 170 && info.s5.endRIT === 186 && info.s5.rit === 186, "Fall to Fall growth, and the screener (RIT 250) is left out (" + JSON.stringify(info.s5) + ")");
  check(info.s6r && info.s6l && info.s6r.rit === 181 && info.s6l.rit === 192 && info.s6r.projected === 8 && info.s6l.projected === 7, "Reading and Language Usage are two subjects (" + JSON.stringify([info.s6r, info.s6l]) + ")");
  check(info.s1 && info.s1.className === "Class A" && info.s1.teacher === "Test Teacher", "rows with no class or teacher of their own take the ones the host names");
  check(info.s1 && info.s1.name === "Amal Alpha", "names are in proper case (" + (info.s1 && info.s1.name) + ")");
  check(info.hasData && info.change === "none" && info.fileName === "Combined export" && info.students === "7", "the page shows the data with no Change file button (" + JSON.stringify({ hasData: info.hasData, change: info.change, file: info.fileName, students: info.students }) + ")");
  check(requests.length === 0, "no request of any kind was made" + (requests.length ? ": " + requests.join(", ") : ""));
  check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await page.close();
}

console.log("Rows that carry their own class and teacher");
{
  const own = rows.slice(0, 2).map((row) => ({ ...row, ClassName: "Room 5B", TeacherName: "Rivera, Sam" }));
  const { page } = await open(target + "#host");
  await page.evaluate((input) => window.TeacherMapHost.load({ rows: input, className: "ignored", teacher: "ignored" }), own);
  await page.waitForTimeout(800);
  const got = await page.evaluate(() => state.allRows.map((row) => row.className + "|" + row.teacher));
  check(got.length === 1 && got[0] === "Room 5B|Rivera, Sam", "a ClassName and a TeacherName on the row beat the host's defaults (" + got.join(",") + ")");
  await page.close();
}

console.log("Nothing to show");
{
  const { page, errors } = await open(target + "#host");
  const none = await page.evaluate(() => window.TeacherMapHost.load({ rows: [] }));
  const screeners = await page.evaluate((input) => window.TeacherMapHost.load({ rows: input }), [{ ...rows[0], TestName: "Screening: Math K-12" }]);
  check(none.ok === false && screeners.ok === false, "no rows, or only a screener, is reported as nothing to show instead of an error");
  await page.evaluate(() => window.TeacherMapHost.empty("No MAP results for your classes yet."));
  const text = await page.evaluate(() => document.getElementById("statusLine").textContent);
  check(/No MAP results for your classes yet/.test(text), "the host can say there is nothing to show (" + text + ")");
  check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await page.close();
}

console.log("The ordinary page is unchanged");
{
  const { page } = await open(target);
  const shown = await page.evaluate(() => ({
    hostClass: document.documentElement.classList.contains("host-managed"),
    dropZone: getComputedStyle(document.getElementById("dropZone")).display,
    onboarding: getComputedStyle(document.getElementById("onboarding")).display
  }));
  check(!shown.hostClass && shown.dropZone !== "none" && shown.onboarding !== "none", "without #host the page still offers the file box and the getting-started panel (" + JSON.stringify(shown) + ")");
  await page.close();
}

await browser.close();
console.log(failures ? "\n" + failures + " check(s) failed" : "\nAll checks passed");
process.exit(failures ? 1 : 0);
