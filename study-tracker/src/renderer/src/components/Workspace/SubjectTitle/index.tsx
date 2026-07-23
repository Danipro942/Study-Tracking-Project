import apiClient from '@renderer/api/apiClient'
import { TaskContext } from '@renderer/Context/taskContext'
import React, { useContext, useState } from 'react'
import { RiH2 } from 'react-icons/ri'
import { toast } from 'react-toastify'

export default function index() {

    const { setTaskInfo, taskInfo, setTaskList, TaskList } = useContext(TaskContext)

    const updateInfo = async (updateField) => {
        const updatedTask = { ...taskInfo, ...updateField } // Create a new object with the updated field

        setTaskInfo(updatedTask) // Update the context with the new task info
        const newList = TaskList.map((task: any) => task._id === taskInfo._id ? updatedTask : task) // Update the TaskList with the new task info
        setTaskList(newList) // Update the context with the new TaskList

        try {
            await apiClient.put(`/task/task/${taskInfo._id}`, updatedTask) // Send the updated task info to the backend
            toast.success('Task updated successfully!')
        } catch (error) {
            console.error('Error updating task:', error)
            toast.error('Failed to update task. Please try again.')
        }
    }



    return (
        <>
            <h2 contentEditable suppressContentEditableWarning onBlur={(e) => updateInfo({ title: e.currentTarget.textContent || '' })}>
                {taskInfo.title}
            </h2>

            <p contentEditable suppressContentEditableWarning onBlur={(e) => updateInfo({ description: e.currentTarget.textContent || '' })}>{taskInfo.description}</p>
        </>

    )
}
