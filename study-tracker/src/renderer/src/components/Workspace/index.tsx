import style from './style.module.css'
import SubjectTitle from './SubjectTitle'
import Timer from './Timer'
import Camara from './Camara'
import { useContext, useEffect, useRef, useState } from 'react'
import { toast } from "react-toastify";
import { UserContext } from '@renderer/Context/userContext'
import { TaskContext } from '@renderer/Context/taskContext'
import apiClient from '@renderer/api/apiClient'
import axios from 'axios'

import StudyPlan from '../StudyPlan'


export default function index() {
    const { user } = useContext(UserContext)
    const [CurrentStatus, setCurrentStatus] = useState<number>(0)
    const [timeInSeconds, setTimeInSeconds] = useState<number>(0)
    const [isTimeRunning, setisTimeRunning] = useState<boolean>(false)
    const [cameraError, setcameraError] = useState<boolean>(false)
    const [stateCamera, setstateCamera] = useState<boolean>(false)
    const { taskInfo, setTaskInfo, selectedTask } = useContext(TaskContext)
    const [cameraSessionID, setcameraSessionID] = useState<number>(Date.now()) // This is a unique ID that changes every time the camera is turned on. We can use this to force the Camara component to reload and show the latest feed.
    const [isCooldown, setisCooldown] = useState<boolean>(false)
    const distractedSecondsRef = useRef<number>(0)
    const [cameraOptions, setCameraOptions] = useState<{ index: number; label: string }[]>([])
    const [selectedCameraIndex, setSelectedCameraIndex] = useState<number | null>(null)



    useEffect(() => {

        setTimeInSeconds(taskInfo.timer)
        setisTimeRunning(false)
    }, [taskInfo._id])

    const turnOnCamera = async () => {
        try {
            await axios.post(`${import.meta.env.VITE_PYTHON_BACKEND_URL}/start_camera`)
            console.log('Camera started sucessfully')
            setstateCamera(true)
            setcameraSessionID(Date.now())
        } catch (error) {
            console.error('Failed to start camera ', error)
            // Narrow the unknown error using axios type guard and safely access response.status
            if (axios.isAxiosError(error) && error.response?.status === 403) {
                setcameraError(true)
                toast.error('Camera access denied. Please grant permission to use the camera and restart the app.')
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

        return () => {
            cancelled = true
            clearTimeout(retryTimer)
        }
    }, [])

    const handleCameraSelect = async (index: number) => {
        try {
            await axios.post(`${import.meta.env.VITE_PYTHON_BACKEND_URL}/select_camera`, { index })
            setSelectedCameraIndex(index)
            // Force <Camara> to remount and open a fresh connection to
            // /video_feed, now backed by the newly selected device.
            setcameraSessionID(Date.now())
            setstateCamera(true)
            setcameraError(false)
        } catch (error) {
            console.error('Failed to select camera', error)
            toast.error('Could not switch to that camera.')
        }
    }

    useEffect(() => {
        if (selectedTask) {
            turnOnCamera()
        }
    }, [selectedTask])

    console.log
    //Core Timer Logic 
    useEffect(() => {
        let intervalId: NodeJS.Timeout;

        // THe timer only ticks if the use clicked 'Start' and the AI sees a face (status = 1)
        if (isTimeRunning && CurrentStatus == 1) {
            intervalId = setInterval(() => {
                setTimeInSeconds((prevTime) => prevTime + 1)
                // setTaskInfo expects a Task object, not an updater function; use current taskInfo value

                // setTaskInfo((prevTaskInfo) => ({
                //     ...prevTaskInfo,
                //     timer: prevTaskInfo.timer + 1
                // }))
                console.log('Timer updated:', timeInSeconds + 1)
            }, 1000)
        }

        // CleanUp: THi stops the timer from duplicating itself and speeding up
        return () => {
            if (intervalId) clearInterval(intervalId)
        }

    }, [isTimeRunning, CurrentStatus])


    useEffect(() => {
        setTaskInfo({
            ...taskInfo,
            timer: timeInSeconds
        })
    }, [timeInSeconds])


    const startTimer = () => {
        toast.success(`Timer started!. Happy studying!`)
        setisTimeRunning(true)
    }
    const pauseTimer = async () => {
        setisTimeRunning(false)
        toast.info(`Timer paused. Take a break! Click "Start" to resume your study session.`)
        try {
            const response = await apiClient.put(`/task/task/${taskInfo._id}`, {
                ...taskInfo,
                timer: timeInSeconds
            });
            console.log(response)
        } catch (error) {
            console.log(error)
        }
    }
    const resetTimer = () => {
        setisTimeRunning(false)
        setTimeInSeconds(0)
    }

    const formatTime = (totalSeconds: number) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        // Adds a leading zero so '9' becomes '09'
        const pad = (num: number) => String(num).padStart(2, '0');

        return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }


    useEffect(() => {
        const interval = setInterval(async () => {
            try {

                const response = await fetch('http://127.0.0.1:5001/status')
                // React Knocks on Python door
                const data = await response.json();

                // Save Status

                setCurrentStatus(data.status)
                if (data.status === 1) {
                    distractedSecondsRef.current = 0
                } else {
                    distractedSecondsRef.current += 1 // Same as saying distractedSecondsRef.current = distractedSecondsRef.current + 1
                    if (distractedSecondsRef.current >= 30 * 30 && stateCamera) {
                        turnOffCamera()
                        distractedSecondsRef.current = 0
                    }
                }
            } catch (error) {
                console.log(error)
            }
        }, 1000)
        return () => clearInterval(interval)
    }, [isTimeRunning, CurrentStatus])
    console.log(stateCamera)


    const handleOpenSettings = async () => {
        console.log('Grant Permission clicked')

        console.log('window.api:', (window as any).api)

        if ((window as any).api) {
            const result = await (window as any).api.openCameraSettings();
            console.log('Camera settings result:', result);
        } else {
            console.error("Electron API not found");
        }

    }

    const handleCameraToggle = () => {
        setisTimeRunning(false)

        if (stateCamera) {
            // Code to turn off the camera
            turnOffCamera()
            setstateCamera(false)
            setisTimeRunning(false) // Stop the timer when the camera is turned off
            setCurrentStatus(0) // Reset status to 0 when the camera is turned off; adjust as needed based on actual status updates
        } else {
            // Code to turn on the camera
            turnOnCamera()
            setstateCamera(true)
            setisTimeRunning(true) // Start the timer when the camera is turned on
            setCurrentStatus(1) // Assume the user is present when the camera is turned on; adjust as needed based on actual status updates
        }

        setisCooldown(true) // Activate cooldown to prevent rapid toggling
        setTimeout(() => {
            setisCooldown(false) // Deactivate cooldown after 5 seconds
        }, 5000);
    }

    return (
        <div className={style.WorkSpace}>
            <div className={style.generalModule}>

                <div className={style.titleSubject}>
                    <SubjectTitle />
                </div>
                {/* <div className={style.gridSections} > */}
                <div className={style.infoSection}>


                    <div className={style.divider} />

                    <div className={style.timer}>
                        <Timer currentStatus={CurrentStatus} time={formatTime(timeInSeconds)} />
                    </div>
                    {
                        cameraError && (
                            <div className={style.permission}>
                                <span>Camera Permission: To give you a better experience we need access to your camera</span>
                                <button onClick={handleOpenSettings}>Grant Permission</button>
                            </div>
                        )
                    }
                    <div className={style.cameraSelectContainer}>

                        {cameraOptions.length > 0 && (
                            <select
                                className={style.cameraSelect}
                                value={selectedCameraIndex ?? ''}
                                onChange={(e) => handleCameraSelect(Number(e.target.value))}
                            >
                                <option value="" disabled>Select a camera...</option>
                                {cameraOptions.map((cam) => (
                                    <option key={cam.index} value={cam.index}>{cam.label}</option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className={style.camara}>
                        {stateCamera && (<Camara key={cameraSessionID} />)}

                    </div>

                    {/* ✅ Fuera del .camara */}
                    <div className={style.buttonActions}>
                        <button onClick={() => startTimer()}>Start</button>
                        <button onClick={() => pauseTimer()}>Stop</button>
                        <button onClick={() => resetTimer()}>Reset</button>
                        <button disabled={isCooldown} style={{ cursor: isCooldown ? 'not-allowed' : 'pointer' }} onClick={() => handleCameraToggle()}>{stateCamera ? 'Turn Off Camera' : 'Turn On Camera'}</button>
                    </div>
                </div>


                {/* </div> */}


            </div>
            <div className={style.statsModule}>
                <StudyPlan
                    isTracking={isTimeRunning && CurrentStatus === 1}
                    setisTimeRunning={setisTimeRunning}
                />
            </div>

        </div >
    )
}