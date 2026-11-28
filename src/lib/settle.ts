/**
 * Waits for every promise to settle (resolve or reject), but never longer
 * than `ms`. Never rejects. The Cyberpunk gate uses it to hold its arrival
 * until the photo and display font are ready, without ever getting stuck
 * (spec §9, A1).
 */
export function settleWithin(promises: Promise<unknown>[], ms: number): Promise<'ready' | 'timeout'> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('timeout'), ms)
    Promise.allSettled(promises).then(() => {
      clearTimeout(timer)
      resolve('ready')
    })
  })
}
