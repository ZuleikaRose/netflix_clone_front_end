// Reads a request in plain words ("a funny show", "algo tenso de menos de dos horas") without AI: the genres, type and
// length it asks for. Used by the word matcher (assistant.js) and by the page's TMDB search, which must not involve
// the AI assistant: TMDB's terms don't allow its data in AI applications.

// Everyday words for the catalog's genres, in English and Spanish
export const genreWords = {
  Action: ['action', 'explosive', 'fight', 'fast', 'acción', 'peleas'],
  Adventure: ['adventure', 'quest', 'journey', 'explore', 'aventura', 'aventuras', 'viaje'],
  Comedy: ['funny', 'comedy', 'laugh', 'light', 'lighthearted', 'unwind', 'divertido', 'divertida', 'gracioso', 'graciosa', 'comedia', 'reír', 'relajarme', 'desconectar'],
  Drama: ['drama', 'emotional', 'serious', 'moving', 'dramática', 'emotivo', 'emotiva'],
  Family: ['family', 'kids', 'children', 'everyone', 'wholesome', 'familia', 'familiar', 'niños'],
  Horror: ['scary', 'horror', 'creepy', 'frightening', 'spooky', 'terror', 'miedo'],
  Mystery: ['mystery', 'mysterious', 'guessing', 'whodunit', 'puzzle', 'detective', 'misterio', 'intriga'],
  Romance: ['romance', 'romantic', 'love', 'date', 'romántica', 'romántico', 'amor'],
  'Sci-Fi': ['sci-fi', 'scifi', 'science', 'future', 'space', 'robots', 'ciencia', 'futuro', 'espacio'],
  Thriller: ['thriller', 'tense', 'suspense', 'suspenseful', 'edge', 'gripping', 'tenso', 'tensa', 'suspenso'],
}

const numberWords = { one: 1, two: 2, three: 3, an: 1, una: 1, dos: 2, tres: 3 }
const amount = String.raw`(\d+(?:[.,]\d+)?|one|two|three|an|una|dos|tres)(\s+and\s+a\s+half|\s+y\s+media)?\s*(hours?|hrs?|minutes?|mins?|horas?|minutos?)(\s+and\s+a\s+half|\s+y\s+media)?`
const below = new RegExp(String.raw`(?:under|less than|shorter than|menos de)\s+${amount}`)
const above = new RegExp(String.raw`(?:over|more than|longer than|at least|más de)\s+${amount}`)

function minutes(match) {
  if (!match) return null
  const count = (numberWords[match[1]] ?? Number(match[1].replace(',', '.'))) + (match[2] || match[4] ? 0.5 : 0)
  return Math.round(count * (match[3].startsWith('h') ? 60 : 1))
}

// Words, accents kept
export const wordsOf = (request) => request.toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter(Boolean)

const showWords = ['show', 'shows', 'series', 'serie', 'episode', 'episodes', 'binge', 'episodios']
const movieWords = ['movie', 'movies', 'film', 'films', 'película', 'películas']
// Words that say nothing about what to watch
const stopWords = new Set(['a', 'an', 'and', 'or', 'the', 'to', 'with', 'me', 'my', 'i', 'that', 'something', 'some', 'of', 'for', 'on', 'in', 'watch', 'want', 'like', 'keeps', 'can', 'whole',
  'un', 'una', 'y', 'o', 'el', 'la', 'los', 'las', 'de', 'del', 'que', 'con', 'para', 'por', 'en', 'algo', 'me', 'mi', 'ver', 'quiero', 'toda', 'todo', 'pueda'])

// The words that describe it: what's left without the length, the type and the stop words
export const describingWords = (request) => wordsOf(request.toLowerCase().replace(below, ' ').replace(above, ' '))
  .filter((w) => !stopWords.has(w) && !showWords.includes(w) && !movieWords.includes(w))

export function readRequest(request) {
  const text = request.toLowerCase()
  const words = wordsOf(request)
  const wantsShow = words.some((w) => showWords.includes(w))
  const wantsMovie = words.some((w) => movieWords.includes(w))
  return {
    genres: Object.keys(genreWords).filter((g) => genreWords[g].some((w) => words.includes(w))),
    type: wantsShow === wantsMovie ? null : wantsShow ? 'show' : 'movie',
    maxMinutes: minutes(below.exec(text)),
    minMinutes: minutes(above.exec(text)),
  }
}
