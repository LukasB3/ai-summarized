import Link from 'next/link'

export function Footer() {
  return (
    <footer className="sheet">
      <p className="footer">
        <Link href="/sources">Sources</Link>
        <Link href="/legal">Legal notice</Link>
        <Link href="/privacy">Privacy</Link>
      </p>
    </footer>
  )
}
