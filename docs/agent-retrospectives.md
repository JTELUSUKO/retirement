# Agent retrospectives

What slowed each working session down and what would help next time, newest first.

## 2026-12-21: Engine evals: fixed plans checked against saved results (uncommitted)

1. **What was difficult to find?** How the app runs a stress test: the long-term-care one does nothing inside
   `evaluatePlan` alone, because `applyScenario` is what turns the care costs on. My first eval ran it without that step
   and scored it the same as no stress at all (97%, identical to the base plan), which only showed up when I read the
   saved numbers. `evaluatePlan` also started from the current calendar year, so any saved result would have drifted in
   January; it now takes an optional `startYear`.
2. **What documentation was missing?** That stress tests go through `applyScenario` before `evaluatePlan`.
3. **Which files required excessive exploration?** None.
4. **What caused unnecessary work?** Vitest doesn't typecheck, so a missing `survivorShare` on a pension in
   `cases.ts` only failed in `npm run build`. I also wrote "25 plans" in three docs for 23.
5. **What improvement would save the most time next session?** Read the generated numbers before saving them as
   correct: a saved result only says the engine still does what it did. A rule that each stress test must lower the
   score now catches the mistake above. Evals live in `src/engine/evals/`; `UPDATE_EVALS=1 npm test -- src/engine/evals`
   saves new numbers (see `YEARLY_UPDATE.md`).

## 2026-12-20: Fix the five nits from the `/code-review medium` of the display menu (uncommitted)

1. **What was difficult to find?** Which links are button-styled: nothing marks them, so "Underline links" could not
   tell a call-to-action from a text link. They now carry `data-button` (the six calculator call-to-action links and
   the entries in the Free calculators menu, not the cards in the footer); `data-tab` was the only such marker before.
2. **What documentation was missing?** That More contrast redefines `--color-slate-*` for the whole page, so any
   utility that uses a grey as a fill (disabled `PRIMARY` buttons) changes too, not only text and borders.
3. **Which files required excessive exploration?** None; the review named file and line for each nit.
4. **What caused unnecessary work?** The first version of the `SuccessGauge` fix set state inside an effect and added
   an oxlint warning (`react(set-state-in-effect)`); it is now done during render. The disabled-button fix in light
   mode also had to be undone in dark mode, because unlayered CSS beats Tailwind's layered utilities.
5. **What improvement would save the most time next session?** Give button-styled links `data-button` when adding
   them, and read a display setting in React code through `useReducedMotion` (`src/utils/display.ts`), not
   `reducedMotion()`, so the component updates when the visitor changes it.

## 2026-12-07: Commit and push the display menu, then fix what review and the browser checks found (11f47e1..b70773c)

1. **What was difficult to find?** Where the accessibility control is: it's the "Display settings" button
   (`src/components/DisplayMenu.tsx`) beside the theme switch in the header and on each calculator page. Its label never
   says "accessibility", so searching for that word finds nothing. The sideways scroll at larger text on a 320px
   iPhone SE came from grids with one implicit column (`grid gap-6 lg:grid-cols-[...]`), whose column can't shrink below
   its widest child, and from flex rows of an input, a select and a button. A scripted browser pass over
   `getBoundingClientRect().right` found the element in two calls; the failure screenshot didn't show it.
2. **What documentation was missing?** Nothing said that a grid needs `grid-cols-1` and a flex-row field needs
   `min-w-0` for the page to fit at 130% text. `PROJECT_STRUCTURE.md` does list the menu files.
3. **What caused unnecessary work?** The first push skipped `npm run e2e`, and 11 tests failed when it ran (3 real
   overflows on iPhone SE, 8 from a Firefox-only error: `localStorage` can't be written from an init script before the
   page exists, so `e2e/display.spec.ts` now catches it). Run `npm run e2e` before pushing a visual change. The
   installed Firefox ignores Playwright's print emulation, so the print test skips there.
4. **What would help next time?** `npm run e2e -- e2e/display.spec.ts` runs one spec across every device in about a
   minute, after the build. A code review at "medium" found nine real issues in the first commit (position after a
   text-size change, panel height, printing, header links), so run one before pushing.

## 2026-12-06: Accessibility checks on every iPhone, a test report, and what they found (uncommitted)

1. **What was difficult to find?** Which accessibility failures were real. Running the 34 axe checks on 20 iPhones
   found one real problem (the 4% rule and claiming-age tables scroll sideways on a 320px iPhone SE but weren't
   reachable by keyboard; they now use `ScrollRegion`). Everything else was measuring, and two guesses were wrong
   before a failure screenshot settled each one: results checked while still drawn at 60% opacity (the test now
   waits for "Updating…"/"Calculating…" to go), header text measured against white (fixed by giving `html` the page
   background too), and a dark-mode dropdown measured as black text though it shows light (one retry; see
   `docs/technical-debt.md`). Open the `test-failed-1.png` before theorising.
2. **What documentation was missing?** Nothing said why the accessibility checks ran in Chrome only; the reason was
   only in the spec's comment. `PROJECT_STRUCTURE.md` still named 2026 federal figures after the 2027 update; those
   lines now point at `TAX_CONFIG`, so they won't go stale again.
3. **What would help next time?** Twenty iPhones take `npm run e2e` from about 4 to about 13 minutes and push the load
   average near 100, so don't run unit tests alongside it (the 1,000-run simulation test times out). One iPhone per
   screen width would cover the same ground. The JSON reporter (`PLAYWRIGHT_JSON_OUTPUT_FILE=… npm run e2e --
   --reporter=list,json`) gives each test's skip reason for a report without changing the config.

## 2026-12-05: Yearly tax update to 2027 (issue #1)

1. **What was difficult to find?** Nothing in the sources: every federal figure was out by December 5 (Rev. Proc.
   2026-35, Rev. Proc. 2026-24, IR-2026-136, the CMS 2027 fact sheet, SSA's earnings test page). The Rev. Proc. sits
   past page 12 of a 32-page PDF for the standard deduction, so read the whole PDF. ssa.gov, bls.gov and theknot.com
   answer 403 to curl and the plain fetch tool, so the link check can't confirm them from the shell; open those in a
   browser.
2. **What documentation was missing?** `YEARLY_UPDATE.md` didn't say that 23 unit tests hold hand-worked examples in
   the year's figures and fail every year. Each one was reworked by hand from the 2027 tables, which is the point of
   them. The RMD tests failed only because their ages followed the tax year; they now read `TAX_CONFIG.year`.
3. **What would help next time?** Many engine tests still start projections in a typed-in 2026 and pass only because
   the fixture has 0% inflation (the engine deflates brackets by `(1+inflation)^(startYear − TAX_CONFIG.year)`). The
   three whose numbers come from the tax tables now start in `TAX_CONFIG.year`, and a follow-up moved the other
   engine tests too, so none hard-code a tax year now. The example plan's 401(k) contribution now reads
   `TAX_CONFIG.contributionLimits.k401` instead of a typed-in limit. State rules and The Knot's wedding cost stay on
   2026 until January–February; issue #1 has a comment listing both. One full e2e run lost the heatmap test in Dark
   mode to a 30-second timeout under load; it passed in all seven projects on a rerun of that test alone.

## 2026-11-27: The rest of the 9ae3009 review: ssa.gov note, heatmap pay note, survivor timing

1. **What was difficult to find?** Whether the engine's survivor rules match SSA's. They mostly do: survivor benefits
   are held back by the earnings limit before 67 (SSA uses the retirement age for that test), and a spousal benefit
   becomes the larger of the survivor's own and the survivor benefit. One modeling choice differs: SSA lets a survivor
   benefit start at 60 whatever the survivor's claiming age, but the engine starts it no earlier than that claiming age.
2. **What documentation was missing?** Nothing listed the SSA rule that a worker's pay above the limit also reduces
   the spouse's top-up. It's now in `docs/technical-debt.md`.
3. **What would help next time?** For a helper that has to match the engine, compare it with a year-by-year scan of
   `socialSecurityByPerson` over many plans, as `survivor.test.ts` now does. Hand-picked cases missed the death rules.

## 2026-11-26: One benefit-start helper for the heatmap and guardrails, after a review of 9ae3009 (uncommitted)

1. **What was difficult to find?** How the guardrail timing bug shows up. Guardrails never raise spending above the
   plan, so starting them before a spousal top-up arrives doesn't cause a raise. It sets the starting withdrawal rate
   too high, so a later drop doesn't cause the cut it should. The first two versions of the test passed on the old code
   too. Run a new test against `git show HEAD:<file>` before trusting it.
2. **What documentation was missing?** That `benefitStartAges` in `survivor.ts` is now the one place for "when does
   each person's benefit start". It doesn't cover survivor benefits after a death, so the heatmap notes still ignore
   the survivor setting.
3. **What would help next time?** `npm run e2e -- e2e/a11y.spec.ts` reruns one spec through the proper build. Firefox
   sometimes crashes at launch (`browserType.launch: Target page, context or browser has been closed`); rerun
   the spec before looking at the code.
4. **Checking it on the live site (Nov 27):** the heatmap is hidden when you have no benefit of your own
   (`HeatmapPanel.tsx`), so the "you" half of this fix shows up only as the plan form's pay field (`PlanForm.tsx`).
   To load a test plan, put `{"state":{"plan":…},"version":PLAN_VERSION}` in localStorage under `retirement-plan` and
   open the site in a visible Chrome window. The Playwright MCP server, once registered, loads only in a new session.

## 2026-11-19: Privacy policy page and a Terms of Use / Privacy Policy link row in every footer

1. **What was difficult to find?** Whether the live site sets a Cloudflare bot cookie (`__cf_bm`): checking with curl was
   denied, so the policy says Cloudflare "may" set a strictly necessary security cookie, and the footers and terms say
   "no cookies of our own". Confirm in a real browser's dev tools. A code review caught the policy saying Ask sends "a
   summary" of the plan (it sends all of it, `planSnapshot`) and that Reset deletes the plan (Undo can restore it).
2. **What documentation was missing?** That the six calculator pages have their own hand-written footers in each
   `*/index.html`, so footer changes go in seven places. `src/seo/pages.test.ts` also rejects any year in `src/`, so a
   new page with a "last updated" date needs an exception there.
3. **What would help next time?** Headless Chrome (`--screenshot`) can't go narrower than about 500px, so phone-width
   screenshots look clipped; trust `expectFitsScreen` in the e2e suite instead.

## 2026-11-18: Security review, then `npm audit fix` and workflow actions pinned to commit hashes (uncommitted)

1. **What was difficult to find?** Whether the 6 high `npm audit` findings could be fixed: all come from picomatch's
   ReDoS advisory (GHSA-fc5q-39xc-vjpf), which covers every release up to 4.0.7, the newest. `npm audit fix --force`
   would downgrade Vite 8→6 and Vitest 5→3, so it was not run. They are build-time only; `npm audit --omit=dev` is clean.
2. **What documentation was missing?** Nothing said how to update a pinned action. `deploy.yml` now has a note:
   look up the new release's commit hash and change the hash and the version comment together.
3. **What would help next time?** `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha` resolves a tag to its commit.
   Re-run `npm audit` once picomatch ships a fix; a plain `npm audit fix` should then clear the rest.

## 2026-11-17: Checked whether the 2027 figures are out, then fixed the spousal top-up checks from a review (9ae3009)

1. **What was difficult to find?** The CMS 2027 Medicare fact sheet: two searches found only projections and Medicare
   Advantage pages, so the 2027 update waits on it. The IRS Rev. Proc. 2026-35, the 2027 plan limits and the SSA
   earnings test were all out.
2. **What documentation was missing?** Nothing in the UI code says where the engine decides who gets a benefit. A
   spouse with none of their own still gets a spousal top-up once both have claimed (`withSpousal` in
   `src/engine/survivor.ts`), and pay counts only when every working spouse's is entered (`payKnown` in
   `projection.ts`). `src/utils/heatmap.ts` and `HeatmapNotes.tsx` had each re-derived these rules and got them wrong.
3. **Which files required excessive exploration?** `src/engine/projection.ts`, to find the earnings-limit loop and
   the name of the yearly Social Security figure. It's `income` on a year, not `socialSecurity`, which cost a failed
   test run.
4. **What caused unnecessary work?** The review overstated one finding: because the top-up can't start before you
   claim, `claimsWhileWorking` only changes when your own benefit is 0. The real effect was in `earningsLimitApplies`
   and the pay note. Reading `withSpousal` first settled it. Separately, `/model` has no Fable 5.2 (only Fable 5.1),
   though the Nov 10 entry planned a Fable 5.2 migration.
5. **What improvement would save the most time next session?** Export one engine helper for "when does each person's
   first benefit start" and use it in the UI, so the two can't drift again. Also find out why `npm run e2e` skips 204
   specs.

## 2026-11-13: Installed the Replica skill pack, then moved it out of this repo (no commits)

1. **What was difficult to find?** Nothing: the repo's README lists the install steps and the files.
2. **What documentation was missing?** Nothing said whether `claude-replical-skills/` belonged in this repo. It sat
   inside it, untracked and not ignored, so `git add -A` would have committed someone else's 11 skills with the app.
   It now lives beside the repo at `~/my-project/claude-replical-skills`.
3. **Which files required excessive exploration?** None.
4. **What caused unnecessary work?** `cp -R "$dir/" dest/` on macOS copies the folder's contents, not the folder, so
   the first copy flattened all 11 skills into one directory and had to be redone without the trailing slash.
5. **What improvement would save the most time next session?** Start sessions for work unrelated to the app in a
   folder outside this repo.

## 2026-11-10: "Enter a number" for letters, then a review of the Nov 9 work before pushing it (a664cba..)

1. **What was difficult to find?** Nothing: the "Minimum 0" text led straight to `src/components/NumberField.tsx`,
   and the review named a file and line for each finding.
2. **What documentation was missing?** Nothing said why working years record no income for Medicare surcharges. A
   review finding "fixed" that, and the example plan then showed a surcharge at 65 that stopping work normally
   avoids (form SSA-44). The reason is now in the code and the debt list.
3. **Which files required excessive exploration?** `src/engine/projection.ts` again: the credit for withheld months
   sat there as a multiplier on a total, which is why it broke for widows and spousal top-ups. It now goes into
   `socialSecurityByPerson` as the claiming age each amount is figured at.
4. **What caused unnecessary work?** Two sessions of uncommitted work meant the review covered 34 files at once.
5. **What improvement would save the most time next session?** Commit each session's work, and run the review before
   the next one starts. Still open: whether number fields should block letters as they are typed, and the three new
   entries in the debt list.

## 2026-11-10: Working-style sections in CLAUDE.md, a Fable 5.2 migration list and a skill check (no commits)

1. **What was difficult to find?** Nothing in the repo: every model call is in `src/ai/`, as `PROJECT_STRUCTURE.md`
   says. The slow part was the facts about Fable 5.2. The bundled `claude-api` reference stopped at Fable 5.1, so they
   came from Anthropic's live guide (platform.claude.com/docs/en/models/fable-5-2/migration-guide), which has a
   section for moving from Opus 5.5.
2. **What documentation was missing?** Nothing says the three working-style sections at the end of CLAUDE.md are also
   in `~/.claude/CLAUDE.md` on this Mac. That is on purpose: the project copy is the one a cloud session or another
   computer reads.
3. **Which files required excessive exploration?** None.
4. **What caused unnecessary work?** Four prompts arrived as bare pastes, so what to do with each had to be inferred:
   standing instructions went into CLAUDE.md, and the two one-off tasks (migration, skill check) were run read-only.
5. **What improvement would save the most time next session?** Don't reopen the model question: the user decided on
   2026-11-10 to keep Ask Claude on `claude-opus-5-5` and not move it to Fable 5.2. If it comes back, the change is
   one line in `src/ai/prompt.ts` plus one in `PROJECT_STRUCTURE.md`, and the points to settle first are the price
   (twice Opus 5.5's), the refusal fallback and what to show an account without 30-day retention.

## 2026-11-09: Hook review fixes, then the ten items on the debt list (4e59e39..)

1. **What was difficult to find?** Why the heatmap test sometimes failed on Undo. It took about 70 runs of that test to see
   it once: Undo was still on screen and the grid still calculating, so the click had landed elsewhere. Text above the
   button changes length when numbers arrive, and Safari doesn't hold the page still for that. A first theory (a race
   in the `<details>` toggle) was written into the code and the docs before it was tested, then removed.
2. **What documentation was missing?** Nothing said the hooks need `jq`, what the stop check counts as a change, or that
   `fill()` in the installed Firefox changes a field without the page hearing about it. CLAUDE.md now says all three.
3. **Which files required excessive exploration?** `src/engine/projection.ts` (now about 650 lines): Roth earnings and
   Social Security while working each touched the withdrawal helper, both tax loops and the yearly growth step.
4. **What caused unnecessary work?** The first Bash guard matched its phrases anywhere in a command and the first stop
   check ignored commits, so both were rewritten. A check that Undo "doesn't move" was written against the whole page,
   failed for reasons outside the heatmap, and was rewritten twice. Each repeat of the heatmap test under load took four
   to six minutes.
5. **What improvement would save the most time next session?** Steady heights for the results above the heatmap (see
   the debt list), which would remove the last known cause of lost clicks. Before explaining a flaky test in code or
   docs, reproduce it once with a screenshot. Splitting `simulatePath` by step would make the next engine change smaller.

## 2026-11-07: Theme switch, Firefox checks, heart, header promise (97885e0..76b2ec0)

Written on 2026-11-08 from the commit messages, not by the session that did the work.

1. **What was difficult to find?** Why Playwright's own Firefox exits with "Could not find profile folder" on this Mac.
   The cause is still unknown; the installed app (`channel: 'moz-firefox'`) was used instead. What deploying server
   code needs: the heart's Worker first failed with "You need a workers.dev subdomain", then needed a change on the
   Cloudflare account.
2. **What documentation was missing?** Nothing said the site is static files only, or what adding server code would
   take (Worker route, Durable Object, account settings, privacy and terms wording).
3. **Which files required excessive exploration?** Not recorded in the commits.
4. **What caused unnecessary work?** The heart: three commits (47fd75c, b2ba035, d393b1e) were added, fixed and
   reverted within 35 minutes, and the privacy text and terms changed twice and then went back. The theme spec was
   committed before it had run in Firefox, which made `npm run e2e` fail until 980e298. The header promise took two
   commits to settle on one sentence.
5. **What improvement would save the most time next session?** Before building anything that needs a server, check
   what the hosting account needs and ask first; the site is static by design. Run new browser specs in every project
   they target before committing. Hooks now run lint and unit tests before a turn ends and block running Playwright by
   hand (`.claude/settings.json`).

## 2026-11-07: Heatmap and big expenses (d2a7f4d..78f43de)

1. **What was difficult to find?** How a push reaches willitlast.app: the docs say to run Wrangler by hand, but
   `deploy.yml` already deploys on push. The real lint command also took a wrong turn through ESLint, which the project
   doesn't use.
2. **What documentation was missing?** There's no CLAUDE.md to hold the working facts: oxlint, the `BASE_PATH=/` build
   for browser checks, deploys on push, live checks in Chrome only. Firefox and Edge are build targets, but nothing says
   they have no automated checks. Twelve source files are missing from the file map, including `WhatIfPanel.tsx`,
   `WatchOuts.tsx` and `SuccessGauge.tsx`.
3. **Which files required excessive exploration?** `HeatmapPanel.tsx` (465 lines) was changed in all five heatmap
   commits and mixes the table, takeaway, selection, Undo and notes. The formula audit needed about ten engine and
   config files, with no list of which figures have an outside source.
4. **What caused unnecessary work?** Running Playwright by hand against stale or wrongly built output (twice), which
   `npm run e2e` avoids. Shell mistakes hid or skipped results: a directory passed to `wc`, `PIPESTATUS` under zsh,
   unquoted globs. A short commit hash in `gh run list --commit` returned no run, so live checks started before the
   deploy was confirmed. Coverage had to be installed temporarily because the repo has no coverage setup.
5. **What improvement would save the most time next session?** A short CLAUDE.md with the commands, deploy path and
   shell cautions above.
