import { useRef, type TouchEvent } from 'react'

export function useQuestionSwipe(position: number, total: number, onJump: (position: number) => void) {
  const origin = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      origin.current = null
      if (event.touches.length !== 1 || (event.target as HTMLElement).closest('input, textarea, select, a, label, [contenteditable]')) return
      const point = event.touches[0]
      if (point.clientX < 20 || point.clientX > window.innerWidth - 20) return
      origin.current = { x: point.clientX, y: point.clientY }
    },
    onTouchEnd(event: TouchEvent<HTMLElement>) {
      const start = origin.current
      origin.current = null
      if (!start) return
      const end = event.changedTouches[0]
      const dx = end.clientX - start.x
      const dy = end.clientY - start.y
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
      const next = position + (dx > 0 ? -1 : 1)
      if (next >= 0 && next < total) onJump(next)
    },
    onTouchCancel() { origin.current = null },
  }
}
