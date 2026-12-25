import { useEffect, useRef, useState } from 'react'
import { listedTitles } from '../data/tmdbApi.js'
import { useCatalog } from '../state/useCatalog.js'
import { useSimilarTitles } from '../state/useSimilarTitles.js'
import { useStartParty } from '../state/useStartParty.js'
import { useT } from '../state/useT.js'
import { useTmdbLists, useTmdbSearch } from '../state/useTmdb.js'
import { Icon } from './Icon.jsx'
import { TmdbCredit } from './TmdbCredit.jsx'

// How long the menu waits for TMDB before it lists the catalog's own titles instead
const TMDB_MAX_WAIT_MS = 8000

// One title to pick. A TMDB title shows TMDB's poster, which already carries its name. The catalog's own titles (their
// pictures are placeholder photos) and a poster that doesn't load show the name instead, so the menu never shows a
// missing picture.
function Choice({ title, onPick }) {
  const [posterFailed, setPosterFailed] = useState(false)
  const poster = title.source === 'tmdb' && !posterFailed ? title.image : null
  return (
    <li className="poster">
      <button type="button" className="poster-link" aria-label={title.title} onClick={() => onPick(title)}>
        {poster
          ? <img src={poster} alt="" loading="lazy" onError={() => setPosterFailed(true)} />
          : <span className="poster-name" aria-hidden="true">{title.title}</span>}
      </button>
    </li>
  )
}

// The dialog's contents: TMDB's movies and TV shows, or what TMDB finds for the search. The catalog's own titles are
// offered instead when TMDB has none to pick: without Supabase, when TMDB can't be reached or takes too long to
// answer, when the profile's maturity setting hides everything it found, or when it finds nothing for the search.
function Picker({ onClose }) {
  const t = useT()
  const { titles: catalog, isAllowed } = useCatalog()
  const { start, error } = useStartParty()
  const [query, setQuery] = useState('')

  const needle = query.trim().toLowerCase()
  const tmdbLists = useTmdbLists(TMDB_MAX_WAIT_MS)
  const tmdbSearch = useTmdbSearch(query, TMDB_MAX_WAIT_MS)
  const askingTmdb = needle ? tmdbSearch.searching : tmdbLists === undefined
  const tmdbFound = needle ? tmdbSearch.results : tmdbLists && listedTitles(tmdbLists)
  const tmdb = (tmdbFound ?? []).filter(isAllowed)

  const fromCatalog = !askingTmdb && tmdb.length === 0
  const matches = fromCatalog ? catalog.filter((title) => !needle || [title.title, ...title.cast, ...title.genres].some((s) => s.toLowerCase().includes(needle))) : []
  // Nothing matches: titles spelled close to it ("nite shift"); null while asking
  const similar = useSimilarTitles(query, catalog, fromCatalog && Boolean(needle) && matches.length === 0)
  const choices = fromCatalog ? (matches.length ? matches : similar ?? []) : tmdb
  const searching = askingTmdb || similar === null

  return (
    <>
      <header className="a11y-head">
        <h2 id="party-picker-title">{t('Pick something to watch together')}</h2>
        <button type="button" className="icon-button" aria-label={t('Close')} onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="party-picker-search">
        <input
          type="search"
          className="search-input"
          aria-label={t('Search titles, people, genres')}
          placeholder={t('Search titles, people, genres')}
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <p className="muted">{t('You’ll get a link to invite friends.')}</p>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </div>
      <div className="a11y-body">
        <p className="sr-only" role="status">
          {needle && !searching && (choices.length === 1 ? t('{count} result', { count: 1 }) : t('{count} results', { count: choices.length }))}
        </p>
        {searching && <p className="muted">{needle ? t('Searching…') : t('Loading from TMDB…')}</p>}
        {!searching && (
          <>
            {!fromCatalog && <p className="muted">{t('These play a sample clip here, not the real movie or show.')}</p>}
            {fromCatalog && needle && matches.length === 0 && choices.length > 0 && <p className="muted">{t('No exact matches for “{query}”. Did you mean…', { query })}</p>}
            {choices.length > 0 && (
              <ul className="poster-grid">{choices.map((title) => <Choice key={title.id} title={title} onPick={start} />)}</ul>
            )}
            {!fromCatalog && <TmdbCredit />}
            {choices.length === 0 && (
              <p className="muted">{needle
                ? t('No matches for “{query}”. Try a different title, actor or genre.', { query })
                : t('Nothing here for this profile’s maturity setting.')}</p>
            )}
          </>
        )}
      </div>
    </>
  )
}

// Home: "Start a watch party" asks what to watch, then starts the party
export function PartyPicker() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <>
      <button type="button" className="cta party-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="party" /> {t('Start a watch party')}
      </button>
      <dialog ref={dialogRef} className="a11y-panel party-picker" aria-labelledby="party-picker-title" onClose={() => setOpen(false)}>
        {open && <Picker onClose={() => setOpen(false)} />}
      </dialog>
    </>
  )
}
