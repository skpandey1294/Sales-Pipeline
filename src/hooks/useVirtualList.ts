import { useCallback, useRef, type RefObject } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'

interface UseVirtualListOptions {
  readonly itemCount: number
  /** Fixed row height in px. Fixed height keeps the math O(1). */
  readonly itemHeight: number
  /** Extra rows rendered above/below the viewport to avoid blank flashes. */
  readonly overscan?: number
  /** Height of a sticky header inside the scroller (px). */
  readonly headerHeight?: number
}

interface UseVirtualListResult {
  readonly containerRef: RefObject<HTMLDivElement | null>
  /** Total scrollable height – sizes the spacer element. */
  readonly totalHeight: number
  readonly startIndex: number
  /** Exclusive. */
  readonly endIndex: number
  readonly scrollToIndex: (index: number) => void
  /** Rows that fit in the viewport – the step size for PageUp/PageDown. */
  readonly viewportRows: number
}

/**
 * Windowing: only rows intersecting the viewport (+ overscan) are mounted, so
 * 50k deals cost ~20 DOM nodes per column instead of 50k.
 *
 * No React onScroll handler is needed: TanStack Virtual v3 subscribes to the
 * native scroll event on `getScrollElement()` via its own passive listener
 * (added in _willUpdate). Adding a React onScroll that calls measure() would
 * fire while React is already processing an event, preventing flushSync from
 * running synchronously and deferring row updates until scroll stops.
 */
export function useVirtualList({
  itemCount,
  itemHeight,
  overscan = 10,
  headerHeight = 0,
}: UseVirtualListOptions): UseVirtualListResult {
  const containerRef = useRef<HTMLDivElement | null>(null)

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: itemCount,
    getScrollElement: () => containerRef.current,
    estimateSize: () => itemHeight,
    overscan,
    paddingStart: headerHeight,
    scrollPaddingStart: headerHeight,
  })

  const scrollToIndex = useCallback(
    (index: number) => {
      virtualizer.scrollToIndex(index, { align: 'auto' })
    },
    [virtualizer],
  )

  const virtualItems = virtualizer.getVirtualItems()
  const startIndex = virtualItems.length > 0 ? virtualItems[0].index : 0
  const endIndex = virtualItems.length > 0 ? virtualItems[virtualItems.length - 1].index + 1 : 0
  const totalHeight = virtualizer.getTotalSize()

  const containerHeight = containerRef.current?.clientHeight ?? 0
  const viewportHeight = Math.max(0, containerHeight - headerHeight)
  const viewportRows = Math.max(1, Math.ceil(viewportHeight / itemHeight))

  return {
    containerRef,
    totalHeight,
    startIndex,
    endIndex,
    scrollToIndex,
    viewportRows,
  }
}
