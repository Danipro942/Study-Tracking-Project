import { useContext } from 'react'
import { UserContext } from '@renderer/Context/userContext'
import { TaskContext } from '@renderer/Context/taskContext'
import { FiPlay, FiArrowRight, FiClock, FiBookOpen } from 'react-icons/fi'
import { SubjectIcon } from '../Subjects'
import art from '@renderer/assets/study.png'
import './home.css'

export function Wave({ active }: { active?: boolean }) {
  return (
    <svg
      className="wave"
      data-active={active}
      aria-hidden
      viewBox="0 0 1200 150"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="flow">
          <stop stopColor="#276bff" stopOpacity=".15" />
          <stop offset=".19" stopColor="#286aff" />
          <stop offset=".54" stopColor="#5950cb" />
          <stop offset=".83" stopColor="#9239fb" />
          <stop offset="1" stopColor="#813fee" stopOpacity=".14" />
        </linearGradient>
        <filter id="haze" x="-10%" y="-100%" width="120%" height="300%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        {/* Three identical periods leave room for the glow on both edges. */}
        <path
          id="arc"
          d={
            active === undefined
              ? 'M-40 65 C 230 -55 439 193 757 100 S 1080 16 1250 39'
              : 'M-1200 75 c200 -56 400 -56 600 0 s400 56 600 0 s400 -56 600 0 s400 56 600 0 s400 -56 600 0 s400 56 600 0'
          }
        />
        <mask id="wave-shape" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="150">
          <g fill="none" stroke="white">
            <use href="#arc" filter="url(#haze)" strokeWidth="20" opacity=".27" />
            <use href="#arc" strokeWidth="1.4" opacity=".52" />
          </g>
        </mask>
      </defs>
      <rect width="1200" height="150" fill="url(#flow)" mask="url(#wave-shape)" />
      {active === undefined && (
        <path d="M660 122 Q860 85 1240 85 Q935 37 660 122" fill="url(#flow)" opacity=".09" />
      )}
    </svg>
  )
}
export default function Welcome({ start }: { start: () => void }) {
  const { user } = useContext(UserContext)
  const { TaskList, taskInfo } = useContext(TaskContext)
  const last = TaskList.find((t) => t._id === taskInfo._id) || TaskList[0]
  const modules = last?.modules || []
  const goal = modules.reduce((n, m) => n + m.goalMinutes, 0)
  const done = modules.reduce((n, m) => n + m.totalTime, 0)
  const progress = goal ? Math.min(100, Math.round((100 * done) / goal)) : 0
  return (
    <section className="home">
      <Wave />
      <div className="greeting">
        <img src={art} alt="" />
        <h1>
          Welcome back, <span>{user?.username}</span>
        </h1>
        <p>Ready to start your session?</p>
        <button className="primary" onClick={start}>
          <FiPlay />
          Start session
        </button>
      </div>
      <div className="summary">
        <button onClick={start}>
          {last ? <SubjectIcon task={last} /> : <FiBookOpen />}
          <span>
            <strong>{last?.title || 'New subject'}</strong>
            <small>
              {last ? 'Resume' : 'Create'} <FiArrowRight />
            </small>
          </span>
        </button>
        <div>
          <FiClock />
          <span>
            Study time<strong>{Math.floor((last?.timer || 0) / 60)} min</strong>
          </span>
        </div>
        <div>
          <i style={{ background: 'conic-gradient(#437bff, #9747ff ' + progress + '%,#27272c 0)' }}>
            <b>{progress}%</b>
          </i>
          <span>
            Module goal
            <small>{goal ? Math.floor(done) + ' / ' + goal + ' min' : 'No goal set'}</small>
          </span>
        </div>
      </div>
    </section>
  )
}
