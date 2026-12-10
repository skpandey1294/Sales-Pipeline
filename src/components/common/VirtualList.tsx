import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useVirtualList } from '@/hooks/useVirtualList'
import type { VirtualItemMeta } from './virtualItem'

interface VirtualListProps<T> {
  readonly id: string
  /** Accessible name of the list. */
  readonly label: string
  readonly describedBy?: string
  readonly items: readonly T[]
  readonly itemHeight: number
  readonly getKey: (item: T) => string
  readonly renderItem: (item: T, meta: VirtualItemMeta) => ReactNode
  readonly overscan?: number
  readonly className?: string
  readonly emptyState?: ReactNode
  /**
   * Called for keys the list does not handle itself. `index` is the row that
   * has focus, or `null` when the list container itself is focused.
   */
  /** `grid` for tabular data (rows must then render `role="row"`). */
  readonly role?: 'list' | 'grid'
  /** Sticky header rendered inside the scroller (e.g. column headers). */
  readonly header?: ReactNode
  readonly headerHeight?: number
  /** Extra ARIA for grids: total rows including the header row. */
  readonly ariaRowCount?: number
  readonly multiselectable?: boolean
  /** Fired when arrow/Home/End/Page keys move focus; `shift` for range-select. */
  readonly onNavigate?: (from: number, to: number, shift: boolean) => void
  readonly onUnhandledKeyDown?: (
    event: KeyboardEvent<HTMLDivElement>,
    index: number | null,
  ) => void
}

/**
 * Accessible virtualized list.
 *
 * Keyboard (roving tabindex – the list is ONE Tab stop):
 *   ↑ / ↓          previous / next row
 *   Home / End     first / last row
 *   PageUp/PageDn  one viewport up / down
 *
 * Rows outside the window don't exist in the DOM, so navigation first scrolls
 * the target into the rendered window and only then moves focus to it.
 */
export function VirtualList<T>({
  id,
  label,
  describedBy,
  items,
  itemHeight,
  getKey,
  renderItem,
  overscan,
  className,
  emptyState,
  role = 'list',
  header,
  headerHeight = 0,
  ariaRowCount,
  multiselectable,
  onNavigate,
  onUnhandledKeyDown,
}: VirtualListProps<T>) {
  const {
    containerRef,
    totalHeight,
    startIndex,
    endIndex,
    scrollToIndex,
    viewportRows,
  } = useVirtualList({ itemCount: items.length, itemHeight, overscan, headerHeight })

  const count = items.length
  const [activeRaw, setActiveRaw] = useState(0)
  const active = count === 0 ? 0 : Math.min(activeRaw, count - 1)

  const pendingFocus = useRef(false)
  const focusWithin = useRef(false)
  const [focusTick, setFocusTick] = useState(0)

  const requestFocus = useCallback(
    (index: number) => {
      setActiveRaw(index)
      scrollToIndex(index)
      pendingFocus.current = true
      setFocusTick((tick) => tick + 1)
    },
    [scrollToIndex],
  )

  // Forget "focus is in the list" as soon as the user clicks elsewhere, so a
  // later data change can't steal focus back.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const container = containerRef.current
      if (container && event.target instanceof Node && !container.contains(event.target)) {
        focusWithin.current = false
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [containerRef])

  // Effect 1: Detect unexpected focus loss (e.g. the focused row was removed by
  // a data change) and scroll back to the active row.  Must NOT include
  // startIndex/endIndex — those change on every scroll tick, which would
  // cause this effect to fire while the user is dragging the scrollbar, snap
  // the viewport back to the focused row, and break further wheel scrolling.
  useLayoutEffect(() => {
    const container = containerRef.current
    if (container === null) return
    if (
      focusWithin.current &&
      count > 0 &&
      !container.contains(document.activeElement)
    ) {
      const activeEl = document.activeElement
      if (activeEl === null || activeEl === document.body) {
        pendingFocus.current = true
        scrollToIndex(active)
      }
    }
  }, [active, count, containerRef, scrollToIndex])

  // Effect 2: Once the target row enters the DOM (startIndex/endIndex update
  // after scrollToIndex completes), move focus to it.
  useLayoutEffect(() => {
    if (!pendingFocus.current) return
    const container = containerRef.current
    if (container === null) return
    const row = container.querySelector<HTMLElement>(`[data-vl-index="${active}"]`)
    if (row !== null) {
      row.focus({ preventScroll: true })
      pendingFocus.current = false
    }
  }, [active, count, startIndex, endIndex, focusTick, containerRef])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement

    // Find the row even when focus is on a nested control (checkbox/button).
    const rowEl = target.closest<HTMLElement>('[data-vl-index]')
    const isCheckboxOrButton =
      (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox') ||
      target.tagName === 'BUTTON'

    // Determine the active index:
    //  - target is the row itself → use its index
    //  - target is a checkbox or button nested in a row → use the row's index for navigation
    //  - target is any other nested control (select, text input) → pass through
    //  - target is the grid container itself → current stays null
    let current: number | null = null
    let isNestedControl = false
    if (target.dataset.vlIndex !== undefined) {
      current = Number(target.dataset.vlIndex)
    } else if (rowEl && isCheckboxOrButton) {
      current = Number(rowEl.dataset.vlIndex)
      isNestedControl = true
    } else if (target !== event.currentTarget) {
      // Nested non-navigable control — let it handle its own keys.
      return
    }

    // Shift is allowed on arrows only (range select); other modifiers pass through.
    const isArrow = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    const modified =
      event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && !isArrow)
    // `from` is the logical origin: the focused row index, or the last active
    // index when the container itself is focused (current === null).
    const from = current ?? active
    if (!modified && count > 0) {
      let next: number | null = null
      if (current !== null) {
        // Row focused: all navigation keys.
        switch (event.key) {
          case 'ArrowDown': next = from + 1; break
          case 'ArrowUp': next = from - 1; break
          case 'Home': next = 0; break
          case 'End': next = count - 1; break
          case 'PageDown': next = from + viewportRows; break
          case 'PageUp': next = from - viewportRows; break
        }
      } else {
        // Container focused (e.g. right after 'g'): Home/End/Page still work.
        switch (event.key) {
          case 'Home': next = 0; break
          case 'End': next = count - 1; break
          case 'PageDown': next = from + viewportRows; break
          case 'PageUp': next = from - viewportRows; break
        }
      }
      if (next !== null) {
        event.preventDefault()
        const nextIndex = Math.min(count - 1, Math.max(0, next))
        onNavigate?.(from, nextIndex, event.shiftKey)
        requestFocus(nextIndex)
        return
      }
    }

    if (!isNestedControl) onUnhandledKeyDown?.(event, current)
  }

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    focusWithin.current = true
    if (event.target === event.currentTarget) {
      // Container focused directly (e.g. from a neighbouring column):
      // hand focus to the active row.
      if (count > 0) requestFocus(active)
      return
    }
    const indexAttr = (event.target as HTMLElement).dataset.vlIndex
    if (indexAttr !== undefined) setActiveRaw(Number(indexAttr))
  }

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget
    if (next instanceof Node && !event.currentTarget.contains(next)) {
      focusWithin.current = false
    }
  }

  const activeIsRendered = active >= startIndex && active < endIndex
  const containerTabIndex = count > 0 && !activeIsRendered ? 0 : -1

  const windowed = items.slice(startIndex, endIndex)

  return (
    <div
      id={id}
      ref={containerRef}
      // An empty `list`/`grid` is invalid ARIA (it needs rows), so fall back to
      // a labelled group that holds the empty-state message.
      role={count === 0 ? 'group' : role}
      aria-label={label}
      aria-rowcount={role === 'grid' && count > 0 ? ariaRowCount : undefined}
      aria-multiselectable={role === 'grid' && count > 0 ? multiselectable : undefined}
      aria-describedby={describedBy}
      tabIndex={containerTabIndex}
      className={className}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      style={{ overflowY: 'auto', position: 'relative', flex: 1, minHeight: 0 }}
    >
      {count > 0 && header}
      {count === 0 ? (
        emptyState
      ) : (
        <div style={{ height: totalHeight, position: 'relative' }}>
          {windowed.map((item, i) => {
            const index = startIndex + i
            return (
              <div
                key={getKey(item)}
                role="presentation"
                style={{
                  position: 'absolute',
                  top: index * itemHeight,
                  left: 0,
                  right: 0,
                  height: itemHeight,
                }}
              >
                {renderItem(item, {
                  index,
                  setSize: count,
                  tabIndex: index === active ? 0 : -1,
                })}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
