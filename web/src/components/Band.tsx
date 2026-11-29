import type { ReactNode } from 'react'

// A page's own part of the blue frame, directly under the masthead: its date
// or its title on the left and, on pages that show levels, the key on the right.
export function Band({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <header className="frame">
      <div className="sheet band">
        <div className="band-main">{children}</div>
        {aside && <div className="band-aside">{aside}</div>}
      </div>
    </header>
  )
}
