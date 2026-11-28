import type { CSSProperties } from 'react'

// A score from 0 to 100 as a short bar with its number. `note` puts a word
// after the number: impact carries its level there.
export function Meter({ label, value, kind, note }: { label: string; value: number; kind: 'impact' | 'fit'; note?: string }) {
  return (
    <span className="meter">
      {label}
      <span className="meter-track" aria-hidden="true">
        <span className={`meter-fill is-${kind}`} style={{ '--value': value } as CSSProperties} />
      </span>
      <b>{value}</b>
      {note && <span className="level">{note}</span>}
    </span>
  )
}
