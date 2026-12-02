import { useEffect, useState } from 'react'

/** The IANA zone of the live clock. */
export const CLOCK_ZONE = 'Asia/Manila'

const manilaTime = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: CLOCK_ZONE,
})

/** Live local time in Manila, refreshed every 30 seconds. */
export function useManilaTime() {
  const [time, setTime] = useState('')
  useEffect(() => {
    const update = () => setTime(manilaTime.format(new Date()))
    update()
    const timer = window.setInterval(update, 30_000)
    return () => window.clearInterval(timer)
  }, [])
  return time
}
