import { playSound, setSoundEnabled } from './sound'
import { usePreferences } from './usePreferences'

/** The Sound switch's state and click handler, shared by every place that shows one. */
export function useSoundToggle() {
  const { sound, setSound } = usePreferences()

  function toggleSound() {
    if (sound) {
      // Play the "back" cue while sound is still on, then turn it off.
      playSound('back')
      setSound(false)
    } else {
      // Enable synchronously so the confirmation plays inside this click.
      setSoundEnabled(true)
      setSound(true)
      playSound('confirm')
    }
  }

  return { sound, toggleSound }
}
