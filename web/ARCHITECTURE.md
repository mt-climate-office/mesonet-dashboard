# Mesonet dashboard architecture

The Montana Mesonet Dashboard, rebuilt on the MCO house style
([mco-web-style](https://github.com/mt-climate-office/mco-web-style) @3.0.0)
with Alpine.js, Apache ECharts and TypeScript. Served at
`/mesonet-dashboard/` on GitHub Pages, and by the Mesonet host at `/dash/`, the
install address (`DASHBOARD_URL` in `src/core/config.ts`).

Cutover: change `MESONET_ORIGIN` in `src/core/config.ts` and the CSP `connect-src` in `index.html`.

Read this file first. It is short on purpose: if something here is unclear,
fix this file in the same PR. Layout, components, motion and type are in
DESIGN.md; what the kit lacks (and the proposals) is in KIT-NOTES.md.

## Commands

```sh
npm ci
npm run dev        # http://localhost:5174/mesonet-dashboard/ (API proxied at /_api)
npm test           # vitest, Node only
npm run typecheck && npm run lint
npm run build && npm run size   # size = bundle budget gate
npm run verify     # build + Playwright: kit-consumer checks, axe matrix, keyboard walks,
                   # phone layout + touch + motion (layout.mjs), refetch on return (freshness.mjs)
                   # (scripts/verify/, API data from its fixtures/; to re-record:
                   #  rm -r scripts/verify/fixtures && VERIFY_RECORD=1 npm run verify)
```

CI (`.github/workflows/web-check.yml`) runs all of these on every PR
touching `web/`. `deploy-web.yml` builds it for Pages on every push to `main`;
`public/404.html` turns `<root>/<station>` deep links into `?s=<station>`.

## Layers

```
src/
  core/     pure TypeScript: API clients, parsing, Ag compute, chart models,
            chart builders, palette, URL schema. No DOM, no Alpine.
  stores/   the four shared pieces of app state (Alpine.store)
  ui/       thin Alpine components (Alpine.data) + their CSS;
            ui/layout/ holds the framework-free primitives (drawer, sheet,
            menu, popover, swipe, section nav, transitions, card + chips,
            skeleton, type scale)
  types/    globals from the CDN (window.MCO, maplibregl) and $store typing
  main.ts   URL fix-ups → register stores → register components → Alpine.start()
partials/   HTML, one file per section/card, inlined into index.html at build
index.html  <head> (kit CSS/JS + SRI, CSP, anti-flash, fonts) + @include shell
vite/       the @include plugin and index.html guard tests
```

**Imports go one way: `core` → `stores` → `ui`.** `core` imports nothing from
`stores`/`ui`/`alpinejs`; `stores` never imports `ui`. ESLint enforces both
(`eslint.config.js`), and bans runtime imports of `maplibre-gl` (MapLibre 6
comes from the kit-pinned CDN: `MCO.map.loadMapLibre()` imports it on first use,
through index.html's SRI import map, and publishes the `maplibregl` global; only
`ui/map/presets.ts` waits for it, so nothing else touches `maplibregl`; `import
type` is fine).

## Design principles (govern every PR)

1. **Three layers, imports one way:** `core/` → `stores/` → `ui/`.
2. **Business logic lives only in `core/` and is unit-tested.** A component
   reads stores, calls core functions and holds view state. Target < ~150 lines.
3. **One file, one job,** named for what it does. No barrels except one
   `index.ts` per core module.
4. **Explicit over clever:** no auto-registration or globs; `main.ts` lists
   every store and component; no decorators or metaprogramming; no state library.
5. **One way to do each thing:** one fetch cache (`$store.data.cached`), one
   chart host (`ui/charts/chart.ts`), one map host (`ui/map/map.ts`), one URL
   owner (`$store.url`), one place for colors (`core/palette`).
6. **Kit first.** Use kit classes and `window.MCO` before writing CSS or JS.
   App CSS is small and per feature; every override carries
   `/* kit-override: why */`.
7. **Comments.** Every file starts with a 1–3 line header: what it is and how
   it is used. Exported functions get a one-line contract (units, time zone,
   nulls). Explain *why* where it is not obvious. Never narrate code.
   (Test files are named after their subject and need no header.)
8. **Few dependencies:** Alpine, ECharts, papaparse, dayjs. Anything else needs
   orchestrator approval. Dev-only type packages (`@types/*`, `maplibre-gl`
   for types) don't ship.

## Data flow

```
URL ──► $store.url.state ──► component getters ──► core fetchers via
                                                   $store.data.cached(key, fn)
                                                          │
          ECharts option ◄── core/charts builder ◄── core/models / ag compute
                │
        ui/charts/chart.ts (theme, resize, sr-only table) ──► DOM
```

- **`$store.url`** (`stores/url.ts`): `state` holds every key in
  `core/url-schema.ts`, parsed, defaults filled in. Change it only with
  `set(patch)`; writes batch into one `replaceState` per tick, keep the hash,
  omit defaults and keep unknown keys. `section` comes from the hash
  (core/router.ts: now · charts · about; old `#latest`, `#ag`, `#download`,
  `#downloader` are rewritten at boot by `legacyRedirect`, see "Routing").
  `go(section, patch?, drillDown?)` changes section with `pushState` (Back
  works); `drillDown` pushes inside a section too (a Charts variable or Ag
  tool, a sub-view). The section nav applies `sectionNavPatch` (Charts inside
  Charts → the list; leaving Charts drops `v` and `cmp`). `hrefFor(section, patch?)` gives the
  real href for a link. In-page anchors (the skip link's `#main`) keep the section.
  Back/forward re-read both. Navigate from UI through `ui/shell/navigate.ts`
  (view transition + scroll + focus + announcement): an in-app `<a href>` calls
  `follow(event, section, opts)` on click (a plain click navigates, a modified
  or middle click follows the href); when the clicked link unmounts, pass
  `target:` (an id with `tabindex="-1"`, usually the new view's heading) so
  focus never falls to `<body>`. A row that opens a sheet calls
  `openSheet(id, opener)` (`ui/shell/sheet.ts`) where it is: Now's "All
  readings" opens the readings sheet over Now.
- **`$store.data`** (`stores/data.ts` → `core/cache.ts`):
  `cached(key, fetcher, {ttl, retry, live, slot})` returns one reactive
  `{status: 'loading'|'success'|'error', data, error, refresh()}` per key.
  In-flight requests are shared; stale entries refetch in the background on
  the next read; every request times out after 30 s (`core/api/http.ts` `timedFetch`, an
  `AbortController`); network/timeout/5xx/429 retry twice, other 4xx never; a response from an older
  fetch never overwrites a newer one; a failed fetch keeps the last data
  (status stays 'success', `error` set) and is retried only after its TTL or
  on `refresh()`. **The key must encode every input of the fetcher** (e.g.
  `obs:acebozem:hourly:2026-09-17:2026-10-01:air_temp`). `live` and `slot`:
  "Data freshness" below.
- **`$store.theme`** (`stores/theme.ts`): `current`, `label`, `cycle()`
  (`MCO.toggleTheme({ cycle: true })`: dark → light → high contrast), `set(t)`. Each change calls `MCO.setTheme`
  and the kit fires `mco:themechange` on `document` (`detail.theme`).
- **`$store.station`** (`stores/station.ts`): `catalog` (a Resource), `list`,
  `id` (the `?s=` value once confirmed against the catalog; null while
  loading), `current` (its row), `byId(id)`, `select(id)` (sets `s`), `recent` (last 5), `landing` (no station to
  show: core/stations/landing `showsLanding`). It rewrites NWSLI / mis-cased `?s=` to
  the catalog id and remembers every confirmed station (core/stations/recent.ts).
  With no `?s=`, main.ts puts the remembered station in the URL before the
  stores start; with none (or a `?s=` the catalog does not know), the no-station landing
  (`partials/landing.html`, `ui/picker/stationLanding.ts`) stands in for the sections: the picker's search
  (`partials/picker/search.html` + `ui/picker/stationSearch.ts`, shared) over the `landingMap`.
  The four NDAWN stations (kit `MCO.partnerStations`, core/stations/partners.ts) are in `mapList`, which
  the maps and the search read, never in `list`: picking one shows the landing with NDAWN's links.
- **`$store.view`** (`stores/view.ts`): `wide` (the content column beside the station drawer and the
  window have room for the big-screen dashboard: core/dashboard `showsDashboard`, re-measured on every
  resize and drawer change) and `page`, what the section host renders (core/dashboard `pageFor`). The
  section panels and their partials mount on `$store.view.page`, never on `$store.url.section` directly.

### Routing

**Big screens:** with room (`$store.view.wide`), Now, About and the Charts list render as one dashboard
(`partials/dashboard/index.html`, `ui/dashboard/dashboardView.ts`; DESIGN.md "Dashboard"); chart pages keep
their own page and their back link reads "Dashboard". URLs are unchanged, so every link works at every size.

Three sections, `SECTIONS` in `core/router.ts`: **now** (default), **charts**, **about**. Inside Charts,
`v` is one namespace (`core/variables` `chartsMode`): an Ag tool id (`core/params/ag` `AG_TOOL_IDS`,
`isAgTool`) opens that tool, any other value opens that element family's variable page, none shows the list;
`cmp=1` is Compare. `dl=1` opens the Download sheet over whatever Charts shows. History: section and variable
(or Ag tool) changes push (`navigate(…, { drillDown: true })`); everything else, opening a sheet included,
replaces. `main.ts` runs `migrateLegacySearch` then `legacyRedirect` before any store reads the URL:
`#latest` → `#charts&cmp=1`; `#ag&var=<tool>` → `#charts&v=<tool>` (Ag keys kept; no `var` but Ag keys →
GDD); `var=annual` → `v=<annv's family>&view=history`; a bare `#ag` → `#charts` plus an `anchor`
(`revealWhenReady` scrolls the list's Ag tools group into view); `#download` / `#downloader` → `#charts&dl=1`.
Every other key is kept byte for byte. A hidden debugging key, `level=0|1|2`, sets the API QC level of every
default-QC request (charts, Now, `/latest`, Ag; not the Download sheet, which has `qc`): main.ts reads it once at
boot into core/api `qcLevel.ts`, so it applies after a reload and cache keys need not carry it.

Router helpers for components: `$store.url.go(section, patch, drillDown)` (or, from a link,
`follow(event, section, { patch, drillDown, target })` in `ui/shell/navigate.ts`), `$store.url.hrefFor(section,
patch)` for the real href, `CHARTS_LIST_PATCH` for "back to the list", `chartPatch(id)` (core/variables) to
open any Charts entry (a variable on its chart, an Ag tool through its reset `variablePatch`), `chartsMode(state)`
for what Charts shows, `isAgTool(v)` for the namespace. On a chart page, `view=history` is All years, `tbl=1`
shows the chart as a table (pushed, so Back returns), `wd=rose` shows Wind direction's wind rose of the window
(core/variables/rose; pushed; dropped with `v` by `chartPatch`, `CHARTS_LIST_PATCH`), `arrays=1` draws a soil
variable's depths per sensor array (the API's `split_arrays`; array B dashed; core/variables/arrays; replaced, kept
through Previous / Next, dropped at the list), and `agg` absent is the Auto interval
(core/variables/interval; Compare reads it as hourly, `latestAgg`; the raw interval is named per network, 5-min or
AgriMet's 15-min, `rawMinutes`). A chart page's back arrow returns to where it was opened from when a
link says so (`follow(…, { from: 'now' })` on Now's tiles): `$store.url.backTo` (section and history depth,
kept in `history.state`; core/router `nextBackTo` carries it through Charts drill-downs and drops it at the
list), else it goes to the list.

Per-station fetches shared by sections (latest obs, ppt summary, NWS, photos, one-pagers, station
config) are one function each in `ui/station/resources.ts`; a section's own fetches sit beside it
(e.g. `ui/now/resources.ts`).

Former TanStack hooks map to `cached()` keys with these TTLs (keep them):
stations / elements 1 h; station config, ppt summary, NWS forecast 30 min;
observations 5 min (default); latest obs 5 min; Ag series 10 min; soil
params, GDD stages, normals `Infinity`; Now's 7-day daily rain (`rainDailyQuery`) 30 min; photo schedule 60 min, latest frames
5 min, current-month manifest 5 min, past months `Infinity`; Ag gridpoint
forecast: 1 h (5 min when degraded, `retry: false`).

### Data freshness

The cache only refetches when something reads a key past its TTL, so a tab left open (or restored by a
phone browser) needs a reason to re-read. That reason is one reactive number, `$store.data.tick`
(`core/freshness.ts` `createTicker`, wired to the page in `stores/data.ts`): it advances every 5 min
while the page is visible (the interval stops while hidden), on `visibilitychange` to visible when the
last tick is ≥ 1 min old, and on `pageshow` from the bfcache. A `cached(…, { live: true })` read
depends on it, so every getter or effect that made one re-runs on each tick: past its TTL the entry
refetches in the background (the old data stays on screen), and requests built from `denverToday()`
in the same getter pick up a new date after midnight. A new key with a `slot` starts from the slot's
last data, so that midnight key change shows no skeleton.

Live: `/latest`, the ppt summary, the NWS forecast and hourly forecast, the latest photo listings (`ui/station/resources.ts`);
Now's 72 h hourly rows, 7-day rain and the soil VWC behind its SWP chip (`ui/now/resources.ts`, slotted); Now's 24 h wind rose
(`windObs`, slotted); the big-screen dashboard's one request for every variable; and `recordResource`
windows that reach today (`core/latest` `endsToday`: the Charts list's 48 h rows, slotted; the
variable page and its Rose view; Compare). Not live: normals, stations/elements/config, past photo days, Ag, and
All years (`live: false`). Now's "Updated N min ago" uses the current time on each recompute; if
refetches fail, its "No report for over 2 hours" warning still comes from the last row's stamp.
To make a new time-sensitive fetch live, pass `live: true` (and a `slot` if its key carries today).

### Errors

Every resource-driven view (the variable page, Compare, the Charts list, Ag tools, the Download sheet,
Now's tiers, About and its sheets) shows one error state when a request it needs failed with nothing to
show: `partials/load-error.html`, included in place of the skeleton inside a component that has
`loadError()` (the text, '' when nothing failed). The text is `core/loadError` `loadErrorText(what, err)`:
what could not be loaded and why (timed out, busy, server problem, refused, unreachable), never a raw
URL, body or "no data". Retry calls `$store.data.retryFailed()`, which refreshes every entry in an error
state. A failed element list is an error, not "this station does not report that variable".
`scripts/verify/errors.mjs` fakes a 503 and checks the state, Retry and the recovery.

### Time

All user-facing stamps are Mountain Time (`MCO.formatStampMT` etc.). "Today" is always the America/Denver
date from `core/today.ts` (`denverToday()`, or `denverDay()` for dayjs arithmetic), never `dayjs()` or the
browser's zone. Chart
models carry **Denver wall-clock ms** (the API's local reading parsed as if
UTC; `core/sensorEvents.ts#parseWallClock`); chart builders set
`useUTC: true`. Never `new Date(string)` on a date-only string (Safari / UTC
day shift); parse by hand or with dayjs formats.

### Units

`?units=us|si` (the API's names; absent = US) picks the **display** units. The header ⋯ menu's Units
item switches it (custom `gdd_lo`/`gdd_hi` convert in the same patch: they are read in the display units),
and the choice is saved (`mco-dashboard-units`) and copied into links without the key at boot. **Data stays
US everywhere**: every request but the Downloader's asks for the API default, so parsing, column matching,
cache keys and thresholds (calm wind, trace precipitation, risk classes) never change, and a switch refetches
nothing. Ag compute is SI inside and converts at its display edge as before. Display edges convert with
`core/units` (`fromUs`, `columnValue`, `unitLabel`, `displayUnit`, `depthText`) or the `core/variables/labels`
formatters (`formatValue`, `formatReading`, `axisTitle`, `labelUnit`), which convert a US value of an id with a
`q` quantity. `units()` reads `$store.url` through a reader main.ts injects, so a getter that formats re-runs on a
switch and the chart host's model effect redraws. The Downloader sends `units` to the API, so its CSV carries the
API's own SI headers (soil water potential in kPa). **Sensor heights and soil depths are not display units**: they always
read metric, as the API names them ("Air temperature at 2 m", "Soil moisture at 10 cm"), in both systems; LAB_SWAP's
inch keys ("@ 4 in") stay internal (matching, depth colors) and `core/units` `depthText`/`depthsIn` show them as cm. The
wind rose bins whole mph, or whole m/s (half m/s for a light-wind window: `SI_MIN_BINS`).

## Theming reaches charts and maps through one event

Kit tokens are CSS custom properties on `<html data-theme>`. Canvas renderers
cannot read them, so:

- **Charts:** `ui/charts/chart.ts` resolves the tokens it needs with
  `getComputedStyle(document.documentElement)` into a `ChartTheme`
  (`core/charts/types.ts`), passes it in the builder `ctx`, and on
  `mco:themechange` rebuilds the option and calls `setOption`. Data colors
  come from `core/palette` for the current theme.
- **Maps:** `ui/map/map.ts` on `mco:themechange` calls
  `map.setStyle(MCO.map.cartoStyleUrl())` and re-adds its sources/layers in
  `map.once('style.load', …)` (hillshade first, then boundaries, then data).

## How to …

**Add a chart.** (1) If the data needs shaping, add a model to
`core/models/<name>.ts` + test. (2) Add a pure builder
`core/charts/<name>.ts` of type `ChartBuilder<M>` + a `…Table(model)` twin +
test (see `core/charts/README.md`). (3) In the component, pass the model and
builder to the chart host. No colors outside `core/palette`.

**Add a card.** Markup in `partials/<section>/<card>.html` inside a
`.dash-card`, included from the section's `index.html` with
`<!-- @include partials/<section>/<card>.html -->`.
Component `ui/<section>/<card>.ts` exporting a factory that returns
`component({...})` (`ui/component.ts` types `this`). Register it in
`main.ts` with one `Alpine.data('<name>', factory)` line. Fetch through
`$store.data.cached`; put any logic in `core/`.

**Add a section.** Rarely: the redesign settled on three. (1) An entry in
`SECTIONS` (`core/router.ts`) + its router test. (2) A link in both navs in
`partials/shell.html` (the header's `.dash-sections` and the `.dash-tabbar`
with an icon; same `data-section`; the tab bar's grid has one column per
item). (3) A `<section id="section-<id>" class="tab-panel" aria-label="…" x-data
x-show="$store.url.section === '<id>'" x-cloak>` in `.dash-section-host` that
includes `partials/<id>/index.html`. (4) Wrap that
partial's root in `<template x-if="$store.url.section === '<id>'">` so it
mounts, and fetches, only while open; components undo in `destroy()` whatever
they add outside themselves (listeners, maps, charts). Its URL keys are
prefixed `<id>_` in the schema. Most new places are a Charts entry instead
(a `v` value, or a sheet).

**Add a header menu item.** A `role="menuitem"` button (or link) with
`class="dash-menu-item"`, an `aria-hidden` icon and its label inside
`#header-menu` (`partials/shell.html`); its `@click` calls a method you add to
`navMeta` (`ui/shell/navMeta.ts`). Add `data-keep-open` if the menu should stay
open after it (like Theme). A new ⋯ menu elsewhere is the same markup with its
own `x-data="menu"` wrapper (DESIGN.md "Components"): the chart pages' ⋯ menus
(`partials/charts/variable.html`, `partials/ag/index.html`) call their page
component (`variablePage`, `agTab`). A chart's Download data (the ⋯ item, and
the header button `partials/charts/download-button.html`, which calls the
including component's `download($event)` and `downloadDisabled()`; Compare's is
`compareDownload`) writes `core/downloader/fromChart(…)` (its element codes,
dates and interval as `els`/`dl_from`/`dl_to`/`period`), then
`openSheet('download', opener)`.

**Add a sheet.** Copy `partials/sheets/dates.html` (the smallest) to
`partials/sheets/<id>.html`: a scrim `<div class="mco-scrim dash-scrim
dash-sheet-scrim" id="sheet-<id>-scrim" hidden>` and a `<section
id="sheet-<id>" class="dash-sheet dash-sheet--modal" role="dialog"
aria-modal="true" aria-labelledby="sheet-<id>-title" x-data="sheet({ id: '<id>' })"
hidden>` holding a `.dash-panel-head` (the `.dash-sheet-handle` button, an
`<h2 class="dash-panel-title" id="sheet-<id>-title" tabindex="-1"
data-autofocus>` and ×) and a body whose content sits in `<template
x-if="isOpen">`; add its `<!-- @include partials/sheets/<id>.html -->` beside
the others at the end of `partials/shell.html`. Open it with
`openSheet('<id>', opener)` and close it with `closeSheet('<id>')`
(`ui/shell/sheet.ts`). Pass `urlKey` (a boolean schema key, like `dl`) only
if the URL should hold the open state. Modal sheet bodies fade their bottom edge while there is more to scroll
(`ui/layout/scrollFade.ts`, wired in `ui/shell/sheet.ts`); call `initScrollFade(el)` for any other scroller. Anything anchored to the bottom of the screen (sheets, phone
popovers) sits above an on-screen keyboard: `bottom: max(var(--tabbar-h, 0px), var(--kb-inset, 0px))`
and, under `.kb-open`, a max height from `--vv-h` ("phone popovers" are narrow screens only, ≤ 640 px) (the kit's `MCO.keyboard`, started by `MCO.ready()` since kit 1.0.0, publishes both; iOS Safari
otherwise covers the panel).

**Add a Now tile.** (1) In `core/overview/tiles.ts`, a `TILES` entry (its id, the Charts `v=` id it
opens, a `SeriesKey` for the 48 h sparkline) and its line in `reportedTiles` (when the station reports
it; read it in `core/overview/conditions.ts` if it is a new `/latest` column); add the element code to
`SPARK_ELEMENTS` (or `OPTIONAL_SPARK_ELEMENTS`) and its column to `keyFor` in `series.ts` (a tile with
its own graphic overrides the line in `tileView`, `nowPage.ts`, as Rain does with `rainBars`: seven
daily bars, a bare baseline after a dry week; a tile may add a second `detail` line, as Rain does). (2) A test in `core/overview/overview.test.ts`. (3) If it should
hide when it means nothing, a rule in `nowTiles` (`core/overview/relevance.ts`). `nowPage.ts` is the
only formatter: the name, unit and precision (sparkline sentence included) come from `LABELS` for its
`v=` id, its number from `reading()` and any sub-line from `sub()` (+ a line in `nowPage.test.ts`). The
partial renders every tile from `buildNowPage`, so no markup is needed.

**Add a variable (Charts).** A variable is a display name from the
station's `/elements` (`latestVarsFromElements`: `description_short` before
"@"), so a new API element already shows under Other with its element code
as id. To place it: (1) its element-code prefix in `ELEM_MAP`
(`core/params/latest.ts`; the first `ELEM_MAP` code is its `v=` id; its axis
title comes from `LABELS`, step 5), and a column rule in `variableForColumn` (`core/params/columns.ts`)
if its column name is not "<name> [unit]"; (2) its group and position in
`GROUPED` (`core/variables/catalog.ts`), and `SUMMED` if it is a total
(bars, a total stat, a cumulative history); (3) a color in `core/palette`
(`variableStyle`) or it takes a preview color; (4) a line in
`core/variables/catalog.test.ts`; (5) its plain name, unit and precision in
`LABELS` (`core/variables/labels.ts`; its test fails for an `ELEM_MAP` id
without one). The `v=` id must not be an Ag tool id (`core/params/ag`). The
list (search included), variable page, history, the Download prefill
(`variableElements`: every station element with that display name), Compare
and the big-screen dashboard need no other change. Totals and wind direction get no Daily low–high band
(`hasBand`, core/variables/band.ts); normals draw by themselves only where
`showsNormals` says (daily air temperature).

**Add an Ag tool option chip.** (1) An `OptionId`, its name in `NAMES` and
its place in each tool's list in `OPTIONS`, and its value text in
`optionChips` (`core/ag/view/summary.ts`), with a line in `summary.test.ts`.
(2) A block in `partials/ag/options.html` at its place in the chip order:
`<template x-if="has('<id>')">` around a `.dash-popover` (`x-data="popover"`)
holding the chip (`data-popover-button`, `:aria-label="label('<id>')"`,
`data-testid="ag-opt-<id>"`) and a `role="dialog"` panel with a fixed id
(`ag-opt-<id>-panel`) and `aria-label`, around the existing control
(`ui/controls/README.md`). (3) Its setter in `ui/ag/agOptions.ts`, writing the
URL key (a new key: "Add a URL key"); call `closePopover()` after it for a
single choice. If the tool's download changes, `agToolElements`
(`core/downloader/fromChart.ts`).

**Add a layout primitive.** Framework-free first: CSS on kit tokens in
`ui/layout/<name>.css` and, if it has behaviour, a vanilla
`init<Name>({…})` in `ui/layout/<name>.ts` (no Alpine, no stores); then a
thin Alpine wrapper elsewhere. Log what the kit lacks in KIT-NOTES.md.

**Add a URL key.** One entry in `URL_SCHEMA` (`core/url-schema.ts`) with its
parser and default, a line in that file's key map, and a test. Read it as
`$store.url.state.<key>`, write it with `$store.url.set({ <key>: v })`.

**Add a color.** Only in `core/palette` (ramps + per-theme roles), with a
contrast comment naming the surface and WCAG criterion; the palette test
checks it against the kit tokens snapshot. Chrome colors are kit tokens
(`var(--…)`), never hexes.

**Add a store.** Rarely. A factory in `stores/`, one `Alpine.store` line in
`main.ts` (order matters: `init()` runs on registration and may read the
stores registered above it), and a line in `types/alpine.d.ts`.

## Kit usage

Version and SRI hashes live only in `index.html`; a bump follows the kit's
MIGRATING.md and the `vite/indexHtml.test.ts` guard (pinned, SRI'd, one
version, CSP hashes match the inline anti-flash script and the MapLibre import
map byte for byte, the import map's hashes match its modulepreloads, and
`worker-src` has both `blob:` and `https://unpkg.com`, which MapLibre 6's worker needs).
`main.ts` calls `MCO.ready()` after `Alpine.start()` to release the snippet's
first-paint hold.
`'unsafe-eval'` in `script-src` is for Alpine's standard build (it compiles
`x-*` expressions with `Function`); accepted for a static, read-only app.
Expressions in HTML stay limited to property/method calls on typed components.

Use: `.mco-navbar` family (`.is-sticky`, which publishes `--chrome-h`), `.nav-btn`
(`[aria-pressed]` for toggles, `[aria-current="page"]` for section links), `.seg-btns`, `.mco-btn-info`,
`<dialog class="mco-modal">` + `MCO.initInfoModal`, `MCO.showToast`,
`.mco-panel` (floating over maps only; it is absolutely positioned),
`MCO.announce` (via `ui/shell/live.ts#announce`), `MCO.viewport`,
`MCO.reducedMotion()`, `MCO.map.*`, `.mco-scrim`. localStorage keys other
than `mco-theme` are `mco-dashboard-*` and re-validated on read:
`mco-dashboard-station`, `mco-dashboard-recent`, `mco-dashboard-drawer`
(station picker, `core/stations/recent.ts`); sessionStorage holds
`mco-dashboard-outage-<id>`. Where the kit has no piece (drawer, sheet, tab
bar, card, skeleton, type scale, transitions) the app's version lives in
`ui/layout/` under a `dash-` name with a proposed `mco-` name in KIT-NOTES.md.

## Accessibility (HOUSE-STYLE §5, all mandatory)

Skip link + `<main id="main" tabindex="-1">`; live region for canvas changes;
an `.sr-only` table twin per chart (rendered by the chart host); kit focus
ring only (no per-selector focus rules; the one exception, `main` and headings
with `tabindex="-1"`, are focus targets, not controls: no ring); ≥ 40 px touch targets under
`(hover: none)`; `aria-pressed` drives toggle styling; dialogs focus their heading on open (`tabindex="-1" autofocus`); keyboard twin for every
pointer gesture; decorative icons `aria-hidden`; dialogs labelled, Esc closes,
focus returns; drawers and sheets move focus in, make the background `inert`
while modal, close on Esc and return focus (`ui/layout/focusScope.ts`).
`npm run verify` runs axe on its scenarios (Now, the big-screen dashboard at 2560 px, the header ⋯ menu, the photo dialog, the no-station landing, the picker
opened with a station, the Charts list, the legacy `#ag` landing, a variable page in each view (⋯ menu, All
years, table, the Daily band, the Custom dates sheet, Wind direction's rose and its table), Compare, 4 Ag tools (two option popovers, a ⋯ menu), the
Download sheet (a row open, after Preview), About and its two sheets, Help) × 1440/390 px × 3 themes
(`scripts/verify/axe.mjs`).

## Testing

- Everything in `core/` has a sibling `*.test.ts`; vitest runs in Node
  (`vitest.config.ts`). The one global is the kit's `MCO` (core, photos, places, summary and map): `test/kit.ts` reads
  the pinned URLs and SRI hashes from `index.html`, fetches each file once into
  `node_modules/.cache/mco-kit/`, checks it against its hash (a mismatch fails the run) and
  evaluates it in `node:vm`, so tests run the same bytes the page loads. Photo logic is the
  kit's (`core/photos` only types it); its own tests are the kit's `tools/check-photos.mjs`. Ag fixtures in `core/ag/__fixtures__` are the golden
  parity data; live cross-checks run with `AG_LIVE=1`.
- Stores keep their logic in core (`cache.ts`, `url-schema.ts`, `theme.ts`,
  `stations.ts#confirmedStation`), so they need no DOM tests.
- UI is verified with Playwright: `scripts/verify/` (kit-consumer, axe,
  keyboard and phone layout/touch/motion checks on the built app, API from fixtures).
  The legacy-parity audit (the retired fidelity harness and its checklist) is in git history.

## Bundle budget

`scripts/check-size.mjs`: the entry chunk ≤ 200 KB gzip and all JS ≤ 450 KB
gzip. Measured at W1: entry (Alpine + core + shell, controls, map and chart hosts) 43 KB; tree-shaken
ECharts, a lazy chunk loaded on the first chart render (`ui/charts/echarts.ts`), 233 KB; 268 KB in all,
leaving ~180 KB for the sections; at the UX P0 prototype the entry is 107 KB and all JS 328 KB
(since phase B the Now page loads the ECharts chunk for its 48 h strip, after its tier-1 content). The Plotly build this replaces shipped
~4.6 MB. Raising a budget needs a reason in the PR.

## Rules carried from web/

Data from the Mesonet v2 API at QC level 2; pressure shown as the API's derived sea-level pressure (`mslp`,
`core/api/pressure`; the Downloader keeps the measured `bp`) and VPD as the API's derived `vpd` at every
station with air temperature and humidity (`core/api/vpd`; the Downloader keeps the sensor's `vpd_atmo`); Ag computed client-side, SWP and percent
saturation included (mesonet-soils `soil_params.json`, data2 first, which
also decides `has_swp`); photos only from data2 `webp_large`, through the kit's `MCO.photos` (public views, `fullHistory: true`, D16); soil and GDD
static data vendored in `public/data/` (`core/ag/data/vendor-static.mjs`); the
picker's search, its place gazetteer and Near me are the kit's `MCO.places` (0.16.0+); the Now hero's
summary sentence, the 24 h peak gust and the hourly rain sums are the kit's `MCO.summary` (0.17.0);
Satellite hidden. `web/` is frozen: hotfixes only, each mirrored into
`core/` in the same PR. Intentional behaviour changes go in `DIVERGENCES.md`.
