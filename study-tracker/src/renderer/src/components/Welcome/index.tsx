import { useContext } from 'react'
import style from './style.module.css'
import { UserContext } from '@renderer/Context/userContext'
type Props = {

}

export default function Welcome({ }: Props) {

    const { user } = useContext(UserContext)
    return (
        <div className={style.container}>

            {/* Texto central */}
            <div className={style.content}>
                <p className={style.greeting}>Welcome back,</p>
                <h1 className={style.username}>{user?.username}</h1>
                <p className={style.subtitle}>Ready to start your session?</p>
            </div>

            {/* Ola de color en el fondo */}


        </div>
    )
}