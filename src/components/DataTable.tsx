import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { TableState } from '@/hooks/useTable'
import { cn } from '@/lib/utils'
import type { Page } from '@/types/api'

export interface Column<Row, Name extends string> {
  name: Name
  title: string
  cell: (row: Row) => ReactNode
  sortable?: boolean
  className?: string
}

interface DataTableProps<Row, Name extends string> {
  caption: string
  columns: Column<Row, Name>[]
  data?: Page<Row>
  /** Rows of the previous page are still on screen. */
  updating?: boolean
  state: TableState<Name>
  empty: string
}

export function DataTable<Row extends { id: string }, Name extends string>(props: DataTableProps<Row, Name>) {
  const { caption, columns, data, updating, state, empty } = props
  const { page, pageSize, sort, setPage } = state
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize))

  // An old link, or rows that somebody removed: show the last page that exists.
  const beyondEnd = !!data && !updating && page > pages
  useEffect(() => {
    if (beyondEnd) setPage(pages, true)
  }, [beyondEnd, pages])

  return (
    <div aria-busy={updating || !data}>
      <div className={cn('rounded-xl border bg-card transition-opacity', updating && 'opacity-60')}>
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            <TableRow>
              {columns.map(({ name, title, sortable, className }) => {
                const direction = sort.column !== name ? undefined : sort.descending ? 'descending' : 'ascending'
                return (
                  <TableHead key={name} className={className} aria-sort={sortable ? (direction ?? 'none') : undefined}>
                    {sortable ? (
                      <Button variant="ghost" size="sm" className="-ml-2.5" onClick={() => state.sortBy(name)}>
                        {title}
                        {direction === 'ascending' && <ArrowUp aria-hidden />}
                        {direction === 'descending' && <ArrowDown aria-hidden />}
                      </Button>
                    ) : (
                      title
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.rows.map((row) => (
              <TableRow key={row.id}>
                {columns.map(({ name, cell, className }) => (
                  <TableCell key={name} className={className}>
                    {cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {!data?.rows.length && (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {data && !beyondEnd ? empty : 'Loading'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <nav aria-label={`Pages of ${caption}`} className="mt-3 flex items-center justify-end gap-2 text-sm text-muted-foreground">
        <span aria-live="polite" className="mr-auto">
          {data ? `${data.total} in total` : ''}
        </span>
        <span>
          Page {Math.min(page, pages)} of {pages}
        </span>
        <Button variant="outline" size="icon-lg" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          <ChevronLeft />
        </Button>
        <Button variant="outline" size="icon-lg" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}>
          <ChevronRight />
        </Button>
      </nav>
    </div>
  )
}
