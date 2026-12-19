import { useEffect, useState } from 'react'
import axios from 'axios'
import { FiCheck } from 'react-icons/fi'
import style from './style.module.css'

const positions = ['left', 'front', 'right'] as const
type Position = (typeof positions)[number]
const url = `${import.meta.env.VITE_PYTHON_BACKEND_URL}/camera_position`

export default function CameraPosition() {
  const [devices, setDevices] = useState<{ index: number; label: string; id: string }[]>([])
  const [device, setDevice] = useState<number | string>('')
  useEffect(() => {
    axios
      .get(import.meta.env.VITE_PYTHON_BACKEND_URL + '/cameras')
      .then(({ data }) => {
        setDevices(data.cameras)
        setDevice(data.currentIndex ?? '')
      })
      .catch(() => setError('Could not list cameras.'))
  }, [])
  async function choose(index: number) {
    setBusy(true)
    setError('')
    try {
      await axios.post(import.meta.env.VITE_PYTHON_BACKEND_URL + '/select_camera', {
        index,
        id: devices.find((d) => d.index === index)?.id,
        keepOff: true
      })
      setDevice(index)
      window.dispatchEvent(new Event('camera-changed'))
    } catch {
      setError('Could not switch camera.')
    } finally {
      setBusy(false)
    }
  }
  const [position, setPosition] = useState<Position>()
  const [showTracking, setShowTracking] = useState<boolean>()
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    axios
      .get(url, { signal: controller.signal, timeout: 5000 })
      .then(({ data }) => {
        setPosition(data.position)
        setShowTracking(data.showTracking)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Could not load your camera position. Select one to retry.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [])

  async function save(changes: { position?: Position; showTracking?: boolean }) {
    setBusy(true)
    setError('')
    try {
      const { data } = await axios.post(url, changes, { timeout: 8000 })
      setPosition(data.position)
      setShowTracking(data.showTracking)
    } catch {
      setError('Could not save camera settings. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <fieldset className={style.position} disabled={busy}>
      <select
        value={device}
        aria-label="Camera"
        disabled={!devices.length}
        onChange={(e) => choose(Number(e.target.value))}
      >
        <option value="" disabled>
          {devices.length ? 'Select a camera' : 'No camera available'}
        </option>
        {devices.map((d) => (
          <option key={d.index} value={d.index}>
            {d.label}
          </option>
        ))}
      </select>
      <h4>Camera position</h4>
      <p>Where is your camera when you face your main screen?</p>
      <div className={style.monitors}>
        {positions.map((side) => (
          <button
            key={side}
            type="button"
            aria-pressed={position === side}
            onClick={() => save({ position: side })}
          >
            <i aria-hidden />
            {position === side && <FiCheck aria-hidden />}
            {side}
          </button>
        ))}
      </div>
      <p role="status">
        {error ||
          (busy
            ? 'Updating…'
            : position === 'front'
              ? 'Standard detection · 3 seconds before pausing'
              : 'Profile and posture detection · 6 seconds before pausing')}
      </p>
      <label className={style.tracking}>
        <span>
          Show tracking overlay
          <small>Display face and posture markers in the preview.</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Show tracking overlay"
          checked={showTracking ?? false}
          disabled={showTracking === undefined}
          onChange={(event) => save({ showTracking: event.target.checked })}
        />
      </label>
    </fieldset>
  )
}
