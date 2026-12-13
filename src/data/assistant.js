import { authBackend, getSupabase } from '../lib/supabaseConfig.js'
import { callFunction } from './accountApi.js'
import { tr } from '../i18n/index.js'
import { genreWords, readRequest, wordsOf } from './requestWords.js'

// "What should I watch?". With Supabase the `assistant` Edge Function asks Claude (supabase/functions/assistant);
// without it, or when that isn't available, matchWords() picks titles whose genres, moods and words fit the request.
// Either way the answer is { picks: [{ id, reason }], note, by: 'ai' | 'words' }.

export const MAX_PICKS = 5
export const MAX_REQUEST_LENGTH = 300
export const exampleRequests = [
  'Something tense under two hours',
  'A funny show to unwind with',
  'A mystery that keeps me guessing',
  'Something the whole family can watch',
]

const stopWords = new Set(['a', 'an', 'and', 'the', 'to', 'with', 'me', 'my', 'i', 'that', 'something', 'some', 'of', 'for', 'on', 'in', 'watch', 'want', 'like', 'keeps', 'can', 'whole', 'under', 'than', 'less', 'hours', 'hour', 'two', 'one'])

const minutesOf = (runtime) => {
  const [, h = 0, m = 0] = /(?:(\d+)h)?\s*(?:(\d+)m)?/.exec(runtime ?? '') ?? []
  return Number(h) * 60 + Number(m)
}

export function matchWords(request, titles) {
  const words = wordsOf(request).filter((w) => !stopWords.has(w))
  const { type, maxMinutes, minMinutes } = readRequest(request)

  const scored = titles.map((t) => {
    const reasons = []
    let score = 0
    for (const g of t.genres) {
      const hit = (genreWords[g] ?? [g.toLowerCase()]).find((w) => words.includes(w))
      if (hit) { score += 3; reasons.push(tr(g).toLowerCase()) }
    }
    for (const m of t.mood ?? []) {
      if (words.includes(m.toLowerCase())) { score += 2; reasons.push(m.toLowerCase()) }
    }
    const blurb = `${t.title} ${t.synopsis}`.toLowerCase()
    for (const w of words) if (w.length > 3 && blurb.includes(w)) score += 1
    // A request with words in it ("tense") needs a title that matches them, not just one of the right length or type
    const asked = words.filter((w) => !/^(show|series|episodes?|binge|movie|film|minutes?|mins?|\d+)$/.test(w))
    if (asked.length && score === 0) return { t, score: 0, reasons }
    if (type) score += t.type === type ? 2 : -5
    if (maxMinutes !== null || minMinutes !== null) {
      const length = minutesOf(t.runtime)
      if (t.type === 'movie' && length <= (maxMinutes ?? Infinity) && length >= (minMinutes ?? 0)) { score += 2; reasons.push(tr('{runtime} long', { runtime: t.runtime })) }
      else score -= 5
    }
    return { t, score, reasons: [...new Set(reasons)] }
  })
  const picks = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || b.t.popularity - a.t.popularity)
    .slice(0, MAX_PICKS)
    .map(({ t, reasons }) => ({ id: t.id, reason: reasons.length ? tr('Matches {reasons}.', { reasons: reasons.join(', ') }) : tr('Fits the words in your request.') }))
  return {
    picks,
    note: picks.length ? tr('Picked by matching your words to each title’s genres and mood.') : tr('Nothing matched those words. Try a genre or a mood, like “funny” or “tense”.'),
    by: 'words',
  }
}

// Resolves to the answer; `unavailable` says why the words matcher stepped in. `titles`: what the profile may watch.
export async function askAssistant(request, { profileId, liked, titles }) {
  if (authBackend !== 'supabase') return matchWords(request, titles)
  let answer
  try {
    answer = await callFunction(await getSupabase(), 'assistant', { request, profileId, liked })
  } catch {
    // The client couldn't load (e.g. offline)
    answer = { error: 'The assistant isn’t available right now.' }
  }
  const { data, error } = answer
  if (error) return { ...matchWords(request, titles), unavailable: error }
  return { picks: data.picks, note: data.note, by: 'ai' }
}
