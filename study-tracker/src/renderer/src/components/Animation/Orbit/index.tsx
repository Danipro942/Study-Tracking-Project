import style from './style.module.css'

export default function Orbit() {
    return (
        <div className={style.background}>
            <div className={style.orb1} />
            <div className={style.orb2} />
        </div>
    )
}