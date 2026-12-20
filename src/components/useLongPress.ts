import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

export function useLongPress<T>(onHold: (value: T) => void) {
  const timer = useRef<number>(0)
  const origin = useRef<{ x: number; y: number } | undefined>(undefined)
  const held = useRef(false)

  function cancel() {
    window.clearTimeout(timer.current)
    origin.current = undefined
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (value: T, enabled = true) => ({
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (!event.isPrimary || event.button !== 0) return
      cancel()
      held.current = false
      if (!enabled) return
      origin.current = { x: event.clientX, y: event.clientY }
      timer.current = window.setTimeout(() => { held.current = true }, 500)
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const start = origin.current
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
        held.current = false
        cancel()
      }
    },
    onPointerUp: cancel,
    onPointerCancel() { held.current = false; cancel() },
    onPointerLeave() { if (origin.current) { held.current = false; cancel() } },
    onContextMenu(event: MouseEvent<HTMLButtonElement>) { if (enabled) event.preventDefault() },
    onClickCapture(event: MouseEvent<HTMLButtonElement>) {
      if (!held.current) return
      held.current = false
      event.stopPropagation()
      onHold(value)
    },
  })
}
