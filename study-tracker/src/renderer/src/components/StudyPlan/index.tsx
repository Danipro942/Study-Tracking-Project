import { useState, useEffect, useRef, useContext, act } from 'react'
import { FiPlus, FiClock, FiCheck } from 'react-icons/fi'
import CircularProgress from './CircularProgress'
import style from './style.module.css'
import apiClient from '@renderer/api/apiClient'
import { TaskContext } from '@renderer/Context/taskContext'
import { toast } from 'react-toastify'

type Module = {
    id: string
    title: string
    goalMinutes: number
    totalTime: number
    isActive: boolean
    Iscompleted: boolean
}

type Props = {
    isTracking: boolean
    setisTimeRunning: (value: boolean) => void
}

// How often we push progress to the server. Independent from how progress
// is measured — goalMinutes/totalTime are real minutes, this is just sync cadence.
const SYNC_INTERVAL_SECONDS = 5
const SECONDS_PER_MINUTE = 60

export default function StudyPlan({ isTracking, setisTimeRunning }: Props) {

    const { taskInfo } = useContext(TaskContext)
    const [modules, setModules] = useState<Module[]>([])
    const [newName, setNewName] = useState('')
    const [newMinutes, setNewMinutes] = useState('')
    const [adding, setAdding] = useState(false)
    const secondsSinceLastSyncRef = useRef(0)
    const modulesRef = useRef<Module[]>([])


    const totalGoalMinutes = modules.reduce((a, m) => a + m.goalMinutes, 0)
    // Sum of each module's own saved progress — not the session's raw
    // timeInSeconds, which only reflects this sitting and resets per task,
    // so it never matched the modules' real cumulative progress.
    const totalCompletedMinutes = modules.reduce((a, m) => a + m.totalTime, 0)

    // Keeps a ref mirror of `modules` so the interval below can read the
    // latest value without depending on `modules` (which would force the
    // interval to be torn down and recreated on every minute it updates).
    useEffect(() => {
        modulesRef.current = modules
    }, [modules])

    useEffect(() => {
        const safeModules = taskInfo?.modules || [];
        setModules(safeModules.map((m: any) => ({
            id: m._id,
            title: m.title,
            goalMinutes: m.goalMinutes,
            totalTime: m.totalTime,
            isActive: m.isActive,
            Iscompleted: m.Iscompleted,
        })))
        // Switching tasks means any pending progress belonged to the
        // previous task's module, so it shouldn't carry over.
        secondsSinceLastSyncRef.current = 0
    }, [taskInfo._id])

    // Every real second, the active module's totalTime advances by 1/60 of a
    // minute — that's what makes the bar/chart move continuously instead of
    // jumping. Every SYNC_INTERVAL_SECONDS we additionally push that exact
    // value to the server, so a crash never loses more than a few seconds
    // of real progress.
    useEffect(() => {
        if (!isTracking) return

        const intervalId = setInterval(async () => {
            secondsSinceLastSyncRef.current += 1

            // Read the latest modules from the ref (always fresh), not from
            // the `modules` state variable closed over when this effect was
            // created (which could be stale).
            const activeModule = modulesRef.current.find(m => m.isActive)
            if (!activeModule) return


            const newTotalTime = activeModule.totalTime + 1 / SECONDS_PER_MINUTE

            const justCompleted = newTotalTime >= activeModule.goalMinutes

            // setModules only computes the new array here — no side effects.
            // This must stay pure: React (in StrictMode, during development)
            // calls updater functions twice to catch impure ones, so an API
            // call placed inside here would run twice per tick.
            setModules(prev => {
                const updated = prev.map(m =>
                    m.id === activeModule.id ? { ...m, totalTime: newTotalTime } : m
                )
                modulesRef.current = updated
                return updated
            })
            if (justCompleted) {
                secondsSinceLastSyncRef.current = 0
                try {
                    const res = await apiClient.put(`/task/module/${taskInfo._id}/modules/${activeModule.id}/complete`, { totalTime: newTotalTime })

                    const updatedModules: Module[] = res.data.task.modules.map((m: any) => ({
                        id: m._id,
                        title: m.title,
                        goalMinutes: m.goalMinutes,
                        totalTime: m.totalTime,
                        isActive: m.isActive,
                        isCompleted: m.Iscompleted
                    }))
                    setModules(updatedModules)
                    modulesRef.current = updatedModules
                    setisTimeRunning(false)
                    toast.success(`"${activeModule.title}" completed! 🎉`)
                    const response = await (window as any).api.notifyModuleComplete(activeModule.title)
                    if (response === 'advance') {
                        setisTimeRunning(true)
                    }
                } catch (error) {
                    console.error('Error completing module:', error)
                }
                return

            }

            if (secondsSinceLastSyncRef.current < SYNC_INTERVAL_SECONDS) return
            secondsSinceLastSyncRef.current = 0


            // The actual side effect (network call) lives outside the
            // updater, where it's guaranteed to run exactly once.
            apiClient
                .put(`/task/module/${taskInfo._id}/modules/${activeModule.id}`, {
                    totalTime: newTotalTime,
                    goalMinutes: activeModule.goalMinutes,
                })
                .catch(error => {
                    console.error('Error saving module progress:', error)
                })
        }, 1000)

        return () => clearInterval(intervalId)
    }, [isTracking, taskInfo._id])



    const addModule = async () => {

        if (!newName.trim() || !newMinutes) return
        try {
            const response = await apiClient.post(`/task/module/${taskInfo._id}`, {
                title: newName.trim(),
                goalMinutes: newMinutes,
            })

            const updatedModules: Module[] = response.data.task.modules.map((m: any) => ({
                id: m._id,
                title: m.title,
                goalMinutes: m.goalMinutes,
                totalTime: m.totalTime,
                isActive: m.isActive,
                isCompleted: m.Iscompleted
            }))

            setModules(updatedModules)

            setNewName('')
            setNewMinutes('')
            setAdding(false)
        } catch (error) {
            console.error('Error adding module:', error)
            toast.error('Failed to add module. Please try again.')
        }


    }

    const removeModule = (id: string) => {
        setModules(prev => prev.filter(m => m.id !== id))
    }

    return (
        <div className={style.studyPlan}>

            {/* ── Circular chart ── */}
            <CircularProgress
                modules={modules}
                totalCompleted={totalCompletedMinutes}
                totalGoal={totalGoalMinutes}
            />

            {/* ── Modules list ── */}
            <div className={style.moduleList}>
                <div className={style.moduleListHeader}>
                    <span className={style.moduleListTitle}>Study Modules</span>
                    <button className={style.addBtn} onClick={() => setAdding(a => !a)}>
                        <FiPlus /> Add
                    </button>
                </div>

                {/* Add form */}
                {adding && (
                    <div className={style.addForm}>
                        <input
                            type="text"
                            placeholder="Module name..."
                            value={newName}
                            onChange={e => setNewName(e.target.value)}
                            className={style.addInput}
                        />
                        <div className={style.addRow}>
                            <div className={style.minutesWrapper}>
                                <FiClock className={style.minutesIcon} />
                                <input
                                    type="number"
                                    placeholder="Minutes"
                                    value={newMinutes}
                                    onChange={e => setNewMinutes(e.target.value)}
                                    className={style.addInputSmall}
                                />
                            </div>
                            <button className={style.confirmBtn} onClick={addModule}>Add</button>
                        </div>
                    </div>
                )}

                {/* Modules */}
                <div className={style.modules}>
                    {modules.map((m) => {
                        // m.totalTime is fractional for the active module (advances by
                        // 1/60 every second) — fine for the bar's width, but round it
                        // for the "Xm / Ym" label so it doesn't show decimals.
                        const pct = Math.min(100, Math.round((m.totalTime / m.goalMinutes) * 100))
                        const isDone = m.totalTime >= m.goalMinutes
                        const isActive = m.isActive
                        return (
                            <div
                                key={m.id}
                                className={`${style.module} ${isDone ? style.done : ''} ${isActive ? style.active : ''}`}
                            >
                                <div className={style.moduleTop}>
                                    <div className={style.moduleLeft}>
                                        <div className={`${style.moduleDot} ${isDone ? style.dotDone : isActive ? style.dotActive : ''}`}>
                                            {isDone && <FiCheck size={10} />}
                                        </div>
                                        <span className={style.moduleName}>{m.title}</span>
                                    </div>
                                    <div className={style.moduleRight}>
                                        <span className={style.moduleTime}>
                                            {Math.floor(m.totalTime)}m / {m.goalMinutes}m
                                        </span>
                                        <button
                                            className={style.removeBtn}
                                            onClick={() => removeModule(m.id)}
                                        >×</button>
                                    </div>
                                </div>

                                {/* Progress bar */}
                                <div className={style.progressBar}>
                                    <div
                                        className={`${style.progressFill} ${isDone ? style.fillDone : ''}`}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}