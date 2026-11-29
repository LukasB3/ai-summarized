import type { ReactNode } from 'react'

// A link that leaves the site, to a source or to the code. It opens in a new
// tab, so the digest stays where the reader left it. `about` names what the link belongs to for readers who hear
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
