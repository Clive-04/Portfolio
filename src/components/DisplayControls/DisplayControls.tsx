import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { cpHooks } from '../../lib/cpHooks'
import { DESIGN_LABELS } from '../../lib/preferences'
import { playSound, setSoundEnabled } from '../../lib/sound'
import { holdPlace, restorePlace } from '../../lib/switchPlace'
import { switchThemeWithWipe } from '../../lib/themeTransition'
import { usePreferences } from '../../lib/usePreferences'
import { PixelIcon } from '../PixelIcon/PixelIcon'
import styles from './DisplayControls.module.css'

/**
 * Display controls in the header/sidebar.
 *
 * - Day / Night: the pixel color theme (pixel design only).
 * - Sound: off by default; always visible in the pixel design.
 * - "Switch to Cyberpunk" / "Switch to Pixel": Pixel is the main design;
 *   Cyberpunk (stored as `classic`) stays available as an alternative look.
 *
 * The Sound switch uses role="switch" with a fixed name, so screen readers
 * announce "Sound, switch, off" and the name never changes with the state.
 */
export function DisplayControls() {
  const { design, colorTheme, sound, setDesign, setColorTheme, setSound } = usePreferences()
  const isPixel = design === 'pixel'
  const otherDesign = isPixel ? 'classic' : 'pixel'
  const designRef = useRef<HTMLButtonElement>(null)

  // After a switch the new page is in the DOM: put the visitor back at the same section, focus here.
  // The provider mirrors the design onto <html> in a passive effect, which runs after this one,
  // so set it here first: the new page must be measured in its own design's styles.
  useLayoutEffect(() => {
    document.documentElement.dataset.design = design
    restorePlace(designRef.current)
  }, [design])

  function chooseTheme(theme: typeof colorTheme, event: MouseEvent<HTMLButtonElement>) {
    playSound('confirm')
    // Already showing: just save it as the visitor's choice, no wipe.
    if (theme === colorTheme) {
      setColorTheme(theme)
      return
    }
    // The wipe grows from the centre of the pressed button (also for keyboard presses).
    const rect = event.currentTarget.getBoundingClientRect()
    switchThemeWithWipe({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, () => {
      document.documentElement.dataset.colorTheme = theme
      setColorTheme(theme)
    })
  }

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

  function toggleDesign(event: MouseEvent<HTMLButtonElement>) {
    holdPlace(event.currentTarget)
    playSound('confirm')
    setDesign(otherDesign)
  }

  return (
    <div className={styles.controls}>
      {isPixel && (
        <>
          <div role="group" aria-label="Color theme" className={styles.segmented}>
            <button
              type="button"
              className={styles.button}
              aria-pressed={colorTheme === 'day'}
              onClick={(event) => chooseTheme('day', event)}
            >
              <PixelIcon name="sun" className={styles.icon} />
              Day
            </button>
            <button
              type="button"
              className={styles.button}
              aria-pressed={colorTheme === 'night'}
              onClick={(event) => chooseTheme('night', event)}
            >
              <PixelIcon name="moon" className={styles.icon} />
              Night
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={sound}
            className={`${styles.button} ${styles.switch}`}
            onClick={toggleSound}
          >
            <span className={styles.switchLabel}>
              <PixelIcon name={sound ? 'speaker' : 'speakerOff'} className={styles.icon} />
              Sound
            </span>
            <span className={styles.state} aria-hidden="true">
              {sound ? 'On' : 'Off'}
            </span>
          </button>
        </>
      )}

      {/* An action button that names where it goes, so its label changing is expected. */}
      <button ref={designRef} type="button" className={`${styles.button} ${styles.designButton}`} onClick={toggleDesign} {...cpHooks(design, 'control')}>
        Switch to {DESIGN_LABELS[otherDesign]}
      </button>
    </div>
  )
}
