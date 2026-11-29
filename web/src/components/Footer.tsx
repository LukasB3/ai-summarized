import Link from 'next/link'

export function Footer() {
  return (
    <footer className="page">
      <div className="footer quiet">
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/sources">Sources</Link>
          <Link href="/legal">Legal notice</Link>
          <Link href="/privacy">Privacy</Link>
          <a href="https://github.com/LukasB3/ai-summarized">Code on GitHub</a>
        </p>
      </div>
    </footer>
  )
}
