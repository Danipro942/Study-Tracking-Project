import { TiPinOutline } from 'react-icons/ti'
import { FiTrash2 } from 'react-icons/fi'
import style from './style.module.css'

type Menu = {
    isVisible: boolean
    x: number
    y: number
    activateTaskId: any
}

type Props = {
    contextMenu: Menu;
    updatePinTask: (e) => void
    deleteTask: (e) => void
}

export default function ContextMenuComponent({ contextMenu, updatePinTask, deleteTask }: Props) {

    return (
        <div

            className={style.menu}
            style={{ top: contextMenu.y, left: contextMenu.x }}
        >
            <button className={style.item} onClick={() => updatePinTask(contextMenu)}>
                <TiPinOutline className={style.icon} />
                <span>Pin Subject</span>
            </button>

            <div className={style.divider} />

            <button className={`${style.item} ${style.danger}`} onClick={() => deleteTask(contextMenu)}>
                <FiTrash2 className={style.icon} />
                <span>Delete Subject</span>
            </button>
        </div>
    )
}