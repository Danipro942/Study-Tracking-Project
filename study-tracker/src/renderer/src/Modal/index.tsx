import { useEffect, useRef, ReactNode } from 'react'
import { FiX } from 'react-icons/fi'
import './modal.css'
export default function Modal({
  isOpen,
  onClose,
  title,
  children
}: {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current
    if (isOpen) node?.showModal()
    return () => node?.close()
  }, [isOpen])
  if (!isOpen) return null
  return (
    <dialog
      ref={ref}
      className={title === 'Settings' ? 'preferences' : ''}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={onClose}>
            <FiX />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  )
}
