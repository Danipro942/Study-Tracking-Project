import { useEffect } from 'react'
import { FiX } from 'react-icons/fi'
import style from './style.module.css'

type Props = {
    isOpen: boolean
    onClose: () => void
    title?: string
    children: React.ReactNode
}

export default function Modal({ isOpen, onClose, title, children }: Props) {

    // Cierra con Escape
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
    }, [onClose])

    if (!isOpen) return null

    return (
        <div className={style.overlay} onClick={onClose}>
            <div className={style.modal} onClick={e => e.stopPropagation()}>


                {/* Header */}
                <div className={style.header}>
                    <h2 className={style.title}>{title}</h2>
                    <button className={style.closeBtn} onClick={onClose}>
                        <FiX />
                    </button>
                </div>

                <div className={style.divider} />

                {/* Content */}
                <div className={style.content}>
                    {children}
                </div>

            </div>
        </div>
    )
}