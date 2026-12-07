/**
 * Secure Comms CLI parser and deterministic typing cadence (Cyberpunk spec 7.7).
 * Pure functions so command handling is tested directly without a DOM.
 */

export type CliResult = {
  kind: 'ok' | 'err' | 'info' | 'clear'
  lines: string[]
  channels?: string[]
}

const MAX_ECHO_CHARS = 40

export function runCommand(input: string, channelIds: string[]): CliResult {
  const cmd = input.trim().toLowerCase()
  const known = [...channelIds, 'all', 'clear', 'help']

  if (!cmd || cmd === 'help') {
    return {
      kind: 'info',
      lines: [`Available commands: ${known.join(', ')}`],
    }
  }

  if (cmd === 'clear') {
    return { kind: 'clear', lines: [] }
  }

  if (cmd === 'all') {
    return {
      kind: 'ok',
      lines: [`${channelIds.length} channels ready.`],
      channels: [...channelIds],
    }
  }

  if (channelIds.includes(cmd)) {
    return {
      kind: 'ok',
      lines: [`Channel open: ${cmd}`],
      channels: [cmd],
    }
  }

  const shown = cmd.length > MAX_ECHO_CHARS ? `${cmd.slice(0, MAX_ECHO_CHARS)}…` : cmd
  return {
    kind: 'err',
    lines: [`Unknown command "${shown}". Type "help" for available commands.`],
  }
}

/** Deterministic per-character typing delays in 22..48 ms for a given text and seed. */
export function typeDelays(text: string, seed: number): number[] {
  const out: number[] = []
  let state = (seed >>> 0) || 1
  for (let i = 0; i < text.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223 + text.charCodeAt(i)) >>> 0
    out.push(22 + (state % 27))
  }
  return out
}
