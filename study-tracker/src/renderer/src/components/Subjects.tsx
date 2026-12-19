import { useState } from 'react'
import {
  FiBookOpen,
  FiCode,
  FiGlobe,
  FiMusic,
  FiPenTool,
  FiPieChart,
  FiCpu,
  FiActivity,
  FiCamera,
  FiFeather,
  FiCheck
} from 'react-icons/fi'
import { TbAtom, TbMathFunction, TbFlask, TbLanguage, TbPlant, TbGavel } from 'react-icons/tb'
import { Task } from '@renderer/types/task'

const icons = {
  Book: FiBookOpen,
  Calculus: TbMathFunction,
  Physics: TbAtom,
  Design: FiPenTool,
  Programming: FiCode,
  Chemistry: TbFlask,
  Biology: TbPlant,
  Music: FiMusic,
  Geography: FiGlobe,
  Languages: TbLanguage,
  Economics: FiPieChart,
  Engineering: FiCpu,
  Medicine: FiActivity,
  Photography: FiCamera,
  Writing: FiFeather,
  Law: TbGavel
}
const colors = {
  Purple: '#b181ff',
  Blue: '#60a2ff',
  Pink: '#fa85bb',
  Mint: '#56d4b2',
  Amber: '#ffbf62',
  Coral: '#ff8376',
  Sky: '#61d6fa',
  Silver: '#c8cbd7'
}
export type Details = { title: string; description: string; icon: string; color: string }
type Subject = Pick<Task, 'title' | 'icon' | 'color'>
function defaults(title: string) {
  const name = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const rules: [RegExp, keyof typeof icons, keyof typeof colors][] = [
    [/calc|math|algebra|matemat/, 'Calculus', 'Purple'],
    [/physic|fisica/, 'Physics', 'Blue'],
    [/design|diseno|arte/, 'Design', 'Pink'],
    [/code|progra|computer/, 'Programming', 'Mint'],
    [/chem|quim/, 'Chemistry', 'Sky'],
    [/biolog/, 'Biology', 'Mint'],
    [/music/, 'Music', 'Amber'],
    [/language|idioma|english/, 'Languages', 'Coral']
  ]
  const rule = rules.find(([pattern]) => pattern.test(name))
  return { icon: rule?.[1] ?? 'Book', color: rule?.[2] ?? 'Purple' }
}
export function SubjectIcon({ task, active = false }: { task: Subject; active?: boolean }) {
  const base = defaults(task.title)
  const Icon = icons[task.icon as keyof typeof icons] || icons[base.icon]
  return (
    <Icon
      aria-hidden
      style={{
        color: active ? colors[task.color as keyof typeof colors] || colors[base.color] : undefined
      }}
    />
  )
}
export function SubjectForm({
  task,
  save
}: {
  task?: Task
  save: (values: Details) => Promise<void>
}) {
  const [title, setTitle] = useState(task?.title || '')
  const [description, setDescription] = useState(task?.description || '')
  const [icon, setIcon] = useState(task?.icon)
  const [color, setColor] = useState(task?.color)
  const [busy, setBusy] = useState(false)
  const auto = defaults(title)
  const details = {
    title: title.trim(),
    description: description.trim(),
    icon: icon || auto.icon,
    color: color || auto.color
  }
  return (
    <form
      className="subjectForm"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!details.title || busy) return
        setBusy(true)
        try {
          await save(details)
        } finally {
          setBusy(false)
        }
      }}
    >
      <label>
        Subject name
        <input
          autoFocus
          required
          value={title}
          placeholder="Calculus"
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Description
        <input
          value={description}
          placeholder="What are you studying?"
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <div>
        Subject icon
        <div className="choices">
          {Object.entries(icons).map(([name, Icon]) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={name === details.icon}
              onClick={() => setIcon(name)}
              style={{
                color:
                  name === details.icon ? colors[details.color as keyof typeof colors] : undefined
              }}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div>
        Active icon color
        <div className="choices swatches">
          {Object.entries(colors).map(([name, hex]) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={name === details.color}
              onClick={() => setColor(name)}
              style={{ background: hex }}
            >
              {name === details.color && <FiCheck />}
            </button>
          ))}
        </div>
      </div>
      <button className="primary" disabled={!details.title || busy}>
        {busy ? 'Saving…' : task ? 'Save changes' : 'Create subject'}
      </button>
    </form>
  )
}
