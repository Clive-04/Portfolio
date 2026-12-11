import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  STORAGE_KEYS,
  applyToDocument,
  getStorage,
  loadPreferences,
  writeValue,
  type DesignMode,
  type Preferences,
} from './preferences'
import { setSoundEnabled } from './sound'
import { PreferencesContext, type PreferencesContextValue } from './usePreferences'

/** Browser UI colour (address bar on phones) for each look; classic is the Cyberpunk void. */
const themeColors = { classic: '#050608', pixel: '#07111f' } as const

/**
 * Owns the visitor's display and sound preferences, saves them, and mirrors
 * the design mode onto <html> as a data attribute.
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(() => loadPreferences(getStorage()))

  // Sound only plays in the pixel design, and only after the visitor turned it on.
  useEffect(() => {
    setSoundEnabled(prefs.sound && prefs.design === 'pixel')
  }, [prefs.sound, prefs.design])

  useEffect(() => {
    applyToDocument(document.documentElement, prefs)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColors[prefs.design])
  }, [prefs])

  const setDesign = useCallback((design: DesignMode) => {
    writeValue(getStorage(), STORAGE_KEYS.design, design)
    setPrefs((current) => ({ ...current, design }))
  }, [])

  const setSound = useCallback((sound: boolean) => {
    writeValue(getStorage(), STORAGE_KEYS.sound, sound ? 'on' : 'off')
    setPrefs((current) => ({ ...current, sound }))
  }, [])

  const dismissSoundPrompt = useCallback(() => {
    writeValue(getStorage(), STORAGE_KEYS.soundPromptDismissed, 'true')
    setPrefs((current) => ({ ...current, soundPromptDismissed: true }))
  }, [])

  const value = useMemo<PreferencesContextValue>(
    () => ({ ...prefs, setDesign, setSound, dismissSoundPrompt }),
    [prefs, setDesign, setSound, dismissSoundPrompt],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}
