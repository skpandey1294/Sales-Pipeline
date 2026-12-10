import { useEffect, useState } from 'react'
import { setAnnounceSink } from '@/lib/announcer'

/**
 * One visually-hidden polite live region for the whole app. Screen readers
 * only announce *changes*, so repeating the same text toggles a trailing
 * non-breaking space.
 */
export function AnnouncerRegion() {
  const [message, setMessage] = useState('')

  useEffect(
    () => setAnnounceSink((next) => setMessage((prev) => (prev === next ? `${next}\u00a0` : next))),
    [],
  )

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  )
}
