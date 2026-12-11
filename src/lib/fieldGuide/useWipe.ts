import { createContext, useContext } from 'react'
import type { WipeKind } from './transitions'

export interface WipeApi { cover(kind: WipeKind, then: () => void): void }
/** Without a WipeProvider the jump runs at once. */
export const WipeContext = createContext<WipeApi>({ cover: (_kind, then) => then() })

/** Covers the screen with one of three wipes, runs `then` while covered, then opens again. */
export function useWipe() { return useContext(WipeContext) }
