import type { ReactNode } from 'react'

// A link to a source. It opens in a new tab, so the digest stays where the
// reader left it. `about` names what the link belongs to for readers who hear
// the page instead of seeing where the link sits.
export function ExternalLink({ href, about, children }: { href: string; about?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only">
        {about ? `: ${about}` : ''} (opens in a new tab)
      </span>
    </a>
  )
}

// The mark for "leaves this site", drawn to sit on the text's baseline.
export function OutArrow() {
  return (
    <svg className="out-arrow" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M4 2.75h5.25V8M9.25 2.75 2.75 9.25" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
