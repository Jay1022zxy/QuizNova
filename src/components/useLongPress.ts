import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

export function useLongPress<T>(onHold: (value: T) => void) {
  const timer = useRef<number>(0)
  const origin = useRef<{ x: number; y: number } | undefined>(undefined)
  const consumed = useRef(false)

  function cancel() {
    window.clearTimeout(timer.current)
    origin.current = undefined
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (value: T, enabled = true) => ({
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (!event.isPrimary || event.button !== 0) return
      cancel()
      consumed.current = false
      if (!enabled) return
      origin.current = { x: event.clientX, y: event.clientY }
      timer.current = window.setTimeout(() => {
        consumed.current = true
        onHold(value)
      }, 500)
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const start = origin.current
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu(event: MouseEvent<HTMLButtonElement>) { if (enabled || consumed.current) event.preventDefault() },
    onClickCapture(event: MouseEvent<HTMLButtonElement>) {
      if (!consumed.current) return
      event.stopPropagation()
      consumed.current = false
    },
  })
}
