/**
 * True when an element is at least partly inside the viewport's height. An
 * element that isn't rendered has an all-zero rect, so it counts as off screen.
 * Only getBoundingClientRect is used (no Element.checkVisibility, which Safari
 * lacks before 17.4). Pure apart from the default height, so Node can test it.
 */
export function isOnScreen(
  element: { getBoundingClientRect: () => { top: number; bottom: number } } | null | undefined,
  viewportHeight = window.innerHeight,
): boolean {
  if (!element) return false
  const rect = element.getBoundingClientRect()
  return rect.bottom > 0 && rect.top < viewportHeight
}
