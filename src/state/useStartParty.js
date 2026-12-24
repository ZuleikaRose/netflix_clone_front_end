import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { invitePath, startParty } from '../data/partyApi.js'
import { useStoreTitle } from './useStoreTitle.js'
import { useT } from './useT.js'

// start(title) makes a watch party and opens it (a TMDB title is stored first: parties point at `titles` rows); `error` is the message to show if it couldn't be made.
// Presses while one is being made are ignored, so a double-click doesn't make two.
export function useStartParty() {
  const t = useT()
  const navigate = useNavigate()
  const storeTitle = useStoreTitle()
  const starting = useRef(false)
  const [error, setError] = useState(null)

  const start = async (title) => {
    if (starting.current) return
    starting.current = true
    setError(null)
    try {
      if (!(await storeTitle(title))) throw new Error('The title couldn’t be stored')
      navigate(invitePath(await startParty(title.id)))
    } catch {
      setError(t('The watch party couldn’t be started. Please try again.'))
    } finally {
      starting.current = false
    }
  }
  return { start, error }
}
