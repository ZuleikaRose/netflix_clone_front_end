import { useEffect, useState } from 'react'
import { readRequest } from '../data/requestWords.js'
import { discoverTmdb, fetchTmdbLists, fetchTmdbPerson, fetchTmdbRecommendations, fetchTmdbSeason, fetchTmdbTitle, searchTmdb } from '../data/tmdbApi.js'
import { supabaseConfig } from '../lib/supabaseConfig.js'
import { useAccessibility } from './accessibilityContext.js'

// The interface language: Spanish asks TMDB for its Spanish titles and overviews, and switching asks again
const useLanguage = () => useAccessibility().settings.language

// Waits for typing to pause before asking TMDB
const SEARCH_DELAY_MS = 400

// `asked`'s answer, or null when it hasn't come after maxWaitMs (or can't be read): TMDB then counts as not available
// for this ask, even if the answer comes later. Without a maxWaitMs it waits as long as the answer takes.
function answerWithin(asked, maxWaitMs) {
  if (!maxWaitMs) return asked
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, maxWaitMs, null)
    const settle = (answer) => { clearTimeout(timer); resolve(answer) }
    asked.then(settle, () => settle(null))
  })
}

// TMDB's trending and popular lists: undefined until they arrive, null when TMDB isn't available (known from the
// start without Supabase). maxWaitMs: for a caller that shows something else when TMDB takes longer than that.
export function useTmdbLists(maxWaitMs) {
  const language = useLanguage()
  const [found, setFound] = useState({ language: null, lists: supabaseConfig ? undefined : null })
  useEffect(() => {
    let ignore = false
    answerWithin(fetchTmdbLists(language), maxWaitMs).then((lists) => { if (!ignore) setFound({ language, lists }) })
    return () => { ignore = true }
  }, [language, maxWaitMs])
  // The other language's lists until the new ones arrive, so rows don't empty out on a switch
  return found.lists
}

// TMDB titles of the genre, type and length a request asks for; [] until they arrive, and when there are none
export function useTmdbDiscover(request, maturity) {
  const language = useLanguage()
  const key = request ? JSON.stringify([request, maturity, language]) : null
  const [found, setFound] = useState({ key: null, results: [] })
  useEffect(() => {
    if (!key) return undefined
    let ignore = false
    discoverTmdb(readRequest(request), maturity, language).then((results) => { if (!ignore) setFound({ key, results: results ?? [] }) })
    return () => { ignore = true }
  }, [key, request, maturity, language])
  return found.key === key ? found.results : []
}

// { results, searching }: results are null with no query, while waiting, or when TMDB isn't available
// (without Supabase there's no `tmdb` function to ask, so it never reports searching). maxWaitMs: as for the lists.
export function useTmdbSearch(query, maxWaitMs) {
  const q = supabaseConfig ? query.trim() : ''
  const language = useLanguage()
  const [found, setFound] = useState({ query: '', language: null, results: null })
  useEffect(() => {
    if (!q) return undefined
    let ignore = false
    const timer = setTimeout(() => {
      answerWithin(searchTmdb(q, language), maxWaitMs).then((results) => { if (!ignore) setFound({ query: q, language, results }) })
    }, SEARCH_DELAY_MS)
    return () => { ignore = true; clearTimeout(timer) }
  }, [q, language, maxWaitMs])
  const current = Boolean(q) && found.query === q && found.language === language
  return { results: current ? found.results : null, searching: Boolean(q) && !current }
}

// { status: 'loading' | 'ready' | 'missing' | 'unavailable', title }; asks nothing without a type
export function useTmdbTitle(type, id) {
  const language = useLanguage()
  const key = `${type}:${id}:${language}`
  const [found, setFound] = useState({ key: null })
  useEffect(() => {
    if (!type) return undefined
    let ignore = false
    fetchTmdbTitle(type, id, language).then((result) => { if (!ignore) setFound({ key, ...result }) })
    return () => { ignore = true }
  }, [key, type, id, language])
  if (found.key !== key) return { status: 'loading', title: null }
  if (found.unavailable) return { status: 'unavailable', title: null }
  return found.title ? { status: 'ready', title: found.title } : { status: 'missing', title: null }
}

// Titles TMDB recommends for a TMDB title, or null (no title, still loading, or TMDB isn't available)
export function useTmdbRecommendations(type, id) {
  const language = useLanguage()
  const key = `${type}:${id}:${language}`
  const [found, setFound] = useState({ key: null, results: null })
  useEffect(() => {
    if (!type || !id) return undefined
    let ignore = false
    fetchTmdbRecommendations(type, id, language).then((results) => { if (!ignore) setFound({ key, results }) })
    return () => { ignore = true }
  }, [key, type, id, language])
  return found.key === key ? found.results : null
}

// { status: 'loading' | 'ready' | 'missing' | 'unavailable', person }; asks nothing without an id
export function useTmdbPerson(id) {
  const language = useLanguage()
  const key = `${id}:${language}`
  const [found, setFound] = useState({ key: null })
  useEffect(() => {
    if (!id) return undefined
    let ignore = false
    fetchTmdbPerson(id, language).then((result) => { if (!ignore) setFound({ key, ...result }) })
    return () => { ignore = true }
  }, [key, id, language])
  if (found.key !== key) return { status: 'loading', person: null }
  if (found.unavailable) return { status: 'unavailable', person: null }
  return found.person ? { status: 'ready', person: found.person } : { status: 'missing', person: null }
}

// { status: 'loading' | 'ready' | 'missing' | 'unavailable', season } for one season of a TMDB show
export function useTmdbSeason(id, number) {
  const language = useLanguage()
  const key = `${id}:${number}:${language}`
  const [found, setFound] = useState({ key: null })
  useEffect(() => {
    if (!id || !number) return undefined
    let ignore = false
    fetchTmdbSeason(id, number, language).then((result) => { if (!ignore) setFound({ key, ...result }) })
    return () => { ignore = true }
  }, [key, id, number, language])
  if (found.key !== key) return { status: 'loading', season: null }
  if (found.unavailable) return { status: 'unavailable', season: null }
  return found.season ? { status: 'ready', season: found.season } : { status: 'missing', season: null }
}
