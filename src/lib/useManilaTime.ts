import { useEffect, useState } from 'react'

/** The IANA zone of the live clock. */
export const CLOCK_ZONE = 'Asia/Manila'

const manilaTime = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: CLOCK_ZONE,
})

/** With seconds: a two-digit hour, so the text keeps one width as it ticks. */
const manilaClock = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: CLOCK_ZONE,
})

/** The time in Manila: "3:07 PM", or "03:07:09 PM" with seconds. */
export function formatManila(date: Date, seconds: boolean): string {
  return (seconds ? manilaClock : manilaTime).format(date)
}

const manilaHourFormat = new Intl.DateTimeFormat('en-US', { timeZone: CLOCK_ZONE, hour: 'numeric', hourCycle: 'h23' })

/** The hour in Manila, 0-23. */
export function manilaHour(date: Date): number {
  return Number(manilaHourFormat.format(date))
}

/** Daytime in Manila is 06:00 up to 18:00. */
export function isManilaDaytime(hour: number): boolean {
  return hour >= 6 && hour < 18
}

/** Milliseconds from `nowMs` to the next whole second (a full second when already on one). */
export function msToNextSecond(nowMs: number): number {
  return 1000 - (nowMs % 1000)
}

/**
 * Live local time in Manila. By default minutes only, refreshed every 30 seconds.
 * `{ seconds: true }` shows hh:mm:ss and ticks on the second.
 */
export function useManilaTime({ seconds = false }: { seconds?: boolean } = {}) {
  const [time, setTime] = useState('')
  useEffect(() => {
    const update = () => setTime(formatManila(new Date(), seconds))
    update()
    if (!seconds) {
      const timer = window.setInterval(update, 30_000)
      return () => window.clearInterval(timer)
    }
    let timer = 0
    const tick = () => {
      update()
      timer = window.setTimeout(tick, msToNextSecond(Date.now()))
    }
    timer = window.setTimeout(tick, msToNextSecond(Date.now()))
    return () => window.clearTimeout(timer)
  }, [seconds])
  return time
}
