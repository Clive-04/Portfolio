/** The event the corner Lumikit listens for. */
export const SAY = 'lumikit:say'

/** Makes the corner Lumikit type a line. */
export const lumikitSay = (text: string) => dispatchEvent(new CustomEvent(SAY, { detail: text }))
