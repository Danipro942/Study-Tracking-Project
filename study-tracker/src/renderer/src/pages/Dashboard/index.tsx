import style from './style.module.css'
import WorkSpace from '../../components/Workspace'
import Welcome from '@renderer/components/Welcome'

export default function index() {
  return (
    <div className={style.dashboardContainer}>
      {/* <WorkSpace /> */}
      <Welcome />
    </div>
  )
}
