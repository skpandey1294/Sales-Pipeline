/**
 * Metadata `VirtualList` hands to each rendered row. All fields are
 * primitives so row components wrapped in `memo` skip needless re-renders.
 */
export interface VirtualItemMeta {
  /** Zero-based position in the *whole* list (not just the rendered window). */
  readonly index: number
  /** Length of the whole list – virtualized rows can't be counted from the DOM. */
  readonly setSize: number
  /** Roving tabindex: only the active row is a Tab stop. */
  readonly tabIndex: 0 | -1
}

/**
 * Attributes a row's root element must spread so assistive tech sees a
 * correct list (`aria-posinset`/`aria-setsize` report the true position even
 * though only ~20 of 50,000 rows exist in the DOM) and so `VirtualList` can
 * find and focus it.
 */
export function virtualItemProps(
  { index, setSize, tabIndex }: VirtualItemMeta,
  role: 'listitem' | 'row' = 'listitem',
) {
  return {
    role,
    tabIndex,
    'aria-posinset': index + 1,
    'aria-setsize': setSize,
    'data-vl-index': index,
  } as const
}
