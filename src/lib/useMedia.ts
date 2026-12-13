import { useCallback, useSyncExternalStore } from 'react'

/** Where Cyberpunk switches to its phone layout. Keep in step with the phone blocks in its style modules. */
export const CYBER_PHONE = '(max-width: 760px)'

/** A phone held sideways. Shorter screens (400% zoom) keep the bar in the page flow (WCAG 1.4.10). */
export const CYBER_LANDSCAPE = '(orientation: landscape) and (min-height: 15.01rem) and (max-height: 30rem) and (max-width: 60rem)'

/** True while the media query matches. */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches)
}
