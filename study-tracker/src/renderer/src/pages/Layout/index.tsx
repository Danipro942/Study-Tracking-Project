import { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { toast, ToastContainer } from 'react-toastify'
import { useNavigate } from 'react-router-dom'
import { TaskContext, emptyTask } from '@renderer/Context/taskContext'
import { UserContext } from '@renderer/Context/userContext'
import { Task } from '@renderer/types/task'
import { setSession } from '@renderer/utils/SessionStorage'
import api from '@renderer/api/apiClient'
import Sidebar from '@renderer/components/Sidebar'
import Workspace from '@renderer/components/Workspace'
import Welcome from '@renderer/components/Welcome'
import Modal from '@renderer/Modal'
import Settings from '@renderer/Modal/Setting'
import { SubjectForm, SubjectIcon, Details } from '@renderer/components/Subjects'

const key = (t: Task) => 'subject-style:' + t._id
function styled(t: Task): Task {
  if (t.icon && t.color) return t
  try {
    const saved = JSON.parse(localStorage.getItem(key(t)) || 'null')
    return saved ? { ...t, icon: saved.icon, color: saved.color } : t
  } catch {
    return t
  }
}
export default function Layout() {
  const { TaskList, setTaskList, taskInfo, setTaskInfo, selectedTask, setSelectedTask } =
    useContext(TaskContext)
  const { user } = useContext(UserContext)
  const navigate = useNavigate()
  const [panel, setPanel] = useState('')
  const [editing, setEditing] = useState<Task>()
  const [autoStart, setAutoStart] = useState(false)
  const [busy, setBusy] = useState(false)
  const lastKey = 'last-subject:' + user?._id
  useEffect(() => {
    let cancelled = false
    api
      .get('/task/tasks')
      .then(({ data }) => {
        if (cancelled) return
        const tasks: Task[] = data.tasks.map(styled)
        setTaskList(tasks)
        setTaskInfo(
          tasks.find((t) => t._id === localStorage.getItem(lastKey)) || tasks[0] || emptyTask
        )
      })
      .catch(() => toast.error('Could not load subjects.'))
    return () => {
      cancelled = true
    }
  }, [lastKey])
  const edit = (task?: Task) => {
    setEditing(task)
    setPanel(task ? 'Edit subject' : 'New subject')
  }
  const save = async (values: Details) => {
    try {
      let task: Task
      if (editing) {
        await api.put('/task/task/' + editing._id, values)
        task = { ...editing, ...values }
      } else {
        const { data } = await api.post('/task/create', values)
        task = { ...data.task, ...values }
        // Older servers create a placeholder regardless of the request body.
        if (data.task.title !== values.title || data.task.description !== values.description)
          await api.put('/task/task/' + task._id, values)
      }
      localStorage.setItem(key(task), JSON.stringify({ color: values.color, icon: values.icon }))
      setTaskList(
        editing ? TaskList.map((t) => (t._id === task._id ? task : t)) : [task, ...TaskList]
      )
      if (taskInfo._id === task._id) setTaskInfo((prev) => ({ ...prev, ...values }))
      if (!editing && !selectedTask) {
        setTaskInfo(task)
        localStorage.setItem(lastKey, task._id)
      }
      setPanel('')
    } catch {
      toast.error('Could not save subject. Please try again.')
    }
  }
  const open = async (next?: Task, start = false) => {
    if (busy) return
    if (!next) return edit()
    if (selectedTask && taskInfo._id === next._id) {
      setPanel('')
      return
    }
    setBusy(true)
    try {
      if (selectedTask) await api.put('/task/task/' + taskInfo._id, { timer: taskInfo.timer })
      const { data } = await api.get('/task/task/' + next._id)
      const current = styled(data.task)
      localStorage.setItem(lastKey, next._id)
      setTaskList(TaskList.map((t) => (t._id === next._id ? current : t)))
      setAutoStart(start)
      setTaskInfo(current)
      setSelectedTask(true)
      setPanel('')
    } catch {
      toast.error('Could not switch subjects. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const home = async (logout = false) => {
    if (busy) return
    setBusy(true)
    try {
      if (selectedTask) {
        const { data } = await api.put('/task/task/' + taskInfo._id, { timer: taskInfo.timer })
        const saved = styled(data.task)
        setTaskList(TaskList.map((t) => (t._id === saved._id ? saved : t)))
        setTaskInfo(saved)
      }
      if (logout) {
        setSession('')
        setTaskList([])
        setTaskInfo(emptyTask)
        navigate('/auth/login')
      }
      setSelectedTask(false)
    } catch {
      toast.error('Could not save your time. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(
    () => () => {
      if (selectedTask)
        void axios.post(import.meta.env.VITE_PYTHON_BACKEND_URL + '/stop_camera').catch(() => {})
    },
    [selectedTask]
  )
  const remove = async (t: Task) => {
    if (!confirm('Delete “' + t.title + '” and its study history?')) return
    try {
      await api.delete('/task/task/' + t._id)
      const rest = TaskList.filter((s) => s._id !== t._id)
      setTaskList(rest)
      localStorage.removeItem(key(t))
      if (taskInfo._id === t._id) {
        setTaskInfo(rest[0] || emptyTask)
        setSelectedTask(false)
      }
    } catch {
      toast.error('Could not delete subject.')
    }
  }
  const pin = async (t: Task) => {
    try {
      await api.put('/task/task/' + t._id, { pinTask: !t.pinTask })
      setTaskList(TaskList.map((s) => (s._id === t._id ? { ...s, pinTask: !t.pinTask } : s)))
      if (taskInfo._id === t._id) setTaskInfo((prev) => ({ ...prev, pinTask: !t.pinTask }))
    } catch {
      toast.error('Could not update pin.')
    }
  }
  return (
    <>
      {!panel && <ToastContainer theme="dark" autoClose={3000} />}
      <div className="shell">
        <Sidebar {...{ open, edit, home, pin, remove, setPanel }} />
        <main>
          {selectedTask ? (
            <Workspace autoStart={autoStart} edit={() => edit(taskInfo)} />
          ) : (
            <Welcome
              start={() => open(TaskList.find((t) => t._id === taskInfo._id) || TaskList[0], true)}
            />
          )}
        </main>
      </div>
      <Modal isOpen={!!panel} title={panel} onClose={() => setPanel('')}>
        <ToastContainer theme="dark" autoClose={3000} />
        {panel === 'Settings' ? (
          <Settings setOpen={() => setPanel('')} />
        ) : panel === 'All Classes' ? (
          <div className="classes">
            {TaskList.map((t) => (
              <button key={t._id} onClick={() => open(t)}>
                <SubjectIcon task={t} />
                {t.title}
                <small>{Math.floor(t.timer / 60)} min</small>
              </button>
            ))}
            <button onClick={() => edit()}>+ New subject</button>
          </div>
        ) : (
          <SubjectForm task={editing} save={save} />
        )}
      </Modal>
    </>
  )
}
