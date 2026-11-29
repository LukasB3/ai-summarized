import type { ReactNode } from 'react'
import { Band } from './Band'

// The legal notice and the privacy policy follow one outline shared with
// lukasbossert.com, fahrplan-ulm.de and the app generator: the same sections
// in the same order under the same ids, and the same words wherever the facts
// are the same. A shared paragraph is changed on all sites in one round; the
// ids never change once live. The pages are noindex and stay out of the sitemap.

export const EMAIL = 'bossert.dev@gmail.com'
export const UPDATED = 'Last updated: November 2026'

export const Mail = () => <a href={`mailto:${EMAIL}`}>{EMAIL}</a>

export function Address() {
  return (
    <address>
      Lukas Bossert
      <br />
      Marienstraße 10
      <br />
      89231 Neu-Ulm
      <br />
      Germany
    </address>
  )
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main>
      <Band>
        <h1 className="band-title">{title}</h1>
      </Band>
      <div className="sheet plain">
        <div className="legal text-column">
          {children}
          <p className="quiet">{UPDATED}</p>
        </div>
      </div>
    </main>
  )
}
