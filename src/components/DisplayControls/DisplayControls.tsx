import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { cpHooks } from '../../lib/cpHooks'
import { DESIGN_LABELS } from '../../lib/preferences'
import { playSound, setSoundEnabled } from '../../lib/sound'
import { holdPlace, restorePlace } from '../../lib/switchPlace'
import { usePreferences } from '../../lib/usePreferences'
import { PixelIcon } from '../PixelIcon/PixelIcon'
import styles from './DisplayControls.module.css'

/**
 * Display controls in the header/sidebar.
 *
 * - Sound: off by default; always visible in the pixel design.
 * - "Switch to Cyberpunk" / "Switch to Pixel": Pixel is the main design;
 *   Cyberpunk (stored as `classic`) stays available as an alternative look.
 *
 * The Sound switch uses role="switch" with a fixed name, so screen readers
 * announce "Sound, switch, off" and the name never changes with the state.
 */
export function DisplayControls() {
  const { design, sound, setDesign, setSound } = usePreferences()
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
