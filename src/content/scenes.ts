import type { SectionId } from './sections.ts'

/**
 * Cyberpunk section backdrops (shard reader v2 spec 5.2): self-hosted, graded WebP
 * photos from Unsplash (credits in public/scenes/CREDITS.md). `scrim` is the
 * opacity of the dark layer over the photo, tuned so text stays at 4.5:1 or better.
 */
export interface Scene {
  src: string
  alt: ''
  credit: { photographer: string; url: string }
  scrim: number
}

export const scenes: Record<SectionId, Scene> = {
  about: {
    src: '/scenes/identity.webp',
    alt: '',
    credit: { photographer: 'Jakub Żerdzicki', url: 'https://unsplash.com/photos/programmer-coding-at-a-desk-with-several-monitors-bWVBCDtTRJI' },
    scrim: 0.88,
  },
  projects: {
    src: '/scenes/archive.webp',
    alt: '',
    credit: { photographer: 'Jakub Żerdzicki', url: 'https://unsplash.com/photos/computer-screen-displaying-lines-of-code-n3ba57RKVNs' },
    scrim: 0.8,
  },
  skills: {
    src: '/scenes/loadout.webp',
    alt: '',
    credit: { photographer: 'Gavin Phillips', url: 'https://unsplash.com/photos/close-up-of-a-backlit-keyboard-with-purple-and-pink-lighting-W85zKEkF54U' },
    scrim: 0.88,
  },
  resume: {
    src: '/scenes/personnel.webp',
    alt: '',
    credit: { photographer: 'Jez Timms', url: 'https://unsplash.com/photos/turned-on-desk-lamp-beside-pile-of-books-8muUTAmcWU4' },
    scrim: 0.88,
  },
  certifications: {
    src: '/scenes/credentials.webp',
    alt: '',
    credit: { photographer: 'George Prentzas', url: 'https://unsplash.com/photos/glowing-fingerprint-on-circular-scanner-SRFG7iwktDk' },
    scrim: 0.84,
  },
  contact: {
    src: '/scenes/comms.webp',
    alt: '',
    credit: { photographer: 'Scott Rodgerson', url: 'https://unsplash.com/photos/PSpf_XgOM5w' },
    scrim: 0.88,
  },
}
