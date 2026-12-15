/**
 * The one ECharts host. `ChartHost` owns everything stateful about a chart:
 * lazy ECharts load, init, kit theme (re-read on the kit's `mco:themechange`), resize,
 * reduced motion, touch mode (tap tooltips, hidden on a tap outside), zoom in
 * wall-clock ms both ways, the `.sr-only` table twin, dispose. Components use the `chart` Alpine wrapper (usage: core/charts/README.md).
 */
import Alpine from 'alpinejs'
import type { ECharts } from 'echarts'
import { fitAxisNames } from '../../core/charts/axes'
import { animates } from '../../core/charts/style'
import { echartsTheme, readChartTheme } from '../../core/charts/theme'
import type { ChartBuilder, ChartContext, ChartTable, ChartTheme } from '../../core/charts/types'
import { type Range, type ViewState, carryState, categoryMs, fromAxisRange, sameRange, toAxisRange } from '../../core/charts/zoom'
import { THEME_EVENT, isTheme } from '../../core/theme'
import { units } from '../../core/units'
import { component } from '../component'

export interface ChartOptions<M> {
  /** Pure builder from core/charts. */
  builder: ChartBuilder<M>
  /** Its `…Table` twin; rendered as an `.sr-only` table after every render. */
  table?: (model: M) => ChartTable
  /** Accessible name of the chart (canvas `aria-label`); a function is read again at every draw (a chart that outlives its inputs, e.g. the dashboard's stacks). */
  label: string | (() => string)
  /** Called with the visible x range (wall-clock ms) 250 ms after the user stops zooming. */
  onZoom?: (fromMs: number, toMs: number) => void
  /** Charts sharing a group move together: one crosshair and tooltip position, one zoom (echarts.connect; the dashboard's stacks). */
  group?: string
}

export interface ChartBindings<M> extends ChartOptions<M> {
  /** Model getter; null/undefined clears the chart. Read inside an Alpine effect, so it re-renders when its inputs change. */
  model: () => M | null | undefined
  /**
   * Optional x range (wall-clock ms), e.g. from the URL. Applied in its own effect (never re-renders)
   * and after each model render; a range equal to the current window is ignored, so echoing
   * `onZoom` back through the URL does not loop.
   */
  range?: () => Range | null | undefined
}

const ZOOM_DEBOUNCE_MS = 250

let lib: Promise<typeof import('./echarts')> | null = null
const loadECharts = () => (lib ??= import('./echarts'))

const root = () => document.documentElement
const currentTheme = (): ChartTheme['name'] => {
  const t = typeof MCO !== 'undefined' ? MCO.getTheme() : root().dataset.theme
  return isTheme(t) ? t : 'dark'
}
const reducedMotion = () =>
  typeof MCO !== 'undefined' ? MCO.reducedMotion() : matchMedia('(prefers-reduced-motion: reduce)').matches
const isCompact = () => (typeof MCO !== 'undefined' ? MCO.viewport.isCompact() : matchMedia('(max-width: 640px)').matches)
const isTouch = () => matchMedia('(hover: none) and (pointer: coarse)').matches

/** One chart in `el`: a canvas div plus the sr-only table twin. */
export class ChartHost<M> {
  private canvas: HTMLDivElement
  private tableEl: HTMLTableElement
  private chart: ECharts | null = null
  private model: M | null = null
  private theme: ChartTheme
  private width = 0
  private height = 0
  private zoomTimer = 0
  private disposed = false
  /** A model has been drawn: later draws (range, interval, data, theme, resize) never animate. */
  private drawn = false
  private silentZoom = false
  /** The pointer's y over the canvas (ChartContext `pointerY`), null when it is not over it. */
  private pointerY: number | null = null
  /** Wall-clock ms per category when the x axis is categorical (heatmaps), else null. */
  private cats: number[] | null = null
  /** Last requested range (wall-clock ms), re-applied after model renders. */
  private range: Range | null = null
  private ro: ResizeObserver
  /** A render arrived while the canvas had no size; onResize draws it. */
  private pending = false
  private opts: ChartOptions<M>
  private el: HTMLElement

  constructor(el: HTMLElement, opts: ChartOptions<M>) {
    this.el = el
    this.opts = opts
    this.theme = this.readTheme(currentTheme())
    this.canvas = document.createElement('div')
    this.canvas.className = 'chart-canvas'
    this.canvas.setAttribute('role', 'img')
    this.canvas.setAttribute('aria-label', this.label())
    // The wrapper carries .sr-only: a <table> ignores height: 1px and would still add its full height to the page.
    const twin = document.createElement('div')
    twin.className = 'sr-only chart-table'
    this.tableEl = document.createElement('table')
    twin.append(this.tableEl)
    el.append(this.canvas, twin)
    // Capture phase on the ECharts host: runs before zrender's own listeners (on an inner element),
    // so a tooltip formatter reading ctx.pointerY sees this event's position, not the previous one.
    for (const type of ['pointermove', 'pointerdown', 'mousemove'] as const) this.canvas.addEventListener(type, this.onPointer, { capture: true, passive: true })
    // A mouse leaving forgets it; a finger's pointerleave comes right after it lifts, before the
    // tap's click shows the tooltip, so a tap keeps its position.
    this.canvas.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && (this.pointerY = null), { passive: true })
    document.addEventListener(THEME_EVENT, this.onTheme)
    document.addEventListener('pointerdown', this.onPointerDown, { passive: true })
    this.ro = new ResizeObserver(() => this.onResize())
    this.ro.observe(this.canvas)
    document.fonts?.ready.then(() => this.draw(true))
  }

  /**
   * Draw `model` (null clears), then apply the requested range. The first call loads ECharts.
   * While the canvas has no size (e.g. inside a hidden tab panel) the model is kept and drawn
   * by onResize once the element appears; initialising at 0×0 makes ECharts warn and mis-size.
   */
  async render(model: M | null): Promise<void> {
    this.model = model
    if (!this.hasSize()) {
      this.pending = true
      return
    }
    this.pending = false
    if (!this.chart) {
      await loadECharts()
      if (this.disposed) return
      if (!this.chart) await this.init()
      // The box may have changed (or been hidden) while ECharts loaded; a resize then found no instance.
      if (!this.hasSize()) {
        this.pending = true
        return
      }
      // (TS narrowed `this.chart` to null above; init() has just set it.)
      ;(this.chart as ECharts | null)?.resize()
    }
    this.draw(false)
    if (this.range) this.zoomTo(this.range[0], this.range[1])
    this.markZoom()
  }

  /** (Re)create the ECharts instance with the current theme. */
  private async init(): Promise<void> {
    const { echarts } = await loadECharts()
    // Two renders racing the first lazy load both get here; only the first creates the instance.
    if (this.chart || this.disposed) return
    this.chart = echarts.init(this.canvas, echartsTheme(this.theme))
    this.chart.on('datazoom', this.onZoomEvent)
    if (this.opts.group) {
      this.chart.group = this.opts.group
      echarts.connect(this.opts.group)
    }
  }

  /** Remember `r` and zoom to it now if the chart is drawn; null forgets it (the zoom stays). */
  setRange(r: Range | null): void {
    this.range = r
    if (r && this.chart && this.model != null) this.zoomTo(r[0], r[1])
  }

  /** Zoom the x axis to [fromMs, toMs] (wall-clock ms) without firing onZoom; no-op if already there. */
  zoomTo(fromMs: number, toMs: number): void {
    if (!this.chart || sameRange(this.visibleRange(), [fromMs, toMs])) return
    const [startValue, endValue] = toAxisRange([fromMs, toMs], this.cats)
    this.silentZoom = true
    this.chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue, endValue })
    this.silentZoom = false
    this.markZoom()
  }

  /** `data-zoom="fromMs,toMs"` on the host element: the visible window, for tests. */
  private markZoom(): void {
    const r = this.visibleRange()
    if (r) this.el.dataset.zoom = r.join(',')
  }

  /** The visible x range in wall-clock ms, or null before the first draw. */
  visibleRange(): Range | null {
    const dz = (this.chart?.getOption()?.dataZoom as { startValue?: number; endValue?: number }[] | undefined)?.[0]
    if (!dz || typeof dz.startValue !== 'number' || typeof dz.endValue !== 'number') return null
    return fromAxisRange([dz.startValue, dz.endValue], this.cats)
  }

  dispose(): void {
    this.disposed = true
    clearTimeout(this.zoomTimer)
    document.removeEventListener(THEME_EVENT, this.onTheme)
    document.removeEventListener('pointerdown', this.onPointerDown)
    this.ro.disconnect()
    this.chart?.dispose()
    this.chart = null
  }

  private readTheme(name: ChartTheme['name']): ChartTheme {
    const style = getComputedStyle(root())
    return readChartTheme(name, (v) => style.getPropertyValue(v))
  }

  private ctx(): ChartContext {
    return {
      theme: this.theme,
      width: this.canvas.clientWidth || 800,
      height: this.canvas.clientHeight || undefined,
      compact: isCompact(),
      touch: isTouch(),
      pointerY: () => this.pointerY,
    }
  }

  private onPointer = (e: MouseEvent): void => {
    this.pointerY = e.clientY - this.canvas.getBoundingClientRect().top
  }

  /** What a redraw keeps: legend toggles always, the zoom window only for same-data redraws. */
  private viewState(keepZoom: boolean): ViewState {
    const o = this.chart?.getOption() as { dataZoom?: { start?: number; end?: number }[]; legend?: { selected?: Record<string, boolean> }[] } | undefined
    const dz = o?.dataZoom?.[0]
    return {
      zoom: keepZoom && dz ? { start: dz.start, end: dz.end } : undefined,
      selected: o?.legend?.[0]?.selected,
    }
  }

  /**
   * Rebuild the option from the model; `keepZoom` = same data (theme, resize, fonts). `state` is
   * the view to keep, read before the instance is replaced (theme change).
   */
  private draw(keepZoom: boolean, state: ViewState = this.viewState(keepZoom)): void {
    const chart = this.chart
    if (!chart || this.disposed) return
    if (this.model == null) {
      chart.clear()
      this.cats = null
      this.renderTable(null)
      return
    }
    // A short canvas (landscape phone) drops y-axis titles that would not fit their plot.
    const option = fitAxisNames(carryState(this.opts.builder(this.model, this.ctx()), state), this.canvas.clientHeight)
    const reduced = reducedMotion()
    // Animate the first draw only (style `animates`): a range, interval, data, theme or resize redraw never replays it.
    option.animation = animates(!this.drawn, reduced)
    option.aria = { enabled: true, label: { description: `${this.label()}. The data is in the table that follows.` }, decal: { show: false } }
    if (reduced && option.tooltip && !Array.isArray(option.tooltip)) option.tooltip.transitionDuration = 0
    this.cats = categoryMs(option)
    chart.setOption(option, { notMerge: true })
    this.drawn = true
    this.width = this.canvas.clientWidth
    this.height = this.canvas.clientHeight
    this.markZoom()
    if (!keepZoom) this.renderTable(this.opts.table ? this.opts.table(this.model) : null)
  }

  private renderTable(t: ChartTable | null): void {
    this.tableEl.replaceChildren()
    if (!t) return
    const caption = this.tableEl.createCaption()
    caption.textContent = t.caption
    const head = this.tableEl.createTHead().insertRow()
    for (const c of t.columns) {
      const th = document.createElement('th')
      th.scope = 'col'
      th.textContent = c
      head.append(th)
    }
    const body = this.tableEl.createTBody()
    for (const r of t.rows) {
      const tr = body.insertRow()
      r.forEach((cell, i) => {
        const td = document.createElement(i === 0 ? 'th' : 'td')
        if (i === 0) (td as HTMLTableCellElement).scope = 'row'
        td.textContent = cell
        tr.append(td)
      })
    }
  }

  private onTheme = (e: Event): void => {
    const name = (e as CustomEvent<{ theme?: string }>).detail?.theme
    this.theme = this.readTheme(isTheme(name) ? name : currentTheme())
    if (!this.chart) return
    // A fresh instance per theme: chart.setTheme() re-applies the raw option, losing zoom and
    // legend toggles, and mis-drew a series on a dual-axis chart with one axis emptied.
    const state = this.viewState(true)
    this.chart.dispose()
    this.chart = null
    void this.init().then(() => this.draw(true, state))
  }

  private label(): string {
    const l = this.opts.label
    return typeof l === 'function' ? l() : l
  }

  private hasSize(): boolean {
    return this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0
  }

  private onResize(): void {
    // Hidden (display: none, e.g. a dashboard stack while a new station's variables load): keep the
    // instance at its last size. ECharts resized at 0×0 falls back to 100×100 and stays there.
    if (!this.hasSize()) return
    if (this.pending) {
      // The box may have changed while hidden; render() only sizes a new instance.
      this.chart?.resize()
      void this.render(this.model)
      return
    }
    if (!this.chart) return
    this.chart.resize()
    // Builders lay out some pieces in px (color bars, legend titles; panels that fill the height): rebuild when the box moves.
    if (Math.abs(this.canvas.clientWidth - this.width) > 1 || Math.abs(this.canvas.clientHeight - this.height) > 1) this.draw(true)
  }

  /** A tap-triggered tooltip (touch) stays up until a tap lands outside this chart. */
  private onPointerDown = (e: PointerEvent): void => {
    if (this.chart && !this.el.contains(e.target as Node)) this.chart.dispatchAction({ type: 'hideTip' })
  }

  private onZoomEvent = (): void => {
    if (this.silentZoom) return
    clearTimeout(this.zoomTimer)
    this.zoomTimer = window.setTimeout(() => {
      this.markZoom()
      const r = this.visibleRange()
      if (r) this.opts.onZoom?.(r[0], r[1])
    }, ZOOM_DEBOUNCE_MS)
  }
}

/**
 * `Alpine.data('chart', chart)`: `x-data="chart({ builder, table, label, model: () => …, onZoom, range })"`.
 * Two effects: `model()` or display-unit changes re-render; `range()` changes only zoom. Disposes on destroy.
 */
export function chart<M>(bind: ChartBindings<M>) {
  let host: ChartHost<M> | null = null
  const effects: ReturnType<typeof Alpine.effect>[] = []
  return component({
    init() {
      host = new ChartHost<M>(this.$el as HTMLElement, bind)
      effects.push(
        Alpine.effect(() => {
          const m = bind.model()
          // Builders format values and axis names in the display units (core/units): read here so a switch redraws.
          units()
          void host?.render(m == null ? null : Alpine.raw(m))
        }),
      )
      if (bind.range) {
        effects.push(
          Alpine.effect(() => {
            const r = bind.range?.()
            host?.setRange(r ? [r[0], r[1]] : null)
          }),
        )
      }
    },
    destroy() {
      effects.forEach((fx) => Alpine.release(fx))
      host?.dispose()
      host = null
    },
  })
}
