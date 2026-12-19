import { useState, useRef, useContext, useEffect } from 'react'
import {
  FiSearch,
  FiHome,
  FiLayers,
  FiEdit,
  FiSettings,
  FiLogOut,
  FiPlus,
  FiMoreHorizontal,
  FiUser,
  FiTrash2
} from 'react-icons/fi'
import { TiPinOutline } from 'react-icons/ti'
import { TaskContext } from '@renderer/Context/taskContext'
import { UserContext } from '@renderer/Context/userContext'
import { Task } from '@renderer/types/task'
import { SubjectIcon } from '../Subjects'
import './sidebar.css'

type Props = {
  open: (t: Task) => void
  edit: (t?: Task) => void
  home: (logout?: boolean) => void
  pin: (t: Task) => void
  remove: (t: Task) => void
  setPanel: (name: string) => void
}
export default function Sidebar({ open, edit, home, pin, remove, setPanel }: Props) {
  const { TaskList, selectedTask, taskInfo } = useContext(TaskContext)
  const { user } = useContext(UserContext)
  const [search, setSearch] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const [menu, setMenu] = useState<{ task: Task; x: number; y: number }>()
  useEffect(() => {
    const dismiss = () => setMenu(undefined)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss()
      if ((e.metaKey || e.ctrlKey) && e.key === 'k' && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    window.addEventListener('click', dismiss)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('click', dismiss)
    }
  }, [])
  function options(e: React.MouseEvent, task: Task) {
    e.preventDefault()
    e.stopPropagation()
    setMenu({
      task,
      x: Math.min(e.clientX, innerWidth - 200),
      y: Math.min(e.clientY, innerHeight - 156)
    })
  }
  const tasks = TaskList.filter((t) => t.title.toLowerCase().includes(search.toLowerCase())).sort(
    (a, b) => Number(!!b.pinTask) - Number(!!a.pinTask)
  )
  return (
    <aside className="rail">
      <button className="brand" onClick={() => home()}>
        <i className="mark" />
        Study Tracker
      </button>
      <label className="finder">
        <FiSearch />
        <input
          type="search"
          placeholder="Search"
          ref={input}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && tasks.length) open(tasks[0])
          }}
        />
        {!search && <kbd>⌘ K</kbd>}
      </label>
      <nav>
        <button aria-current={!selectedTask} onClick={() => home()}>
          <FiHome />
          Home
        </button>
        <button onClick={() => setPanel('All Classes')}>
          <FiLayers />
          All Classes
        </button>
        <button onClick={() => edit()}>
          <FiEdit />
          New Subject
        </button>
      </nav>
      <div className="railCaption">
        Subjects
        <button aria-label="Add subject" onClick={() => edit()}>
          <FiPlus />
        </button>
      </div>
      <section>
        {tasks.map((t) => {
          const active = selectedTask && taskInfo._id === t._id
          return (
            <div
              key={t._id}
              className="subjectRow"
              aria-current={active}
              onContextMenu={(e) => options(e, t)}
            >
              <button title={t.title} onClick={() => open(t)}>
                <SubjectIcon task={t} active={active} />
                <span>{t.title}</span>
                {t.pinTask && <TiPinOutline />}
              </button>
              <button aria-label={'Options for ' + t.title} onClick={(e) => options(e, t)}>
                <FiMoreHorizontal />
              </button>
            </div>
          )
        })}
        {!tasks.length && <small>{search ? 'No matches' : 'Add your first subject above.'}</small>}
      </section>
      <footer>
        <button title="Settings" onClick={() => setPanel('Settings')}>
          {user?.profilePicture ? <img src={user.profilePicture} alt="" /> : <FiUser />}
          <span>{user?.username}</span>
        </button>
        <button aria-label="Settings" onClick={() => setPanel('Settings')}>
          <FiSettings />
        </button>
        <button aria-label="Sign out" onClick={() => home(true)}>
          <FiLogOut />
        </button>
      </footer>
      {menu && (
        <div className="taskMenu" style={{ left: menu.x, top: menu.y }}>
          <button onClick={() => edit(menu.task)}>
            <FiEdit />
            Edit subject
          </button>
          <button onClick={() => pin(menu.task)}>
            <TiPinOutline />
            {menu.task.pinTask ? 'Unpin' : 'Pin'}
          </button>
          <button onClick={() => remove(menu.task)}>
            <FiTrash2 />
            Delete
          </button>
        </div>
      )}
    </aside>
  )
}
