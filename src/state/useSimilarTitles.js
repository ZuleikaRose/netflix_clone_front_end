import { useEffect, useMemo, useState } from 'react'
import { fuzzyTitles } from '../data/fuzzy.js'
import { getSupabase, supabaseConfig } from '../lib/supabaseConfig.js'

const ASK_DELAY_MS = 250

// Catalog titles spelled close to the query (for "No exact matches"), best first: an array of titles, or null while
// asking. With Supabase the database ranks them (search_titles, pg_trgm), asked once per query; without it, and when
// the database can't be reached, the same comparison runs here.
// titles: the titles the profile may see.
export function useSimilarTitles(query, titles, enabled) {
  const q = enabled ? query.trim() : ''
  // ids: the database's answer for q, or null when it couldn't be reached
  const [asked, setAsked] = useState({ q: null, ids: null })

  // Asks when the query changes, and only then. (`titles` is a new array on every render: asking again whenever it
  // changed repeated the lookup after every answer, for as long as the answer stayed on screen.)
  useEffect(() => {
    if (!q || !supabaseConfig) return undefined
    let ignore = false
    const timer = setTimeout(() => {
      getSupabase()
        .then((supabase) => supabase.rpc('search_titles', { p_query: q }))
        .then(({ data, error }) => {
          if (error) throw error
          return data.map((r) => r.id)
        })
        .catch(() => null)
        .then((ids) => { if (!ignore) setAsked({ q, ids }) })
    }, ASK_DELAY_MS)
    return () => { ignore = true; clearTimeout(timer) }
  }, [q])

  const answered = asked.q === q
  const compareHere = Boolean(q) && (!supabaseConfig || (answered && !asked.ids))
  const local = useMemo(() => (compareHere ? fuzzyTitles(titles, q).map((m) => m.title) : null), [compareHere, q, titles])

  if (!q) return []
  if (local) return local
  if (!answered) return null
  return asked.ids.map((id) => titles.find((t) => t.id === id)).filter(Boolean)
}
