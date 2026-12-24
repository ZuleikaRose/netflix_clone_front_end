import { useStartParty } from '../state/useStartParty.js'
import { useT } from '../state/useT.js'
import { Icon } from './Icon.jsx'

// Title pages: starts a watch party for this title and opens it
export function PartyButton({ title }) {
  const t = useT()
  const { start, error } = useStartParty()
  return (
    <>
      <button type="button" className="ghost-cta party-button" onClick={() => start(title)}><Icon name="party" /> {t('Start a watch party')}</button>
      {error && <p className="form-alert" role="alert">{error}</p>}
    </>
  )
}
