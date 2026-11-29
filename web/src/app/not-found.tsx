import Link from 'next/link'
import { Band } from '@/components/Band'

export default function NotFound() {
  return (
    <main>
      <Band>
        <h1 className="band-title">This page does not exist</h1>
        <p className="band-text">
          The address may be mistyped, or it points at a day without a digest. <Link href="/">Today&rsquo;s digest</Link> and the <Link href="/archive">archive</Link> list everything
          there is.
        </p>
      </Band>
    </main>
  )
}
