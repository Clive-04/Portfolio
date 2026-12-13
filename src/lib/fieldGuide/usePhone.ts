import { useSyncExternalStore } from 'react'

/** Where the Field Guide switches to its phone layout. Keep in step with styles/field-guide/phone.css. */
export const PHONE = '(max-width: 52rem)'

const subscribe = (onChange: () => void) => {
  const mq = matchMedia(PHONE)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** True while the screen is narrow enough for the phone layout. */
export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(PHONE).matches)

/** The last card in the picked card's row, when cards sit two to a row. */
export const rowEnd = (picked: number, count: number) => Math.min(picked - (picked % 2) + 1, count - 1)
