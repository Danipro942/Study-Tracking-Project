import FocusCheck from './FocusCheck'
import style from './style.module.css'
import {
  FiPlay,
  FiPause,
  FiSquare,
  FiRotateCcw,
  FiVideo,
  FiVideoOff,
  FiEdit2,
  FiMaximize2,
  FiMinimize2
} from 'react-icons/fi'
import { Wave } from '../Welcome'
import Camara from './Camara'
import { useContext, useEffect, useEffectEvent, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { SubjectIcon } from '../Subjects'
import { TaskContext } from '@renderer/Context/taskContext'
import apiClient from '@renderer/api/apiClient'
import axios from 'axios'

import StudyPlan from '../StudyPlan'

export default function Workspace({ edit, autoStart }: { edit: () => void; autoStart: boolean }) {
  const [deadline, setDeadline] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])
  const [CurrentStatus, setCurrentStatus] = useState<number>(0)

  const [isTimeRunning, setisTimeRunning] = useState<boolean>(false)
  const [cameraError, setcameraError] = useState<boolean>(false)
  const [stateCamera, setstateCamera] = useState<boolean>(false)
  const { taskInfo, setTaskInfo, selectedTask } = useContext(TaskContext)
  const timeInSeconds = taskInfo.timer
  const [cameraSessionID, setcameraSessionID] = useState<number>(Date.now()) // This is a unique ID that changes every time the camera is turned on. We can use this to force the Camara component to reload and show the latest feed.
  const [isCooldown, setisCooldown] = useState<boolean>(false)
  const distractedSecondsRef = useRef<number>(0)
  const [cameraOptions, setCameraOptions] = useState<
    { index: number; label: string; id?: string }[]
  >([])
  const [selectedCameraIndex, setSelectedCameraIndex] = useState<number | null>(null)

  useEffect(() => {
    setDeadline(null)
    setisTimeRunning(autoStart)
  }, [taskInfo._id, autoStart])

  const turnOnCamera = async () => {
    try {
      await axios.post(`${import.meta.env.VITE_PYTHON_BACKEND_URL}/start_camera`)
      await fetchCameraOptions()
      setcameraError(false)
      setstateCamera(true)
      setcameraSessionID(Date.now())
    } catch (error) {
      console.error('Failed to start camera ', error)
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        setstateCamera(false)
        toast.error('Camera disconnected. Select an available camera.')
        await fetchCameraOptions()
      }
      // Narrow the unknown error using axios type guard and safely access response.status
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        setcameraError(true)
        toast.error(
          'Camera access denied. Please grant permission to use the camera and restart the app.'
        )
        setstateCamera(false)
      }
    }
  }

  const turnOffCamera = async () => {
    try {
      await axios.post(`${import.meta.env.VITE_PYTHON_BACKEND_URL}/stop_camera`)
      console.log('Camera stopped successfully')
      setstateCamera(false)
    } catch (error) {
      console.log('Failed to stop camera ', error)
    }
  }

  // Lists which physical cameras are actually available on this machine,
  // so the user can pick the right one instead of the backend guessing an
  // index (the same index can map to different devices depending on what's
  // plugged in — see CAMERA_INDEX in main.py).
  // Returns true on success so the retry loop below knows when to stop.
  const fetchCameraOptions = async (): Promise<boolean> => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_PYTHON_BACKEND_URL}/cameras`)
      setCameraOptions(response.data.cameras)
      setSelectedCameraIndex(response.data.currentIndex)
      return true
    } catch (error) {
      console.error('Failed to list cameras', error)
      return false
    }
  }

  // The Python server is spawned by Electron alongside this window, so on
  // app launch it usually isn't listening yet when this component mounts.
  // A single fetch on mount silently failed and the picker never appeared —
  // instead, retry every 2s until the server answers, then stop.
  useEffect(() => {
    let cancelled = false
    let retryTimer: NodeJS.Timeout

    const tryFetch = async () => {
      const ok = await fetchCameraOptions()
      if (!ok && !cancelled) {
        retryTimer = setTimeout(tryFetch, 2000)
      }
    }
    tryFetch()
    const changed = () => {
      void fetchCameraOptions()
      setcameraSessionID(Date.now())
    }
    window.addEventListener('camera-changed', changed)
    const refresh = () => {
      void fetchCameraOptions()
    }
    navigator.mediaDevices?.addEventListener('devicechange', refresh)

    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', refresh)
      window.removeEventListener('camera-changed', changed)
      cancelled = true
      clearTimeout(retryTimer)
    }
  }, [])

  const handleCameraSelect = async (index: number) => {
    try {
      await axios.post(`${import.meta.env.VITE_PYTHON_BACKEND_URL}/select_camera`, {
        index,
        id: cameraOptions.find((cam) => cam.index === index)?.id
      })
      await fetchCameraOptions()
      // Force <Camara> to remount and open a fresh connection to
      // /video_feed, now backed by the newly selected device.
      setcameraSessionID(Date.now())
      setstateCamera(true)
      setcameraError(false)
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        setstateCamera(false)
        setCurrentStatus(0)
      }
      await fetchCameraOptions()
      console.error('Failed to select camera', error)
      toast.error('Could not switch to that camera.')
    }
  }

  useEffect(() => {
    if (selectedTask) {
      turnOnCamera()
    }
  }, [selectedTask])

  const tracking = stateCamera && isTimeRunning && CurrentStatus === 1 && deadline === null
  useEffect(() => {
    if (!tracking) return
    const id = setInterval(() => setTaskInfo((t) => ({ ...t, timer: t.timer + 1 })), 1000)
    return () => clearInterval(id)
  }, [tracking, taskInfo._id])
  const saveTime = async (timer: number) => {
    setDeadline(null)
    setisTimeRunning(false)
    try {
      await apiClient.put('/task/task/' + taskInfo._id, { timer })
    } catch {
      toast.error('Could not save time.')
    }
  }
  const resetTimer = () => {
    if (!confirm('Reset the session timer?')) return
    setTaskInfo((t) => ({ ...t, timer: 0 }))
    void saveTime(0)
  }
  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60

    // Adds a leading zero so '9' becomes '09'
    const pad = (num: number) => String(num).padStart(2, '0')

    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  }

  const onMovement = useEffectEvent((mode: string) => {
    if (!isTimeRunning || deadline !== null || !stateCamera) return
    if (mode === 'pause') {
      void saveTime(timeInSeconds)
      toast.info('Session paused after sustained movement.')
    } else if (mode === 'ask') {
      setDeadline(Date.now() + 15000)
    }
  })

  useEffect(() => {
    if (!stateCamera || deadline !== null) return
    const controller = new AbortController()
    const base = import.meta.env.VITE_PYTHON_BACKEND_URL
    let pending = false
    const poll = async () => {
      if (pending) return
      pending = true
      try {
        const { data } = await axios.get(base + '/status', {
          signal: controller.signal,
          timeout: 2500
        })
        if (controller.signal.aborted) return
        setCurrentStatus(data.status)
        if (data.status === 1) {
          distractedSecondsRef.current = 0
          if (data.movement) onMovement(data.movement)
        } else if (++distractedSecondsRef.current >= 900) {
          void turnOffCamera()
          distractedSecondsRef.current = 0
        }
      } catch {
        if (!controller.signal.aborted) setCurrentStatus(0)
      } finally {
        pending = false
      }
    }
    setCurrentStatus(0)
    distractedSecondsRef.current = 0
    let interval: ReturnType<typeof setInterval>
    const startPolling = () => {
      if (controller.signal.aborted) return
      void poll()
      interval = setInterval(poll, 1000)
    }
    if (isTimeRunning) {
      axios
        .post(base + '/focus/reset', {}, { signal: controller.signal, timeout: 2500 })
        .catch(() => {
          if (!controller.signal.aborted) toast.warn('Could not reset desk position.')
        })
        .finally(startPolling)
    } else {
      // Keep the existing 15-minute camera shutoff active during breaks.
      startPolling()
    }
    return () => {
      controller.abort()
      clearInterval(interval)
    }
  }, [stateCamera, isTimeRunning, deadline, taskInfo._id, cameraSessionID])

  const handleOpenSettings = async () => {
    console.log('Grant Permission clicked')

    console.log('window.api:', (window as any).api)

    if ((window as any).api) {
      const result = await (window as any).api.openCameraSettings()
      console.log('Camera settings result:', result)
    } else {
      console.error('Electron API not found')
    }
  }

  const handleCameraToggle = async () => {
    setisCooldown(true)
    if (stateCamera) {
      await saveTime(timeInSeconds)
      await turnOffCamera()
      setCurrentStatus(0)
    } else await turnOnCamera()
    setisCooldown(false)
  }
  return (
    <div className={style.workspace} data-checking={deadline !== null}>
      {deadline !== null && (
        <FocusCheck
          deadline={deadline}
          onPause={() => void saveTime(timeInSeconds)}
          onResume={() => {
            setCurrentStatus(0)
            setDeadline(null)
          }}
        />
      )}
      <Wave active={tracking} />
      <section className={style.center}>
        <button className={style.heading} title="Edit subject" onClick={edit}>
          <SubjectIcon task={taskInfo} active />
          <h1>{taskInfo.title}</h1>
          <FiEdit2 />
        </button>
        <button className={style.desc} onClick={edit}>
          {taskInfo.description || 'Add description'}
        </button>
        <div className={style.status} data-active={tracking}>
          {deadline !== null
            ? 'Checking activity'
            : !stateCamera
              ? 'Camera off'
              : !isTimeRunning
                ? 'Paused'
                : CurrentStatus
                  ? 'Studying'
                  : 'Waiting for presence'}
        </div>
        <div className={style.timer}>{formatTime(timeInSeconds)}</div>
        <div className={expanded ? style.expanded : style.preview}>
          {stateCamera ? (
            <Camara key={cameraSessionID} />
          ) : (
            <button
              className={style.off}
              onClick={cameraError ? handleOpenSettings : handleCameraToggle}
            >
              <FiVideoOff />
              {cameraError ? 'Grant permission' : 'Turn on camera'}
            </button>
          )}
          {cameraOptions.length > 0 && (
            <select
              aria-label="Camera"
              value={selectedCameraIndex ?? ''}
              onChange={(e) => handleCameraSelect(Number(e.target.value))}
            >
              <option value="" disabled>
                Select a camera
              </option>
              {cameraOptions.map((cam) => (
                <option key={cam.index} value={cam.index}>
                  {cam.label}
                </option>
              ))}
            </select>
          )}
          <button
            className={style.zoom}
            title={expanded ? 'Minimize' : 'Expand'}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <FiMinimize2 /> : <FiMaximize2 />}
          </button>
          <div className={style.controls}>
            <button
              className="primary"
              disabled={!stateCamera}
              onClick={() => (isTimeRunning ? saveTime(timeInSeconds) : setisTimeRunning(true))}
            >
              {isTimeRunning ? (
                <>
                  <FiPause />
                  Pause
                </>
              ) : (
                <>
                  <FiPlay />
                  Start
                </>
              )}
            </button>
            <button title="Stop and save" onClick={() => saveTime(timeInSeconds)}>
              <FiSquare />
            </button>
            <button title="Reset timer" onClick={resetTimer}>
              <FiRotateCcw />
            </button>
            <button
              title={stateCamera ? 'Turn off camera' : 'Turn on camera'}
              disabled={isCooldown}
              onClick={handleCameraToggle}
            >
              {stateCamera ? <FiVideo /> : <FiVideoOff />}
            </button>
          </div>
        </div>
      </section>
      <StudyPlan key={taskInfo._id} isTracking={tracking} setisTimeRunning={setisTimeRunning} />
    </div>
  )
}
