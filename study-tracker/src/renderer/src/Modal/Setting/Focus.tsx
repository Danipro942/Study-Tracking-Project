import { useEffect, useState } from 'react'
import axios from 'axios'
import style from './style.module.css'

const url = import.meta.env.VITE_PYTHON_BACKEND_URL + '/focus'
const delays = { low: 15, medium: 10, high: 6 }
type Preferences = { enabled: boolean; sensitivity: keyof typeof delays; mode: 'ask' | 'pause' }

export default function Focus() {
  const [prefs, setPrefs] = useState<Preferences>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function update(next?: Preferences) {
    setBusy(true)
    setError('')
    try {
      const res = next
        ? await axios.post<Preferences>(url, next, { timeout: 5000 })
        : await axios.get<Preferences>(url, { timeout: 5000 })
      setPrefs(res.data)
    } catch {
      setError(next ? 'Could not save changes. Try again.' : 'Could not load focus settings.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void update()
  }, [])
  if (!prefs)
    return (
      <p>
        {error || 'Loading…'}{' '}
        {error && (
          <button className="primary" onClick={() => update()}>
            Retry
          </button>
        )}
      </p>
    )
  return (
    <fieldset className={style.position} disabled={busy}>
      <label className={style.tracking}>
        <span>
          Detect movement
          <small>
            Keep your shoulders steady for the first few seconds so the camera can learn your desk
            position.
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Detect movement"
          checked={prefs.enabled}
          onChange={(e) => update({ ...prefs, enabled: e.target.checked })}
        />
      </label>
      <fieldset className={style.focusOptions} disabled={!prefs.enabled}>
        <h4>Sensitivity</h4>
        <div>
          {(Object.keys(delays) as (keyof typeof delays)[]).map((level) => (
            <button
              key={level}
              aria-pressed={level === prefs.sensitivity}
              onClick={() => update({ ...prefs, sensitivity: level })}
            >
              {level}
              <small>{delays[level]} sec</small>
            </button>
          ))}
        </div>
        <h4>After sustained movement</h4>
        <div>
          {(['ask', 'pause'] as const).map((mode) => (
            <button
              key={mode}
              aria-pressed={mode === prefs.mode}
              onClick={() => update({ ...prefs, mode })}
            >
              {mode === 'ask' ? 'Ask me first' : 'Pause automatically'}
            </button>
          ))}
        </div>
      </fieldset>
      <p role="status">
        {error ||
          (!prefs.enabled
            ? 'Only camera presence affects the timer.'
            : prefs.mode === 'ask'
              ? 'Time stops while you answer. After 15 seconds without a response, the session stays paused.'
              : 'Press Start to resume when you return to your desk.')}
      </p>
    </fieldset>
  )
}
