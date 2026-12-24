import { useEffect, useRef, useState } from 'react'
import { listedTitles } from '../data/tmdbApi.js'
import { useCatalog } from '../state/useCatalog.js'
import { useSimilarTitles } from '../state/useSimilarTitles.js'
import { useStartParty } from '../state/useStartParty.js'
import { useT } from '../state/useT.js'
import { useTmdbLists, useTmdbSearch } from '../state/useTmdb.js'
import { Icon } from './Icon.jsx'
import { TmdbCredit } from './TmdbCredit.jsx'

function Choices({ titles, onPick }) {
  return (
    <ul className="poster-grid">
      {titles.map((title) => {
        const fromTmdb = title.source === 'tmdb'
        return (
          <li key={title.id} className="poster">
            <button type="button" className="poster-link" aria-label={title.title} onClick={() => onPick(title)}>
              <img src={title.image} alt="" style={{ filter: fromTmdb ? 'none' : `brightness(.72) ${title.tint}` }} loading={fromTmdb ? 'lazy' : undefined} />
              {!fromTmdb && <span className="poster-title" aria-hidden="true">{title.title.toUpperCase()}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// The dialog's contents: the catalog's titles and TMDB's lists (when TMDB is available), or what matches the search.
// Only titles within the profile's maturity setting.
function Picker({ onClose }) {
  const t = useT()
  const { titles: catalog, isAllowed } = useCatalog()
  const { start, error } = useStartParty()
  const [query, setQuery] = useState('')

  const needle = query.trim().toLowerCase()
  const matches = catalog.filter((title) => !needle || [title.title, ...title.cast, ...title.genres].some((s) => s.toLowerCase().includes(needle)))
  // Nothing matches: titles spelled close to it ("nite shift"); null while asking
  const similar = useSimilarTitles(query, catalog, Boolean(needle) && matches.length === 0)
  const found = matches.length ? matches : similar ?? []
  const tmdbLists = useTmdbLists()
  const tmdbSearch = useTmdbSearch(query)
  const tmdbFound = needle ? tmdbSearch.results : tmdbLists && listedTitles(tmdbLists)
  const tmdb = (tmdbFound ?? []).filter(isAllowed)
  const searching = similar === null || tmdbSearch.searching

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
          {needle && !searching && (found.length + tmdb.length === 1 ? t('{count} result', { count: 1 }) : t('{count} results', { count: found.length + tmdb.length }))}
        </p>
        {needle && matches.length === 0 && found.length > 0 && <p className="muted">{t('No exact matches for “{query}”. Did you mean…', { query })}</p>}
        {found.length > 0 && <Choices titles={found} onPick={start} />}
        {tmdb.length > 0 && (
          <section aria-labelledby="party-picker-tmdb">
            <h3 id="party-picker-tmdb">{t('Movies and TV shows from TMDB')}</h3>
            <p className="muted">{t('These play a sample clip here, not the real movie or show.')}</p>
            <Choices titles={tmdb} onPick={start} />
            <TmdbCredit />
          </section>
        )}
        {searching && <p className="muted">{t('Searching…')}</p>}
        {!searching && found.length + tmdb.length === 0 && (
          <p className="muted">{needle
            ? t('No matches for “{query}”. Try a different title, actor or genre.', { query })
            : t('Nothing here for this profile’s maturity setting.')}</p>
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
