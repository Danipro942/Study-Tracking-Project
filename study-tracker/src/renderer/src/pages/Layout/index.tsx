import { Outlet } from 'react-router-dom'
import SideBar from '../../components/Sidebar'
import style from './style.module.css'
import WorkSpace from '../../components/Workspace'
import Welcome from '@renderer/components/Welcome'
import { JSX, useContext, useState } from 'react'
import { TaskContext } from '@renderer/Context/taskContext'
import Orbit from '@renderer/components/Animation/Orbit'
import Modal from '@renderer/Modal'
import Settings from '@renderer/Modal/Setting'
import { Bounce, ToastContainer } from 'react-toastify'

export default function index() {
    const { selectedTask, setSelectedTask, taskInfo } = useContext(TaskContext)

    const [Open, setOpen] = useState(false)
    const [Modalchildren, setModalchildren] = useState<null | JSX.Element>(null)
    const [ModalTitle, setModalTitle] = useState('')
    const ModalContent = (content) => {
        switch (content) {
            case 'settings':
                setModalTitle('Settings')
                setModalchildren(<Settings setOpen={setOpen} />)
                break;

            default:
                return null
        }
    }
    return (
        <div className={style.Layoutcontainer}>
            <ToastContainer
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick={false}
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="light"
                transition={Bounce}
            />
            <Modal isOpen={Open} onClose={() => setOpen(false)} title={ModalTitle}>
                {Modalchildren}
            </Modal>
            <div className={style.sidebarContainer}>

                <SideBar setOpen={setOpen} ModalContent={ModalContent} />
            </div>
            <div className={style.mainContent}>
                {/* <WorkSpace /> */}
                {selectedTask ? <WorkSpace /> : <Welcome />}
            </div>

            {selectedTask ? <Orbit /> : <div className={style.waveWrapper}>
                <div className={style.waveBlue} />
                <div className={style.wavePurple} />
                <div className={style.waveBlend} />
                <div className={style.waveFade} />
            </div>}
        </div>
    )
}