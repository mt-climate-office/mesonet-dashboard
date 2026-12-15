# Mesonet dashboard design

How the dashboard is laid out and why: the redesign's reasons and decisions,
the information architecture, the visual language, the layout ladder, each
page, the shared components, motion and type. Read it with ARCHITECTURE.md
(code layers, data flow, "How to …"); what changed from P1 and web/ is in
DIVERGENCES.md ("Redesign 2026-10").

## Redesign 2026-10

Three places, chart first. The user found P1 "too complicated, and not modern enough"; the usability audit
named the reasons: five places, three of them mini-apps of their own; controls before content; every reading
with equal weight, empty ones included (0 W/m² at night, a flat 0.00 of rain); labels in API words; outlines
everywhere; Space Mono at hero sizes. A static mockup came first (session scratchpad `mockup/mockup-v2.html`,
published as a private artifact); the build matches its hierarchy and feel with kit tokens only (where the
mockup and the kit disagree, the kit wins).

The decisions:
1. **Three places:** Now · Charts · About. Ag tools are ordinary entries in the Charts list (an "Ag tools"
   group). Download is not a place: it is a sheet opened from a chart's ⋯ menu, prefilled from that chart.
2. **Navigation:** on phones a 3-item bottom tab bar on a solid surface; from tablet up the same three as a
   segmented control in the header. No separate section row.
3. **Now hero:** a large temperature, high/low against normal, a one-line plain summary, then one **48 h
   strip**: the last 24 h observed (solid) into the next 24 h of NWS hourly forecast (dashed).
4. **Display numerals:** readings at ≥ 1.75 rem use Outfit with `tabular-nums` (the kit's `.mco-num-display`;
   mco-web-style#36). Space Mono stays for tables, ids, timestamps and axes.
5. **Interval** on every variable page: Auto · 5-min · Hourly · Daily (Auto: hourly up to 30 d, daily beyond;
   5-min (15-min at AgriMet, named per network) only up to 7 d; Daily draws the mean inside a low–high band, and the stats' Low/High are the true
   extremes).

Unchanged rules: logic in pure, tested `core/`; the Mesonet v2 API at QC level 2, no `premade`, `end_time`
exclusive, Ag computed client-side (SWP and porosity from the API), photos from data2 `webp_large`; axe-clean
in three themes at 1440 and 390; every canvas has an sr-only table and a live region; toggles styled by
`aria-pressed`; focus managed on every drill-down, sheet and menu. `web/` and `mesonet.climate.umt.edu/dash`
are untouched.

## Information architecture

```
Station view (?s=<id>; remembered in localStorage mco-dashboard-station)
├─ Now       #now (default)  current-conditions overview
├─ Charts    #charts         the list: search · variable groups · Ag tools · More (Compare variables) · Data (Download data)
│                            → a variable page (v=<family>; view=history: All years; tbl=1: as a table)
│                            → an Ag tool (v=<Ag tool id>): option chips + chart, the same frame
│                            → Compare (cmp=1)
│            &dl=1           the Download sheet over any of them (a chart's Download data button or ⋯ item, the list's Data card, About's row)
└─ About     #about          metadata, all current readings, locator map
Header ⋯ menu: Share this view · Install app (where it can be installed) · Theme · Help · Send feedback
Station picker: inline drawer (desktop), overlay drawer (tablet) or full-height panel under the header (phones):
                search, pinned (Near me inside) · recents · Browse on the map (full screen: network chips + map)
```

- **Entry:** `?s=` opens that station; otherwise the last one; otherwise the **landing** (first visit; "No
  station: the landing" under Now), which also answers a `?s=` the station list does not know.
- **Picking** a station closes the picker at every size (the desktop drawer saves "closed") and moves focus
  to `<main>`, the new station's content. Recent updates at once.
- **Search** starts empty (the header names the station; Recent marks it). With text, matches rank across
  networks (exact name or id, then the name starting with the text, then a later word, an id, any substring,
  then a typo of 1–2 letters; shorter names first within each; accents and apostrophes ignored); with none,
  the list groups by network. The field is pinned above a scrolling body in every presentation; an open list
  fills the picker under it and scrolls on its own (Near me, recents and the map row step aside), so neither
  the list nor the body can scroll the field away. Opening the picker focuses the field but opens no list until
  a tap or a key. Typing also finds **places** (the kit's `MCO.places`,
  the Census Gazetteer: counties, reservations, towns, ZIP codes, plus the Little Shell Tribe at Great Falls; up to 8, under a "Places" heading below the
  stations, with the kind beside the name). Picking a place lists its stations where Near me does, headed by
  the place: a county or reservation every station inside it, a town, ZIP code or tribe (or an area with none) the
  5 nearest; distances are from the place's centre. × shows whenever there is
  text: it clears it, keeps focus and shows the full list. Esc clears the text, then closes the list, then
  closes the picker.
- **Browse on the map** opens the map full screen over everything, the picker included: a kit dialog
  (`.mco-modal`, like Help and the photos) with the title "Choose a station on the map", the network chips and
  ×, then the map to the bottom edge (title, chips and × share one row from 641 px; on a phone the chips sit
  under the title). One finger moves it. Picking a station on it closes the map and the picker (focus to
  `<main>`); × or Esc closes only the map, back to the picker with focus on "Browse on the map". The map
  mounts on the first open and is kept.
- **History:** a section change or a drill-down (a Charts variable, Ag tool or sub-view) is `pushState`,
  so Back returns; other changes inside a section (dates, toggles, opening the Download sheet) replace the
  entry. Section links are real `<a href>`s: they open in a new tab and work before the JS runs.
- **Old links** keep working (DIVERGENCES "Three places"): `#latest` → Compare; `#ag&var=<tool>` →
  `#charts&v=<tool>` with every Ag key; a bare `#ag` → the list at its Ag tools group; `var=annual` → that
  variable's All-years view; `#download` / `#downloader` + `dl_*` keys → `#charts&dl=1` (closing the sheet
  clears `dl` and the prefill keys); a bare `?s=` → Now.
- **One namespace:** `v` holds an element family id (`air_temp`, …) or an Ag tool id (the
  `AG_TOOL_IDS`, named in `LABELS`). The interval is the `agg` key: absent = Auto, `raw|hourly|daily` explicit.

## Visual language

- **Surfaces:** `.dash-card` is flat: `--bg-surface`, radius 16 px, a soft shadow lighter than `--shadow`, no
  border (high contrast keeps one for separation; dark adds a `--border-glass` hairline, since a shadow barely
  reads there). `.mco-panel` (glass) stays for panels over maps.
- **Spacing** (`ui/layout/card.css`, one scale on a 4 px base; compact = `MCO.viewport.COMPACT_MQ`). Use these,
  with a fallback where a file may load first (`var(--gap, 16px)`), never one-off values:

  | Token | Value | Use |
  |---|---|---|
  | `--gap-tight` | 4 px | title ↔ subline, icon ↔ label |
  | `--gap` | 12 px compact, 16 px otherwise | between surfaces: cards, chip rows, tiles, list groups |
  | `--gutter` | 16 px | page side and top padding (`.tab-panel`, notices), panel side padding |
  | `--card-pad` | 14 px compact, 16 px otherwise | inside a `.dash-card`; list cards pad 0 with rows at `12px var(--card-pad)` |
  | `--card-radius` | 16 px | in-flow cards |
  | `--panel-radius` | the kit `--radius-lg` (12 px) | floating panels: sheets, popovers, menus |

  Inner pieces use the kit `--radius-md` (8 px), pills 999 px. Type uses only the app's `--dash-fs-*` scale ("Type scale"); the kit's own `--dash-fs-*` are left alone.
- **Width:** section content stops at 75 rem, centred (it matters from about 1280 px).
- **Chips:** range and interval chips are pills; the active range is filled with high contrast
  (`--text-primary` fill, `--bg-deep` text), the interval row is quieter (an accent-hover fill). `aria-pressed`
  alone drives both.
- **Labels:** sentence case, plain names, never an API label, tooltips and tables included. One map,
  `core/variables/labels.ts` (tested): "Air temperature", "Humidity", "Wind", "Pressure", "Sunlight",
  "Rain", "Rain rate", "Soil moisture", "Soil temperature", "Soil salinity (EC)", "Reference ET", "Snow depth";
  units °F, %, mph, mb, W/m², in (`plainUnit` maps API units: "mi/hr" → "mph", "mbar" → "mb", "deg" → "°");
  wind direction as a compass word ("SSE"); chart y-axis titles are the name and unit (`axisTitle`: "Air
  temperature (°F)", "Wind direction"), the Download checklist "Air temperature at 6.6 ft".
- **Precision:** one rule per variable (`LABELS[v].digits`): e.g. temperature as an integer on Now, one
  decimal in tables.
- **Hide what means nothing on Now** (pure, tested rules in `core/overview`): sunlight at night; rain draws
  no graphic after a dry week; snow per the snow rule; pressure is a text trend ("steady", "rising",
  "falling" over 3 h), not a tile.
- **Numerals:** `.mco-num-display` (kit) only at display sizes (the hero, the tiles); smaller readings (list values,
  stats) use the UI font with `tabular-nums`.
- **Motion:** View Transitions and the reduced-motion rules (see "Motion").

## Layout ladder

One ladder, aligned with the kit (HOUSE-STYLE §3). Layout lives in `@media` rules; behaviour (sheet vs
drawer) reads `MCO.viewport` and the desktop query in JS.

| Name | Query | Sections | Station picker | Now grid |
|---|---|---|---|---|
| compact | `(max-width: 640px), (max-height: 560px)` (`MCO.viewport.COMPACT_MQ`) | bottom tab bar (3 items, solid surface) on narrow screens (≤ 640 px); a short, wide screen (landscape phone) keeps the header sections | a full-height panel under the header, full width, portrait and landscape (to the tab bar, or above an on-screen keyboard, whose open state also hides the panel's title row while results show) | one column, tiles 2-up |
| tablet | 641–1059 px | segmented control in the header | overlay drawer + scrim | one column, tiles 2-up |
| desktop | ≥ 1060 px | segmented control in the header (+ the brand) | in-flow drawer, remembered (`mco-dashboard-drawer`) | hero + tiles (4-up) beside photo + rows |
| dashboard | ≥ 1760 px beside the drawer **and** ≥ 1000 px tall (JS: `$store.view.wide`, core/dashboard `showsDashboard`) | none: Now, About and the Charts list are one dashboard; chart pages keep their own | as desktop (opening the drawer at 1920 px gives the space back to the tabs) | the dashboard (see "Dashboard") |

The brand shows only on desktop (visually hidden below 1060 px; the kit's own step is 750 px).

**Page frame** (`partials/shell.html`, `ui/layout/shell.css`): the sticky one-row header; below it one flex
row, `.dash-shell` = picker drawer + content column (notices, the section, footer); the phone tab bar is
fixed at the bottom; modal sheets come last. `--chrome-h` (header, published by the kit for
`.mco-navbar.is-sticky`) and `--tabbar-h` (tab bar) are published on `<html>` and used for the drawer/sheet offsets, the body's bottom padding (the tab bar never
covers content) and the toast. There is no station meta line above the sections.

**Header:** logo · brand (desktop) · **station button** ("Bozeman ▾", large, borderless, truncates, opens the
picker) · the sections, Now | Charts | About, as a segmented control (tablet up; the current one a raised pill,
bold) · one **⋯ menu**: Share this view, Install app (on the install address, when not installed; DIVERGENCES "Install the app"), Theme (cycles dark → light → high contrast and stays open; the
state, "Dark", shows on the right and is in the item's name), Help (the kit dialog; focus returns to ⋯),
then Send feedback (a link). One row at every width.

**Adding a menu item:** a `role="menuitem"` button (or link) inside `#header-menu` in partials/shell.html,
`class="dash-menu-item"`, an icon `<svg aria-hidden="true">` and its label; `@click` calls a method on
`navMeta` (ui/shell/navMeta.ts). The menu wiring needs no change.

## Now

One model, `core/overview` `buildNowPage` (hero.ts + relevance.ts + nowPage.ts), bound by `partials/now/index.html`
and `ui/now/nowView.ts`. **Phones and tablets:** one column, hero → photo (16:9, at most 20 rem tall) →
tiles (2-up) → rows. **Desktop (≥ 1060 px):** two columns (1.35 : 1), hero over the photo | tiles (one per row, the sparkline on the right) over
the rows. The columns end level: the photo (from 20 rem, cropped to fit) takes up the difference, so there is no dead area for 4–6 tiles. With an odd
tile count the last tile spans its row at every width. The DOM, reading and Tab order stays hero, photo,
tiles, rows at every width.

| Slot | Content | Data (tier) |
|---|---|---|
| Hero | Air temperature (`.mco-num-display`, `--dash-fs-display-hero`: 5 rem phones / 7 rem desktop); on the right the high and low of the strip's observed 24 h ("High 74° · Low 41° (24 h)", so the two agree; normal "Normal 67° · 38°"), today's gridMET normal and the NWS feels-like ("Wind chill"/"Heat index"); the one-line **summary** (`summarize`: sky, wind, rain; "calm after gusts to 43 mph earlier" when the 24 h peak gust is ≥ 25 mph) | `/latest`, NWS periods (1); hourly + `tmmx`/`tmmn` (2) |
| Freshness | "Updated 7 min ago · Provisional": **Provisional** is a text button (only when `/latest` says so) that opens the toggletip (served at QC level 1 until the next daily QC run, about 8 AM); **No report for over 2 hours** warning | `/latest` (1) |
| Strip | The **48 h strip** in the chart host (`core/charts/heroStrip`): the last 24 h observed (solid, area) into the next 24 h of NWS hourly forecast (dashed), the now rule, the observed high above its point and the low below it (the y range is padded so both stay inside the plot); x ticks "Now" plus plain hours ("6 AM", "Noon"; every 6 h on phones, 3 h wider; none crowding "Now"); its sr-only table; a "Loading the 48-hour strip…" status while tier 2 loads and a short note in its place when there is nothing to draw. Below it the forecast periods as an icon row: every upcoming NWS period (about 7 days), as many as fit on one line (`ui/layout/fitRow`), short names ("Wed night 40°"), each a link to the NWS forecast (api.weather.gov icons only, alt = the short forecast; the periods are not labelled inside the plot), a solid/dashed legend and "Full forecast" (NWS, new tab) | hourly + NWS hourly (2) |
| Media | Latest camera frames, West first (W · E · N · S · Snow; `core/photos` `DIRECTION_ORDER`), in the carousel (opens the photo dialog; its caption bottom right, clear of the camera's own label), or the wind rose without a camera (a fixed 20 rem card): the last 24 hours of raw readings (5-min, AgriMet 15-min; `nowWindRoseRequest`), "Wind, last 24 hours", calm readings counted apart (see the Rose view) | photo schedule, latest listings (1) |
| Tiles | Only the relevant ones (`nowTiles`): Wind ("1 mph now · SE", "Calm" under 1 mph, the summary's "calm" too (`CALM_MPH`); "Peak gust 43 mph (24 h)" from `peakGust`, else "SE · gusts 2" before the hourly rows), Rain (7 d total, "Last 7 days", 24 h without the ppt summary, then what is falling now from `/latest`, `rainNow`: "0.12 in/h now" (the peak rate), "raining now", "dry now"; a second line "This year: 81% of normal"; seven daily bars, `rainBars`, a bare baseline after a dry week), Humidity (dew point), Sunlight (by day only), Soil moisture (shallowest depth; a **Dry/Wet** badge from soil water potential where the station has soil parameters), Snow depth (the snow rule), VPD (derived from air temperature and humidity, so nearly every station; core/api/vpd). Plain name, value (`.mco-num-display`, `--dash-fs-display-tile`: 1.9 rem) and unit from `core/variables/labels`, a sub-line and a 48 h sparkline; each a link to its variable page, whose heading takes focus | `/latest`, `/derived/ppt/` (1); hourly, `pr`, hourly `soil_vwc` for SWP (2) |
| Rows | **All readings** (meta: "Pressure 847 mb, steady · Snow none", the 3 h trend once the hourly rows are in) → opens the readings sheet over Now (`openSheet`, no navigation; see About); **Station details** (meta: "HydroMet · 4,905 ft") → About (`target: 'main'`) | `/stations`, `/latest` |

**Photo dialog** (`partials/now/photo-dialog.html`, `ui/now/photoCard.ts`, model `core/cards/photo`): a kit
`<dialog class="mco-modal">` with a **Direction** segmented control (the directions with frames that day, legacy
labels, N first), a **Day** date input (the camera's first archived month … today) and a **Time** select (the
frames that exist, newest first), over the `webp_large` frame and "Download original" (the same WebP). Today
and yesterday come from the data2 S3 listings, older days from the monthly manifest. The frame area keeps a
16:9 box while a day loads. **The tile always shows the latest frame**; the picks live only in the dialog and
are dropped on close, so it reopens on the tile's frame (the tile never shows an old frame under a "latest"
caption). The dialog's content mounts only while open. On phones the day and time stack, inputs are 16 px and
targets 44 px; nothing scrolls sideways at 390 px. Focus stays in the modal (the page is inert), Esc closes,
focus returns to the tile.

**Loading.** Tier 1 (`/latest`, the ppt summary, the NWS periods, the photo schedule) starts together when Now
mounts and renders the hero and tiles. Tier 2 (one 72 h hourly request for the strip, sparklines, the 24 h high/low and
pressure trend; the normals CSVs; the NWS hourly forecast from the periods' `forecastHourly` URL, `nwsh:<url>`,
30 min; hourly soil VWC for SWP at stations with soil parameters, `nowSwpQuery`) starts once `/latest` is in and fills the strip,
sparklines and chip. The Rain tile's bars come from one small daily request (`rainDailyQuery`: `ppt`, the 7 days
ending today, 30 min). Every slot holds its size with a skeleton (the strip a fixed 9.5 / 11 rem box), so
nothing shifts. Labels are sentence case in `--text-muted`; readings are `.mco-num-display`.

Screenshots (phase B, in the session scratchpad `rd-now/`): `<390|1440>-<light|dark|high-contrast>-<acebozem|arskeogh>.png`
(arskeogh: AgriMet, wind rose, VPD).

### No station: the landing

With no station (a first visit: no `?s=` and none remembered; or a `?s=` the station list does not know), the page
is the **landing** (`partials/landing.html`, `ui/picker/stationLanding.ts`), whichever section the URL names
(Now, Charts and About all show it; the section host is hidden). It replaced a small "No station selected" card
under an auto-opened picker drawer or sheet, which left the page barren (DIVERGENCES "No-station landing").

- **Heading and line:** "Choose a station" (`--dash-fs-xl`) and "Current conditions, trends and forecasts from N
  Montana Mesonet stations." (N from the catalog; `core/stations/landing`). An unknown `?s=` adds "There is no
  station “x”. Choose another below." (a status).
- **Search:** the kit's place search on its search box (`partials/picker/search.html` + `ui/picker/stationSearch.ts`, shared):
  station, town, county or ZIP, Near me inside the field, places and Near me's results below it. 52 px tall,
  at most 40 rem wide; its results list drops over the map.
- **Map:** the picker's station map (`landingMap`, `ui/map/presets.ts`: the same station layer, network styling,
  legend, hover name and sr-only table twin) fills the rest of the screen, down to the tab bar on phones (at
  least 18 rem; the page scrolls to the footer). The legend starts open from tablet up (Montana fits right of
  it) and collapsed on compact screens; on a phone Montana is centred at full width, or sits below the zoom
  buttons when centring would put it under them. On touch two fingers move it. A short, wide screen (≤ 560 px
  tall, a landscape phone) puts the text and search on the left and the map on the right at full height.
- **Picking** (a search result, a Near me or place row, a marker or the table twin) selects the station as the
  picker does: announced, focus to `<main>`, and the section renders. The picker no longer opens by itself
  with no station (`pickerStartsOpen`); the header's station button ("Choose a station") still opens it.
- **Keyboard and screen readers:** the search is the primary path (Tab from the header reaches it first); the
  map is the picker map's `role="application"` with its legend and the sr-only station table after it.

## Dashboard (big screens)

With room for it (the dashboard row of the ladder), the three sections collapse into **one full-screen view
of the station**: `partials/dashboard/index.html`, `ui/dashboard/dashboardView.ts`, `styles/dashboard.css`,
model `core/dashboard`. `#now`, `#about` and the Charts list all render it (`$store.view.page`); a chart
page (a variable, an Ag tool, Compare) is still its own page. URLs don't change, so a link shared from a
big screen opens normally on a phone. The header's section control is hidden.

- **Fits the screen, responsive:** the panel is exactly the height under the header (no page scroll; the
  footer sits below). Three columns: `clamp(26rem, 24vw, 40rem)` | the rest | `clamp(19rem, 15vw, 26rem)`.
- **Left:** Now's hero (temperature, high/low · normal · feels like, summary, freshness, the 48 h strip,
  forecast icons; `partials/now/hero.html`, inside `x-data="nowView"`), the camera carousel in landscape
  (`partials/now/media.html`; never taller than 16:9 of the rail, cropped when the screen is short), and
  **wind direction as a wind rose** of the window (the Rose view's request; `windRoseFitChart` puts its key
  beside it when the box is wide, under it otherwise; its title opens the Rose view). They share the height
  under the hero. No tiles, no sparklines.
- **Centre:** a toolbar ("Last 14 days · Hourly", the **interval** chips Auto · 5-min / 15-min · Hourly ·
  Daily, and the range chips 24 h · 7 d · 14 d · 30 d, `DASHBOARD_RANGES`; both write the URL like a chart
  page's chips) over **two stacks** (`stackColumns`: list order split at the group boundary nearest the
  middle, Weather | Rain, evaporation and soil; wind direction is the rose). Each stack is Compare's chart
  (`dashboardStackChart`: panels on one time axis, one tooltip), drawn compact with at most 3 y intervals,
  from **one** request for every variable (`seriesModel`, sliced by `stackOf`). **The x axes align:** both
  stacks have the same number of equal rows (`fillRows`: the canvas height shared evenly, uniform gaps), so
  panels sit side by side row for row; a shorter stack's last panel takes its empty rows, so both time axes
  end level; the same window, insets and width put a moment at the same x in both; and the two charts are
  connected (`group`, echarts.connect): one crosshair, tooltip position and zoom. Over each panel, at its top
  right in the gap above it, its name and reading now ("Air temperature 57 °F now ›"; smaller, without "now",
  in a narrow stack) open its chart page on the same window and interval; Back, or the page's "Dashboard"
  back link, returns. Under the stacks, **More**: the Ag tools and Compare as quiet chips.
- **Right:** About's details card, the locator map, **all current readings** inline (`partials/about/readings.html`,
  the readings sheet's content; it scrolls inside its own region), Sensor changes (opens its sheet) and Download
  data (About's row: every variable selected).
- **Loading / errors:** each stack shows a skeleton until the shared request lands; one error state above
  the stacks if it fails. Nothing mounts or fetches on smaller screens.

## Charts

```
#charts                              list: search · Weather · Rain and evaporation · Soil · … · Ag tools · More
#charts&v=air_temp                   variable page, 14 d, Auto interval (no keys)
#charts&v=air_temp&from=…&to=…       another window (a range chip or Custom dates…)
#charts&v=air_temp&agg=daily         Interval: absent = Auto · raw (5-min) · hourly · daily
#charts&v=air_temp&view=history      All years: each year in its own color (daily)
#charts&v=air_temp&tbl=1             the chart as a table (newest first, 50 per page)
#charts&v=wind_dir&wd=rose           Wind direction's Rose view: the wind rose of the window (tbl=1: its table)
#charts&v=gdd&crop=corn              an Ag tool with its keys (core/ag/view/tab)
#charts&cmp=1                        Compare: stacked panels + options (legacy #latest lands here)
```

- **List** (`partials/charts/list.html`, `ui/charts/variableList.ts`, model `core/variables`): a **search field**
  (`matchesQuery`: every word in the name, sub-label or group) over one card per group: the station's
  variables from `/elements/{s}` (Weather · Rain and evaporation · Soil · Well · Other), then **Ag tools**
  (`#charts-ag-tools`, `LIST_AG_TOOLS`: every tool but Annual comparison and Reference ET, which is listed once,
  under Rain and evaporation), **More** (Compare variables) and **Data** (Download data: a button row that opens the
  sheet empty; hidden while searching). A row: plain name over a sub-label ("at 2 in",
  "last 24 h", what an Ag tool is) · the current value in plain units and precision (`formatReading`; the
  last 24 h total for totals; none for Ag tools) · a 48 h sparkline (none for Rain and Rain rate when all 48 h are dry, as on Now; one 72 h hourly request for every listed
  variable). Every row opens its page through `chartPatch(id)` (core/variables).
- **Chart page frame** (variable page and Ag tools, `.chart-page` in styles/charts.css): back chevron (to the
  list) · title (takes focus when a Now tile or list row opens the page) · **⋯ menu**; under it one
  line (the variable page: "57 °F now · Last 14 days", `currentReading` + `rangeLabel`; an Ag tool: the station);
  then the chart card, the chips and a stats card. Cards are flat `.dash-card`s.
- **Variable page** (`partials/charts/variable.html`, `ui/charts/variablePage.ts`):
  - **Chart:** full width, 420 px; on phones `min(60dvh, 420px)` (`core/charts/variable.ts`, the Compare panel
    drawing for one variable). Normals (gridMET 1991–2020) draw by themselves on daily air temperature
    (`showsNormals`; no switch).
  - **Range chips** (`RANGE_CHIPS`, `.dash-chip` pills, one scrolling row): 24 h · 7 d · 14 d · 30 d · 1 y over
    `from`/`to` (14 d = no keys; 24 h shows the 24 hours up to the newest reading) and **All years**
    (`view=history`, the progressive years-overlaid chart: one calendar year per request, newest first, at most
    10; its note says how a year is drawn, `historyNote`: a line, a running total, or dots for wind direction). A window from Custom dates… presses no chip. Chips replace the history entry.
  - **Interval row** (`intervalChips`, quiet chips over `agg`): **Auto** (key absent; hourly up to 30 days,
    daily beyond and for All years; its label says which, "Auto (hourly)") · **5-min** (`raw`, named for the
    station's network: **15-min** at AgriMet, whose loggers record every 15 minutes, `rawMinutes`; only for windows
    of 7 days or less, disabled with the reason otherwise; the reasons of every chip that is off show in one note
    under the row, `intervalNote`) · Hourly · Daily. A range chip drops 5-min where the
    new window does not offer it. **Daily** draws the daily mean as a line inside a **low–high band**: one more
    daily request with `agg_func=min,max` (`recordRequest({ extremes })`, `core/variables/band.ts`), drawn for a
    one-column variable (the band, in the line's color, is in the tooltip and the table's Low/High columns).
  - **Stats card:** Low · High · Average per sensor over the visible range (Total for precipitation and ETr), in
    the variable's plain unit (`panelStats(…, id)`); on Daily, Low and High are the band's true extremes, and
    today's partial day counts as "Today, so far" above says. One
    line per sensor at every width (equal columns up to 7 rem; a text value such as a growth stage takes two on phones); values in the UI font with `tabular-nums`.
  - **⋯ menu:** Download data (also a visible button in the header, before the ⋯; the sheet prefilled: `core/downloader/fromChart`, the variable's element codes,
    the window (All years: install date … today) and the interval, 5-min as hourly) · Show as table / Show as
    chart (`tbl`, pushed, so Back returns; replaces the chart in place; All years tables its years; the table
    also has a visible **Show as chart** button above it, right-aligned, which returns focus to the heading;
    partials/charts/table.html, so Ag tools' tables have it too) · Custom
    dates… (the `dates` modal sheet, `partials/sheets/dates.html`: `dateRange` over `from`/`to`, install date …
    today; a valid range applies at once) · Share this chart (`shareView`) · Previous / Next variable.
  - **Rose view (Wind direction only;** `wd=rose`, `core/variables/rose`, `partials/charts/rose.html`,
    `ui/charts/variableRose.ts`): a **View** row (Time series | Rose, quiet chips like the Interval row) sits
    between the range chips and the Interval row; a press pushes the history entry (like Show as table). The rose
    replaces the time series in its card under a title in the Now card's style ("Wind, Oct 1 – Oct 8"; "Wind, last
    24 hours" for 24 h): the one rose builder (`windRoseLargeChart`, sharing `windRoseChart`'s option: 16 compass
    points, stacked speed bins in batlow slow → fast, the radius in percent of every reading (calm included) so
    roses of any window or interval share a unit, an item tooltip with the share and its count). On a card
    560 px wide and up the key is a column at the right and the rose fills a 30 rem canvas (the height under the
    header on a short screen); narrower (a phone) the rose spans the card and the canvas is as tall as it is wide
    plus 5.5 rem for the key's rows under it (a container query). It follows the range chips and Custom dates (24 h:
    the 24 hours up to the newest reading); **All years** is off beside it (aria-disabled, "All years is a time
    series only; the rose shows one date window." under the chips; a press does nothing, so the view never
    changes under the user). The Interval row shows what the rose draws: Auto (hourly) · 5-min / 15-min (up to
    7 days) · Hourly, and Daily off ("The rose uses hourly or 5-minute readings"). **Calm** readings (under 1 mph,
    `CALM_MPH`) are counted, not drawn (their direction means nothing); all calm draws a note instead. The
    **stats card** under the chips: Most often from ("SE · 22%"), Calm, Average speed (calm included), Readings,
    two by two on phones. ⋯: Show as table puts the rose's table in its place (16 directions, N first, one column
    per bin with its share, then Share; not paged); its Show as chart returns to the rose; Download data prefills wind direction
    and wind speed for the window at the rose's interval (5-min as hourly); Share keeps `wd=rose`. The rose has
    its own request (wind speed + direction, `rm_na`; live while the window reaches today) and announces each new
    window in the live region ("Wind rose updated: Bozeman, Wind, Oct 1 – Oct 8, 180 hourly readings, most often
    from SE · 22%."); the chart host renders its sr-only table twin. AgriMet stations get the same view.
  - **Swipe:** on touch, a sideways swipe on the page (`ui/layout/swipe.ts`, `core/swipe.ts`: ≥ 60 px and
    twice as sideways as vertical) opens the previous or next variable in list order; the page is
    `touch-action: pan-y pinch-zoom`, so vertical scrolling is untouched. ⋯ → Previous / Next is its keyboard twin.
- **Compare** (`partials/charts/compare.html`, `ui/charts/compare.ts` + `compareControls.ts`): back · "Compare
  variables" · Download data (`ui/charts/compareDownload.ts`: the sheet prefilled with the selected variables the
  station reports, `compareElements`, the dates and the interval, 5-min as hourly; no normals), then the stacked chart in a flat card with its options (dates, period of record, aggregation,
  normals, variable chips) in an "Options" disclosure, beside the plot on desktop and closed above it on phones.
  It reads `agg` absent as hourly (`latestAgg`), as the old Latest tab did.
- **Labels:** tooltips, table headers and y-axis titles use the plain name and unit (`plainSeries` in
  `core/charts/latestTimeseries.ts`: "Wind: 4.1 mph", "Soil moisture at 2 in (%)"; `axisTitle`: "Air
  temperature (°F)"), at each variable's table precision in tables (`LABELS[v].digits.table`). The ECharts
  series names stay the API ones: the fidelity harness pairs traces by them (and panels by their first
  series) against web/.
- **History:** every list → page and page → page change is a `pushState` (`navigate(…, { drillDown: true })`),
  and so are Show as table / chart; range and interval chips, dates and options replace the entry. The Charts
  tab inside Charts returns to the list (pushed); leaving Charts drops `v`, `tbl` and `cmp` (`sectionNavPatch`).
- **Focus:** a drill-down moves focus to the new page's heading (`#charts-list-title`, `#var-title`,
  `#ag-chart-title`, `#charts-compare-title`; ⋯ → Previous / Next too), so it never falls to `<body>`; chips
  keep focus.

### Charts on touch

`ChartContext.touch` (`(hover: none) and (pointer: coarse)`, set by the chart host) changes every chart:
- the `inside` dataZoom is `disabled`: it still holds the window, but a swipe over a chart scrolls the
  page (no drag-pan, no pinch); range presets, date fields and the slider (tablet) zoom instead;
- tooltips open on a **tap** and close on a tap outside the chart (host), compact (12 px);
- on compact screens the tooltip is **pinned under the chart** at full width (Compare: under the tapped
  panel), so it never covers the data;
- chart height on phones: the variable chart `min(60dvh, 420px)`; Compare ~160 px per panel, about three
  per screen, and the page scrolls past the stack.

### Chart style

Every chart draws the same way at every range and interval. The rules live in one pure module,
`core/charts/style.ts` (tested in `style.test.ts`), and every builder uses them: the variable page, Compare,
All years, every Ag tool, the Download preview and the Now strip.

- **Lines:** one width, `LINE_WIDTH` 1.5 px (reference lines under data, such as the normals' edges and the
  feels-like index, `REF_WIDTH` 1 px; the current year in All years is the one highlight, `ANNUAL_CURRENT`).
  Straight segments (no smoothing), no symbols (the Now strip's "now" dot is the one last-point marker, and
  today's partial daily point the one hollow ring, below), `sampling: 'lttb'` over 2,000 points (LTTB keeps the gap nulls).
- **Gaps are breaks:** a step longer than 1.5 × the expected interval gets a null midway, and lines never
  connect nulls (`points(xs, ys, stepMs(interval))`). The interval is known: hourly 1 h, daily 1 day, monthly
  31 days, day of year 1; 5-min is the station's own logging interval (the median step, 5 min, or 15 at some
  AgriMet stations). Models carry one value per API row; only the chart inserts the nulls.
- **Accumulations** (precipitation, reference ET) are **bars at every interval** (5-min, hourly, daily,
  monthly): a bar is "this much fell in this step"; a line between steps would misstate it. Bars keep
  1–18 px. All years draws a total as its running sum, a line.
- **The daily band** (the Daily interval's low–high) is one style, `bandSeries`: the line's own color at
  `DAILY_RANGE` alpha, no outline, under its mean line. The gridMET normals band and the GDD projection range
  use the same series with their palette roles.
- **Today, so far** (Daily interval, `core/latest` `partialDay`): today's row is kept but marked as the day in
  progress: a hollow ring (surface fill, the line's color) on its point, or a lighter bar outlined in the full
  color; the key adds "Today (so far)", the tooltip header reads "Today (so far), <date>" and the table's date
  "2026-10-08 (so far)". The stats card leaves it out of what averages whole days (Average, Prevailing, and Low /
  High of daily means without a band) and keeps it where it is real (Total so far; the band's Low / High, true readings).
- **Keys** (`core/charts/keys.ts`): one style for every station chart and the years charts (All years, Ag
  Annual): a row of swatches (a 14 px line, a block or a glyph such as ● for dots) with `--text-secondary`
  labels at the top left of the plot, drawn as graphics, wrapping onto more rows when long (the plot moves down).
  The current year leads the years' key and is its one strong entry: a 3 px swatch and a bold `--text-primary`
  label. Ag tools keep their bottom legends (`agLegend`).
- **Every data line is solid.** Depths and sensors are told apart by color (and in the key, tooltip and
  table by name), never by dash. Dashes stay only for what is not a reading: the strip's NWS forecast, the
  normals median, SWP's bounds (dotted).
- **Soil depths:** shallow → deep, each in `depthColor` (a depth keeps its color whatever else is drawn):
  Crameri **roma**, red-brown shallow → blue deep, spaced as far apart as 3:1 allows (light uses roma's two
  ends: its pale middle is under 3:1 on white). A panel's several sensors (heights, wells) take the same
  steps (`sensorColor`). One line width.
- **Bars** for the totals per interval (rain, reference ET: an amount over the hour or day, summed in the
  stats) and for rain rate (the interval's peak, drawn like the rain beside it); every other variable is a line.
- **Past years** (All years, Annual; `yearColors`): the current year in the text color at width 3, last year and
  the year before in their own batlow colors, older years grey and fainter with age, so the newest stand out.
  Reference ET bars are BrBG teal (`ETR`), apart from the Blues rain bars.
- **Y axis, by variable family** (`axisFamily`, `yBounds`): *zero* (precipitation, ETr, wind and gusts,
  solar radiation, snow depth) runs from 0 to the max + 2 %, never under a small floor (0.05 in of rain, 0.01 in of ETr, 5 mph,
  100 W/m², 1 in) so a calm or dry window is not drawn as a full-height wiggle; *fixed* is relative humidity
  0–100 % and wind direction 0–360° (soil saturation 0–100 % too); *free* (temperature, pressure, soil
  moisture and temperature, VPD …) is the data ± 2 %, never pulled to zero, but it stops at 0 for a never-negative variable (soil moisture, EC, pressure, VPD) whose data does. Every axis is rounded out to a
  nice step (1, 2, 2.5 or 5 × 10ⁿ): of the steps giving 4–7 intervals, the one with the least padding (−15–100 °F is −20–120 by 20), over everything the panel draws (band and normals included).
- **X axis:** spans exactly what is plotted: the requested window on the variable page and Compare (whole
  local days; 24 h zooms to the last 24 hours; a window reaching today ends at the next whole hour, never at
  tonight's midnight, except on Daily, where today's slot holds its partial point: `core/latest` `untilNow`), else the first to the last point, plus half a step each side
  where bars are drawn so the end bars are whole.
- **Zoom slider:** wide screens only (phones zoom with the range chips and date fields), and only where it adds
  something: a plotted extent over 2 days and at least 30 points (`showsSlider`: not 24 h, not a short daily
  window, never the Now strip). 18 px tall, 8 px above the canvas edge or the legend, under the x labels
  (`bottomLayout`); it starts at the whole extent and its track is that extent. Its background trace is one
  sensible series, a hidden first line on its own hidden y axis (`zoomTrace`): the variable's main line; on
  Daily the mean (which the band surrounds); the shallowest soil depth; for an accumulation its running total;
  Compare's first panel by the same rule; ETr and GDD their cumulative; feels like and livestock risk the
  index line; SWP the shallowest depth as −log10 bar (wet up, as its axis); the soil profile its shallowest
  row. It is drawn in the theme's tokens (`echartsTheme`: `--text-secondary` over `--border`, and
  `--text-primary` inside the window). All years has no slider: a calendar year is the whole axis.
- **Animation:** the first draw only (`animates`), never under reduced motion; a range, interval, data, theme or
  resize redraw is instant (the chart host).
## Ag tools (inside Charts)

An Ag tool is a Charts entry: `#charts&v=<tool>` (`v` is an Ag tool id, `core/params/ag` `AG_TOOL_IDS`;
`chartsMode` → `'ag'`), in the chart page frame (`partials/ag/index.html`, `ui/ag/agTab.ts`): back · the tool's
plain name · ⋯ (Download data prefilled through `fromChart` + `agToolElements`, Show as table / chart, Share
this chart, About this tool) · the station · **option chips** · the chart card · a stats card where it means
something (`core/ag/view/stats.ts`: Reference ET's total, feels-like and livestock-risk low and high, GDD so far
and the stage reached).

- **Option chips** (`partials/ag/options.html`, `ui/ag/agOptions.ts`): one `.dash-chip` per option the tool has
  (`optionChips` in `core/ag/view/summary.ts`), naming its value: GDD `Wheat` · `32–70 °F` · `Since Oct 2, 2025`
  · `Projected to Oct 31`; ETr, Feels like, SWP, saturation `Daily` · dates; Livestock adds `Adult`; soil
  profile its variable; Annual its element. Each chip opens a **popover** (`x-data="popover"`) holding the
  existing control: crop chips, the cutoff `rangeSlider` (with its reset and note), `dateRange`, the
  projection and comparison selects, the interval and livestock radios, the soil chips. A chip choice (crop,
  soil) applies and closes; the rest apply as they change and stay open until Esc, a press outside or Tab
  away. Chips wrap; on phones the popover docks at the bottom like a small sheet.
- **Station:** from the header's picker; there is no station control on the page. With no station, or for an
  SWP tool at a station without SWP sensors (`chartState` `'not-here'`), the card names why ("Crow Agency has no
  soil water potential sensors, so this tool does not apply there.") with a button that opens the picker,
  and the option chips are hidden (`showsOptions`).
- **Reference ET** is also the observed `etr` variable (one id, one page): its page adds an **All years** chip
  under the chart, as the variable page's range chips are, apart from the option chips (`view=history`, the
  variable page's history of the derived ETr; `partials/ag/history-chip.html`) and ⋯ → Previous / Next in the variable
  list (plus the swipe). Annual comparison (`v=annual`) still renders for old links, but is not listed.
- **Navigation:** a list row is a real link; a plain click opens the tool with `pushState` (`chartPatch` →
  `variablePatch`: the tool's options reset, chart view) and focuses its heading.
- **Notes** (the NDAWN cutoff switch, the projection's sources, partial coverage, …) fold into one ⓘ
  toggletip in the chart card's top-right corner, over the chart's empty top margin (the chart moves down
  16 px to clear it), so they never add a row (`partials/ag/status.html`; the button names the count,
  "Notes about this chart (2)").
- **Legends** (`core/charts/agLegend.ts`): a plain legend that wraps onto more rows (the plot rises to make
  room), never a pager. Sentence-case names ("No stress", "Mild (cold)", "Wind chill"; title
  "Livestock risk (adult)"); on compact screens short names (GDD: Daily · Cumulative · Range · Forecast ·
  Normals; Reference ET: Cumulative) and no title. Series keep their names (fidelity matches them).
- **GDD stage lines:** labelled in a gutter right of the plot (the cumulative axis moves past it), never on
  the bars; where the longest label would take over a quarter of the chart (phones, tablets) the lines go
  unlabelled and the tooltip, table and stats card name the stage (`stageGutter`).
- **Charts:** 540 px tall; on compact screens (≤ 640 px wide or ≤ 560 px tall, so a landscape phone too)
  `min(60dvh, 420px)`. On touch they follow "Charts on touch" above.
  Every Ag number, the `.ag-chart-card` and its `data-testid`s are unchanged (fidelity `ag` / `ag-api`).

Screenshots (phase B, in the session scratchpad `rd-charts/`): `<390|1440>-<light|dark|high-contrast>-<list|var|var1y|vartable|varall|varmenu|vardates|gdd|gddcrop|etr|swpcrow|compare>.png`.

## Download (a sheet)

The Download sheet (`partials/sheets/download.html`) is open while `dl=1`: from a chart's Download data button
(`partials/charts/download-button.html`, in the header before the ⋯; icon-only on compact screens) or ⋯ item
(prefilled by `core/downloader/fromChart`, then `openSheet('download', opener)`), from the Charts list's Data card
(empty), from About's (and the dashboard's) Download data row (every variable the station offers selected:
`core/downloader/view` `allElements`; the row waits for the element list), from an old `#download` / `#downloader` link, or any URL with
`dl=1`. Closing (×, Esc, the scrim, a drag down on phones) clears `dl` and returns focus to the opener (to
`<main>` when the URL opened it); once it has slid away it also clears the prefill keys (`els`, `dl_from`,
`dl_to`, `period`: `PREFILL_RESET`, core/downloader/fromChart), whether a chart or an old link wrote them. It is a bottom sheet on phones and a centred panel (34 rem) from 641 px;
its body scrolls on its own. Every value comes from the URL's existing keys, so whatever opened it (a chart's
⋯ menu writing `els`, `dl_from`, `dl_to`, `period`), the form shows that. A URL with `dl=1` over a variable page, Ag tool or Compare
that carries none of those keys (`?s=acebozem&v=air_temp&dl=1#charts`) is prefilled from that chart as ⋯ would
(`prefillsFromChart`); an old `#downloader` link keeps exactly what it carries.

Inside is one short form (`partials/downloader/index.html`, logic in `core/downloader/form.ts`), one column at
every width, flat on the sheet's surface:

| Row | Value (right) | Expands to (the existing control) | URL key |
|---|---|---|---|
| Variables | up to two names, then "+ N more" | chips for the selection, "+ Add variables" (the grouped checklist with a filter), "Show uncommon variables" | `els`, `pub` |
| Dates | "Sep 1 – Sep 30, 2026" | start/end date inputs bounded by the install date and today, the install-date notes | `dl_from`, `dl_to` |
| Interval | Hourly · Daily · Monthly | a segmented control; Monthly adds its note | `period` |
| Quality | Quality-controlled · Provisional (basic checks) · Unchecked | one option per line, with the level's description | `qc` (2 · 1 · 0) |
| Station | "Bozeman (acebozem)" | not a button: the header's station picker changes it | `s` |

- **Rows:** a label on the left, the value on the right (ellipsized), a chevron. Each is a button in an `<h3>`
  (`aria-expanded`, `aria-controls` its `role="region"` panel). Tapping one expands it in place and closes
  any other (`openRow`, view state, not in the URL). All start closed.
- **One button** under the rows, full width (`.dl-btn-primary`), with one line under it saying why it cannot
  act (`aria-describedby`): "Pick a station in the header first.", "Pick at least one variable.", the date
  error, "Fix the dates.", or "No data for this selection. …". It reads **Preview** until the current inputs
  have a result, then **Download CSV · N rows**; changing any input makes it Preview again. A large hourly
  range (> 1 year) arms "Confirm large request" first. It is never natively `disabled` but `aria-disabled`
  (clicks do nothing), so it keeps focus as its label changes; `data-testid` follows its job (`dl-run`, then
  `dl-download`).
- **Why two clicks, not one:** the CSV is saved by clicking a blob link, which browsers tie to a user
  gesture. The fetch can take longer than the gesture lasts (about 5 s in Chrome), and Safari and Chrome's
  repeated-download guard block or prompt for downloads started without one. Saving on the second click keeps
  every download inside a click, and the row count is known before the user commits.
- **After Preview:** the preview chart (the existing one) appears under the button; the live region says
  "Request finished: N rows, M columns. Download CSV is ready."; focus stays on the button.
- **Notices** under the rows, always visible: SWP variables dropped at a non-SWP station, variables that
  failed to load (Retry), the large-hourly warning.
- **No funding line:** the legacy BLM award footer (DL-020) was removed on 2026-11-24.
- **Touch:** rows and the button are ≥ 48 px; inputs 16 px (controls.css); checklist rows 44 px; the
  checklist grows with the sheet body instead of scrolling inside its panel. Fits 390 × 844 with no sideways
  scroll.

## About

Details that stay reachable but not front and center (`partials/about/*`, `ui/about/*`, models in
`core/about`; styles `src/styles/about.css`). One column on phones; from tablet up two: details + map |
rows + notes. Flat `.dash-card` surfaces; no visible card titles except "About the data" (each section has
an sr-only heading).

| Slot | Content | Data |
|---|---|---|
| Details | Station (name, id in mono), Network, Location (county · coordinates), Elevation (ft and m), Record (install date – "today", or the newest report's date; "Since …" until `/latest` answers): `core/about/details.ts`. Then a **Station one-pager (PDF)** row when one is listed. This is where the old "network · county · elevation" meta line lives now. | `/stations`, `/latest`, one-pagers.json |
| Map | `locatorMap` (ui/map/presets) in a flat frame with the card radius: the station map framed on the station and its nearest neighbour (`locatorFrame`) at zoom 7–8 (`locatorZoom`: never closer than the former fixed zoom 8, at most one level further out), legend collapsed, **cooperative gestures** (one finger and a plain wheel scroll the page; two fingers or Ctrl/⌘ move the map) | `/stations` |
| Rows | **All current readings · N** (N readings now, Observed not counted), **Sensor changes · latest date** and **Download data · CSV** (the Download sheet with every variable selected; disabled until the element list is in): `<button class="about-row" aria-haspopup="dialog">`, each opening a modal sheet | as the sheets |
| About the data | QC level 2, provisional data (the corrected wording), time and units; links to the API docs and this station's requests (`core/about/apiLinks.ts`) | — |

**Sheets** (`partials/sheets/about-readings.html`, `about-history.html`; the modal sheet primitive, `--sheet-w`
34 rem): content mounts only while open, and scrolls inside `.about-scroll`, a focusable `role="region"`
with a label (the sheet body itself does not scroll, so the table head stays put).
- **All current readings** (`ui/about/readings.ts`): the readings table, plain labels from
  `core/variables/labels.ts` with depths ("Soil moisture at 4 in"), values with units at table precision
  ("57.0 °F"; wind direction as "ESE (111.6 deg)"; **Feels like** by the NWS method), `core/about/readings.ts`.
  For HydroMet, the precipitation totals ("Last 7 days", "Year to date"). Each row header carries its API column in
  `data-col` (the fidelity harness keys rows by it).
- **Sensor changes** (`ui/about/history.ts`): installs and removals by day, newest first, with what each sensor measures in plain words ("Soil moisture at 2 in")
  (`core/about/sensorHistory`), from `/config/{station}/` (the response Compare's overlays use).

**The readings sheet is shared with Now:** the sheets live in the shell (partials/sheets/), so Now's
"All readings" opens the same sheet in place with `openSheet('about-readings', row)`; closing it returns
focus to that row. Leaving About or Now closes the sheets they opened. Every fetch is in `ui/station/resources.ts`, shared with Now.

## Components (`src/ui/layout/`; kit candidates, see KIT-NOTES.md)

Each is framework-free CSS on kit tokens plus a small vanilla `init…({…})`; the Alpine wrappers
(`ui/picker/stationPicker.ts`, `ui/shell/sections.ts`, `ui/shell/menu.ts`, `ui/shell/sheet.ts`,
`ui/shell/navigate.ts`) only connect them to the stores.

- **`.dash-card`** — the one in-flow surface, flat: `--bg-surface`, radius `--card-radius` (16 px),
  `--card-shadow` (two short layers tinted by the kit `--scrim`, lighter than `--shadow`), no border except in
  high contrast (dark: a hairline); `--card-pad` (16 px; 14 px compact; "Visual language"), `.dash-card-title` (sm, 600, `--text-secondary`).
  A card may be an `<a>` (tiles): hover fill, kit focus ring. `.mco-panel` stays for glass over maps.
- **Menu** (`menu.ts`/`.css`; Alpine `x-data="menu"`) — the ⋯ menu button. Markup:
  `<div class="dash-menu" x-data="menu">` holding `<button class="dash-icon-btn" data-menu-button
  aria-label="…">` and `<div class="dash-menu-panel" id="…" role="menu" aria-label="…" hidden>` with
  `role="menuitem"` items (`.dash-menu-item`; `.dash-menu-state` for a value on the right; `<hr
  class="dash-menu-sep">`). Focus moves to the first item on open (ArrowUp on the button: the last); arrows,
  Home/End move; Esc closes and returns focus to the button; Tab, a press outside or focus leaving closes.
  Choosing an item closes the menu before its handler runs (focus on the button), unless the item has
  `data-keep-open`. Panel at `--z-flyout`, right-aligned under the button.
- **Modal sheet** (`.dash-sheet--modal` on the bottom sheet below; Alpine `x-data="sheet({ id, urlKey? })"`) —
  a task surface over everything: a bottom sheet on phones, a centred panel (`--sheet-w`) from 641 px; the
  page behind is `inert`, Esc / × / scrim close, focus moves in (`[data-autofocus]`, else the first control)
  and returns to the opener. Open or close from code with `openSheet(id, opener)` / `closeSheet(id)`
  (`ui/shell/sheet.ts`); with `urlKey` the URL key is the open state. Content inside `<template
  x-if="isOpen">` mounts only while open and unmounts after the close slide (at once under reduced motion). Each sheet has a sibling scrim `#<id>-scrim`.
- **Pill chips** (`card.css`) — `<button class="dash-chip" aria-pressed>`: a raised pill; pressed is filled
  with high contrast (`--text-primary` fill, `--bg-deep` text) for the active range. `.dash-chip--quiet` for
  the interval row: pressed is the accent tint with `--accent-line` text (at least 5.1:1 in every theme: 5.1 light on `--bg-deep`, 5.8 dark, 10.6 high contrast; axe checks it on `variable` and `variable-daily`). `aria-pressed` alone drives the style.
- **Display numerals** — the kit's `.mco-num-display` (0.10.0): Outfit, `tabular-nums`, semibold, for readings
  at ≥ 1.75 rem (hero, tiles); `card.css` holds their sizes, and the hero keeps its light 300 weight. Space Mono
  stays for tables, ids, timestamps and axes (mco-web-style#36).
- **Plain labels** (`core/variables/labels.ts`, not a layout primitive but used by every surface) — `LABELS[v]`
  (name, unit, `digits.display` / `digits.table`, an optional `sub`), `plainName(v, fallback)`,
  `formatReading(v, value, 'display' | 'table')` ("54 °F", "8%", "0.05 in"), `compassWord(deg)` ("SSE").
- **Popover** (`popover.ts`/`.css`; Alpine `x-data="popover"`) — a chip or button (`[data-popover-button]`,
  `aria-expanded`, `aria-controls`, `aria-haspopup="dialog"`) toggles a non-modal `role="dialog"` panel with a
  label (`.dash-popover-panel`, `--z-flyout`, under the button; docked at the bottom on phones). Opening moves
  focus to its first control; Esc closes and returns focus to the button; a press outside, or focus leaving,
  closes. `closePopover()` closes it from a control inside (after a single choice). The Ag option chips use it.
- **Swipe** (`swipe.ts`) — `initSwipe({ el, onStep })`: a touch pointer's sideways travel past
  `core/swipe#swipeStep`'s threshold calls `onStep(−1 | 1)`; mouse and pen never swipe; gestures starting in a
  `[data-no-swipe]` element (chip rows, tables) are ignored. The chart pages use it for Previous / Next.
- **Bottom sheet** (`sheet.ts`/`.css`) — peek/full, drag on the handle (up = full, down = peek, then
  close), Enter/Space on the handle toggles, Esc closes, focus moves in and returns to the opener, the
  rest of the page is `inert`, the body scrolls with `overscroll-behavior: contain`. Sits on the tab bar.
- **Drawer** (`drawer.ts`/`.css`) — inline (in the flex row, margin slide, content reflows, not modal)
  or overlay (fixed, scrim, modal). Closed = `visibility: hidden` + `inert`. Esc, focus in/out as the sheet.
- **Focus scope** (`focusScope.ts`) — the shared focus-in / inert / Esc / focus-return logic. Esc is heard on
  the document: inside the panel, or anywhere while modal with focus lost to `<body>` (Safari does not focus a
  clicked button, so a click in the panel can leave focus there).
- **Section nav** (`sectionNav.ts`/`.css`) — the tab bar (three items on a solid `--bg-surface`, icon + label,
  ≥ 56 px, safe-area padding; the current one has a pill behind its icon and a bold label) and the header's
  segmented control (a `--bg-raised` track; the current one a raised `--bg-surface` pill, bold), `aria-current`.
- **Skeletons** (`skeleton.css`) — `.dash-skel` + `--line`, `--value`, `--spark`, `--media`,
  `--chart`, `--table`; token shimmer, static under reduced motion, `aria-hidden`.
- **Badge** (`card.css`) — `.dash-badge`, `.dash-badge--warn` (heavier border + icon; never colour alone).
- **Toggletip** (`toggletip.ts`/`.css`) — an ⓘ button (`.mco-btn-info`, 24 px; the kit's 40 px on touch), or a text button (Now's "Provisional"), that
  shows a short note below it on click or tap: `aria-expanded` + `aria-controls`, the note right after the
  button in the DOM; Esc or a press outside closes it. The Alpine wrapper is `ui/shell/toggletip.ts`.
- **Sparkline** (`core/charts/sparkline.ts` → SVG, `.dash-spark`) — a line (or bars for precipitation) in
  `--accent-line`; decorative (`aria-hidden`) with an `.sr-only` sentence giving the 48 h range. SVG, not
  ECharts: eight per page, no library wait, and a swipe over one always scrolls the page.

## Motion

- **Section changes:** a same-document View Transition (`ui/layout/transition.ts`) where supported:
  only the section region (`view-transition-name: dash-section`) cross-fades with a 12 px slide, 180 ms,
  kit easing; forward/back follows the section order. The header and tab bar stay still.
- **No shared element:** a tapped tile or row does not morph into the heading; the section slide is enough.
- **Drawer and sheet:** 220 ms slides (`.enter`/`.leaving`, margin or transform). The state restored on
  page load does not animate.
- **Reduced motion:** no view transition (`MCO.reducedMotion()` checked at call time), static skeletons,
  instant drawer/sheet, plus the kit's blanket clamp. Charts animate only their first draw (chart host).

## Type scale (`ui/layout/type.css`)

| Token | rem | Use |
|---|---|---|
| `--dash-fs-xs` | 0.75 | labels, captions, badges, tab-bar labels |
| `--dash-fs-sm` | 0.875 | card text, secondary lines, section links |
| `--dash-fs-md` | 1 | body, **inputs on touch** (≥ 16 px stops iOS zoom) |
| `--dash-fs-lg` | 1.25 | section titles |
| `--dash-fs-xl` | 1.75 | tile values, station name |
| `--dash-fs-2xl` | 2.5 | the hero value |

New CSS uses only these; ag.css, downloader.css and charts.css are on them. `now-cards.css` (the wind rose
pane and photo dialog carried over from the Latest cards) still uses older sizes.

## Accessibility notes

- Every new surface is in the axe matrix (`scripts/verify/axe.mjs`: `now`, `header-menu`, `photo-dialog`, `about`,
  `about-readings`, `about-history` (each sheet open), `landing` (the no-station landing, its map drawn),
  `picker-open` (the map revealed),
  `charts-list`, `variable` + `-menu` + `-history` + `-table` + `-daily` (the band) + `-rose` + `-rose-table`, `dates-sheet`, `compare`,
  `legacy-ag`, four Ag tools, the GDD crop and cutoff popovers, the Reference ET ⋯ menu, `download-variables`,
  `download-dates`, `downloader` (after Preview), `help-dialog`) × 3 themes × 1440/390.
  `keyboard.mjs` walks the header and its ⋯ menu (Help, Theme), the landing's search (a place, a station) and
  its map's table twin, the picker, the Download sheet and its form, tab bar,
  photo dialog, About's two sheets (and Now's "All readings" opening the readings sheet), the variable page (⋯ Show
  as table / Previous / Next / Custom dates, range and interval chips; Wind direction's Time series | Rose and back, the
  rose's table, Show as chart and Download; AgriMet's 15-min chip and Now rose), Download prefilled from ⋯, Ag option chips
  (Enter opens, a pick applies, Esc returns focus) and the legacy links; `layout.mjs` checks touch swipes over
  charts (vertical scrolls, sideways walks the list),
  sideways scroll at 390 (the rose and its table too; the rose spans the card), the fold, the one-row header, the solid tab bar, the sheet's fit and reduced motion.
- Charts: a chart as a table is a real `<table>` (caption, scoped headers) in a focusable, labelled scroll
  region; range and interval chips are `aria-pressed` buttons in labelled groups; option chips name their option
  ("Crop: Wheat"); stats are a `<dl>`.
- Touch targets ≥ 40 px under `(hover: none)`; the tab bar is 56 px.
- Status is text: "No report for over 2 hours", "Feels like 41° · Wind chill"; the Provisional text button opens its note (`aria-expanded`).
- The picker is a labelled `role="dialog"` only when it is modal (phone panel, overlay drawer), without
  `aria-modal`: the header stays live, so a screen reader must be able to reach it (the station button names the
  picker with `aria-controls` and `aria-expanded`); the content and the tab bar are `inert`. The inline
  drawer is a plain landmark beside the content. The header is never inert: over a modal picker, using it (a tap,
  or Tab into it) closes the picker first; the station button toggles it.

## Controls and dialogs (UX audit, 2026-10-07)

- One control height, `--ctl-h` on `:root` (`ui/controls/controls.css`): 34 px, 40 px on touch. Fields, selects,
  date fields and `.ctl-seg` buttons use it, so controls side by side match. The photo dialog raises it to 44 px on
  touch (its × and Download are 44); the Download rows use 40 px with 16 px text.
- Selects draw their own chevron and date fields their own calendar icon (token gradients), so Safari and Chrome
  look the same; Chrome's own picker icon stays on top, invisible, so clicking it still opens the picker.
- The page `color-scheme` follows the theme (`styles/app.css`), so checkboxes and native popups are dark in dark
  and high contrast.
- Dialogs (kit `<dialog>`s and modal sheets) focus their heading on open. Scrollers in sheets and long dialogs fade
  their bottom edge while there is more below (`ui/layout/scrollFade`, `data-scroll-more`).
- Menus scroll when taller than the room below them. Popovers dock as bottom sheets only on narrow screens
  (≤ 640 px).
- The station picker's drawer placeholder is "Station, town or ZIP"; search results show a station's network.
