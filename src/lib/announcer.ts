/**
 * Screen-reader announcements usable from anywhere, including the store
 * (which lives outside React). `AnnouncerRegion` registers the real sink.
 */
let sink: (message: string) => void = () => undefined

export function setAnnounceSink(next: (message: string) => void): () => void {
  sink = next
  return () => {
    sink = () => undefined
  }
}

export const announce = (message: string): void => sink(message)
