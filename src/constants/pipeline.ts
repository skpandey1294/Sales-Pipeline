export const EXPECTED_DEAL_COUNT = 50_000

/** Records per page when loading. 50k / 2k = 25 requests. */
export const DEALS_PAGE_SIZE = 2_000

/** Fixed row height (px) – keeps virtualization math O(1). */
export const ROW_HEIGHT = 56
export const HEADER_HEIGHT = 40

/** Bulk saves are split into requests of this many deals. */
export const BULK_CHUNK_SIZE = 500
/** How many chunk requests run at once. */
export const BULK_CONCURRENCY = 4
/** Moving more deals than this asks for confirmation first. */
export const BULK_CONFIRM_THRESHOLD = 1_000

/** DOM id prefix helpers. */
export const GRID_ID = 'deals-grid'
export const BOARD_ID = 'pipeline-main'
export const SEARCH_ID = 'deal-search'
export const MOVE_SELECT_ID = 'move-to-select'
export const QUIET_SELECT_ID = 'quiet-for-select'
export const HELP_ID = 'pipeline-help'
