import { useEffect, useState } from 'react'
import Modal from '@renderer/Modal'
import style from './style.module.css'

export default function FocusCheck({
  deadline,
  onResume,
  onPause
}: {
  deadline: number
  onResume: () => void
  onPause: () => void
}) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(tick)
  }, [])
  useEffect(() => {
    if (now >= deadline) onPause()
  }, [deadline, now, onPause])
  return (
    <Modal title="Still studying?" isOpen onClose={onPause}>
      <div className={style.check}>
        <p>We noticed movement away from your desk. Your timer is on hold.</p>
        <p>Session pauses in {Math.max(0, Math.ceil((deadline - now) / 1000))} seconds.</p>
        <div>
          <button onClick={onPause}>Take a break</button>
          <button
            className="primary"
            onClick={() => (Date.now() < deadline ? onResume() : onPause())}
          >
            I'm still studying
          </button>
        </div>
      </div>
    </Modal>
  )
}
