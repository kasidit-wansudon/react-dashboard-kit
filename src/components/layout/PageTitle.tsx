import { useEffect, useRef, type ReactNode } from 'react'
import { useNavigationType } from 'react-router'
import { appName } from '@/app/config'

/** Heading and document title. After a click on a link the focus goes here, as on a normal page load. */
export function PageTitle({ children, actions }: { children: string; actions?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const firstLoad = useNavigationType() === 'POP'
  useEffect(() => {
    if (!firstLoad) heading.current?.focus()
    // only when the page appears
  }, [])
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <title>{`${children} · ${appName}`}</title>
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
        {children}
      </h1>
      {actions}
    </header>
  )
}
