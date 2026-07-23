import React from 'react'
import style from './style.module.css'
type Props = {
    currentStatus: number
    time: string
}

const index = ({ currentStatus, time }: Props) => {
    return (
        <>
            <div className={`${style.currentStatus} ${currentStatus ? style.studying : style.distracted}`}>
                {currentStatus ? 'Studying' : 'Distracted'}
            </div>
            <span>{time}</span>
        </>
    )
}

export default index