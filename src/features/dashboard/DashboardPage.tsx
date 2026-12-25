import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router'
import { selectClass } from '@/components/Field'
import { PageTitle } from '@/components/layout/PageTitle'
import { LoadError } from '@/components/LoadError'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Stats } from '@/types/api'

// The chart library is larger than the rest of the page, so it is loaded after it.
const SignupsChart = lazy(() => import('./SignupsChart'))

export function DashboardPage() {
  const [search, setSearch] = useSearchParams()
  const weeks = search.get('weeks') === '26' ? 26 : 12
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['stats', weeks],
    queryFn: ({ signal }) => api.get<Stats>('/stats', { params: { weeks }, signal }),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageTitle
        actions={
          <select
            aria-label="Period"
            className={selectClass}
            value={weeks}
            onChange={(event) => setSearch(event.target.value === '12' ? {} : { weeks: event.target.value }, { replace: true })}
          >
            <option value="12">Last 12 weeks</option>
            <option value="26">Last 26 weeks</option>
          </select>
        }
      >
        Overview
      </PageTitle>
      {!data ? (
        error ? (
          <LoadError error={error} onRetry={() => void refetch()} />
        ) : (
          <p className="text-muted-foreground">Loading</p>
        )
      ) : (
        <div aria-busy={isPlaceholderData} className={cn('grid gap-4 transition-opacity', isPlaceholderData && 'opacity-60')}>
          <Figures stats={data} />
          <Signups signups={data.signups} />
        </div>
      )}
    </>
  )
}

function Figures({ stats }: { stats: Stats }) {
  const signups = stats.signups.reduce((sum, { count }) => sum + count, 0)
  const difference = signups - stats.signupsBefore
  const figures = [
    { title: 'Users', value: stats.total, note: `${stats.suspended} suspended` },
    { title: 'Active users', value: stats.active, note: `${Math.round((stats.active / Math.max(stats.total, 1)) * 100)}% of all` },
    {
      title: 'New sign-ups',
      value: signups,
      note: difference === 0 ? 'as many as in the period before' : `${Math.abs(difference)} ${difference > 0 ? 'more' : 'fewer'} than in the period before`,
    },
  ]
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      {figures.map(({ title, value, note }) => (
        <Card key={title}>
          <CardContent>
            <dt className="text-sm text-muted-foreground">{title}</dt>
            <dd className="mt-1 text-3xl font-semibold">{value.toLocaleString()}</dd>
            <dd className="mt-1 text-sm text-muted-foreground">{note}</dd>
          </CardContent>
        </Card>
      ))}
    </dl>
  )
}

function Signups({ signups }: { signups: Stats['signups'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Sign-ups per week</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<div className="h-[260px]" />}>
          <SignupsChart signups={signups} />
        </Suspense>
        <details className="mt-3 text-sm">
          <summary className="w-fit cursor-pointer rounded text-muted-foreground">Show as table</summary>
          <Table className="mt-2 max-w-xs">
            <TableHeader>
              <TableRow>
                <TableHead>Week of</TableHead>
                <TableHead className="text-right">Sign-ups</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {signups.map(({ week, count }) => (
                <TableRow key={week}>
                  <TableCell>{week}</TableCell>
                  <TableCell className="text-right tabular-nums">{count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </details>
      </CardContent>
    </Card>
  )
}
