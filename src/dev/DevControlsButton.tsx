import { useEffect, useRef } from 'react'
import { USE_MOCK } from '@/api'
import { useUiStore } from '@/store/uiStore'
import SimulationPanel from './SimulationPanel'

function SlidersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3 5h12M3 9h12M3 13h12" stroke="#1B1B1A" strokeWidth="1.6" strokeLinecap="round"/>
      <circle cx="6" cy="5" r="2" fill="#FFFFFF" stroke="#1B1B1A" strokeWidth="1.6"/>
      <circle cx="12" cy="9" r="2" fill="#FFFFFF" stroke="#1B1B1A" strokeWidth="1.6"/>
      <circle cx="7" cy="13" r="2" fill="#FFFFFF" stroke="#1B1B1A" strokeWidth="1.6"/>
    </svg>
  )
}

/** Header button that opens the developer controls popover. Only rendered with the mock API. */
export function DevControlsButton() {
  const open = useUiStore((s) => s.devControlsOpen)
  const btnRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (
        !popoverRef.current?.contains(e.target as Node) &&
        !btnRef.current?.contains(e.target as Node)
      ) {
        useUiStore.getState().setDevControlsOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  // Close on Esc (capture phase: fires before the grid keyboard bubble handler)
  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        useUiStore.getState().setDevControlsOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [open])

  if (!USE_MOCK) return null

  return (
    <div className="dev-btn-wrap">
      <button
        ref={btnRef}
        type="button"
        className="page__dev"
        aria-label="Developer controls"
        title="Developer controls"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => useUiStore.getState().setDevControlsOpen(!open)}
      >
        <SlidersIcon />
      </button>

      {open && (
        <div ref={popoverRef} role="dialog" aria-label="Developer controls" className="dev-popover">
          <p className="dev-popover__title">Developer controls</p>
          <p className="dev-popover__sub">Simulated server and teammate settings.</p>
          <SimulationPanel />
        </div>
      )}
    </div>
  )
}
