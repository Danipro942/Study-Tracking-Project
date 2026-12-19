import style from './style.module.css'

import Layout from '../Layout'

export default function index() {
  return (
    <div className={style.dashboardContainer}>
      {/* <WorkSpace /> */}
      <Layout />
    </div>
  )
}
