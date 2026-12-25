import { useSearchParams } from 'react-router'

interface TableOptions<Column extends string> {
  sortable: readonly Column[]
  defaultSort: Column
  /** Names of the filters, each one a search parameter. */
  filters?: readonly string[]
  pageSize?: number
}

/**
 * State of a table that the server sorts, filters and cuts into pages. It lives in the address,
 * so that reload, back button and a sent link show the same rows. An address can contain anything,
 * hence unknown values fall back to the defaults.
 */
export function useTable<Column extends string>({ sortable, defaultSort, filters = [], pageSize = 10 }: TableOptions<Column>) {
  const [search, setSearch] = useSearchParams()

  const [, minus, column] = /^(-?)(.*)$/.exec(search.get('sort') ?? '')!
  const known = sortable.find((candidate) => candidate === column)
  const sort = { column: known ?? defaultSort, descending: !!known && minus === '-' }
  const page = /^[1-9]\d{0,5}$/.test(search.get('page') ?? '') ? Number(search.get('page')) : 1
  const values = Object.fromEntries(filters.map((name) => [name, search.get(name) ?? '']))

  function change(entries: Record<string, string>, replace = false) {
    setSearch(
      (before) => {
        const after = new URLSearchParams(before)
        for (const [name, value] of Object.entries(entries)) {
          if (value) after.set(name, value)
          else after.delete(name)
        }
        return after
      },
      { replace },
    )
  }

  return {
    page,
    pageSize,
    sort,
    filters: values,
    /** Ready to be sent as query and to be used in a query key. */
    params: { ...values, page, pageSize, sort: `${sort.descending ? '-' : ''}${sort.column}` },
    setPage: (next: number, replace?: boolean) => change({ page: next > 1 ? String(next) : '' }, replace),
    sortBy: (next: Column) => {
      const descending = sort.column === next && !sort.descending
      change({ sort: `${descending ? '-' : ''}${next}`, page: '' })
    },
    /** Other rows, so the page number has no meaning any more. */
    setFilter: (name: string, value: string) => change({ [name]: value, page: '' }, true),
  }
}

export type TableState<Column extends string> = ReturnType<typeof useTable<Column>>
