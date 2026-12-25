import { useState, type FormEvent } from 'react'
import { Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { appName } from '@/app/config'
import { useAuthStore } from './authStore'

export function LoginPage() {
  const login = useAuthStore((auth) => auth.login)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      // On success GuestOnly leads on to the page that was asked for.
      await login(String(form.get('email')).trim(), String(form.get('password')))
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-svh place-items-center bg-muted/40 p-4">
      <title>{`Sign in · ${appName}`}</title>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{appName}</h1>
          </CardTitle>
          <CardDescription>Sign in to continue.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4">
            <Field label="E-mail" name="email" type="email" autoComplete="username" required autoFocus />
            <Field label="Password" name="password" type="password" autoComplete="current-password" required />
            <p role="alert" className="text-sm text-destructive empty:hidden">
              {error}
            </p>
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? 'Signing in' : 'Sign in'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
