import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Stats } from '@/types/api'

export const weekLabel = (week: string) =>
  new Date(`${week}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

const tick = { fill: 'var(--muted-foreground)', fontSize: 12 }

export default function SignupsChart({ signups }: { signups: Stats['signups'] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={signups} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="week" tickFormatter={weekLabel} tick={tick} tickLine={false} stroke="var(--border)" minTickGap={24} />
        <YAxis allowDecimals={false} width={32} tick={tick} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={{ fill: 'var(--muted)', stroke: 'none' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const entry = active && (payload[0]?.payload as Stats['signups'][number] | undefined)
            return entry ? (
              <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
                <p className="font-semibold tabular-nums">{entry.count} sign-ups</p>
                <p className="text-muted-foreground">Week of {weekLabel(entry.week)}</p>
              </div>
            ) : null
          }}
        />
        <Bar dataKey="count" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}
