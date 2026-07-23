import style from './style.module.css'
import { FiSearch } from 'react-icons/fi'
import { FaRegEdit } from "react-icons/fa";
import { TiPinOutline } from "react-icons/ti";
import { VscSparkleFilled } from "react-icons/vsc";
import { IoSettingsOutline } from "react-icons/io5";
import { IoMdLogOut } from "react-icons/io";
import { useContext, useEffect, useState } from 'react';
import { TaskContext } from '@renderer/Context/taskContext';
import apiClient from '@renderer/api/apiClient';
import { Task, TaskType } from '@renderer/types/task';
import { ta } from 'zod/v4/locales';
import { toast } from 'react-toastify';
import { UserContext } from '@renderer/Context/userContext';
import Modal from '@renderer/Modal';
import Settings from '@renderer/Modal/Setting';
import { set } from 'zod';
import { setSession } from '@renderer/utils/SessionStorage';
import { useNavigate } from 'react-router-dom';

import ContextMenuComponent from './ContextMenuComponent'
import { spawn } from 'child_process';
import axios from 'axios';

type Props = {
    setOpen: (open: boolean) => void
    ModalContent: (content: string) => void
}

type Menu = {
    isVisible: boolean; x: number; y: number; activateTaskId
}
export default function Sidebar({ setOpen, ModalContent }: Props) {


    const { setSelectedTask, setTaskInfo, taskInfo, setTaskList, TaskList } = useContext(TaskContext)

    // Context Menu State
    const [contextMenu, setContextMenu] = useState<Menu>({
        isVisible: false,
        x: 0,
        y: 0,
        activateTaskId: null
    })

    useEffect(() => {
        const closeMenu = () => {
            setContextMenu((prev) => ({ ...prev, isVisible: false }))
        };
        window.addEventListener('click', closeMenu)
        return () => window.removeEventListener('click', closeMenu)
    }, [])

    const handleRightClick = (e: React.MouseEvent, task: Task) => {
        e.preventDefault(); // Prevent the default Electron/browser context menu
        setContextMenu({
            isVisible: true,
            x: e.pageX,
            y: e.pageY,
            activateTaskId: task
        })
    }

    const { user } = useContext(UserContext)
    // const [TaskList, setTasksList] = useState<Task[]>([])
    // Search for task
    const [searchTerm, setSearchTerm] = useState<string>('')

    const navigate = useNavigate();


    useEffect(() => {
        const fetchTasks = async () => {
            try {
                const response = await apiClient.get('/task/tasks')
                setTaskList(response.data.tasks)
            } catch (error) {
                console.error(error)
            }
        }

        fetchTasks()
    }, [])



    const savingProcessTime = async (task) => {
        if (taskInfo._id) {
            try {
                await apiClient.put(`/task/task/${taskInfo._id}`, {
                    ...taskInfo,
                    timer: taskInfo.timer
                });
                const response = await apiClient.get(`/task/task/${task._id}`)
                setTaskInfo(response.data.task)
            } catch (error) {
                console.log(error)
                toast.error(`Error saving task time`)
            }
        } else {
            const response = await apiClient.get(`/task/task/${task._id}`)
            setTaskInfo(response.data.task)
        }
    }

    const createNewTask = async () => {
        try {
            const response = await apiClient.post('/task/create')
            setTaskList([...TaskList, response.data.task])
        } catch (error) {
            console.log(error)
            toast.error(`Error creating new task`)
        }
    }

    const deleteTask = async (a) => {
        const task = a.activateTaskId
        const confirmDeletion = confirm('Are you sure you want to delete this task?')
        if (confirmDeletion) {
            try {
                await apiClient.delete(`/task/task/${task._id}`)
                const newList = TaskList.filter((e) => e._id != task._id)
                console.log(newList)
                setTaskList(newList)
            } catch (error) {
                console.log('something went wrong: ', error)
            }
        }
    }

    const filteredTask = TaskList.filter((task) =>
        task.title.toLowerCase().includes(searchTerm.toLowerCase())
    )
    console.log(filteredTask)

    const logout = () => {
        turnOffCamera()
        setSession('')
        navigate('/auth/login')
        setTaskList([])
        setTaskInfo({ title: 'Click this to change the Title 📚', description: 'Click this to change the Description 📚', timer: 0, _id: '', userId: '', createdAt: '', updatedAt: '', pinTask: false })

    }


    const updatePinTask = async (e) => {

        const targetTask = e.activateTaskId

        const newPinState = !targetTask.pinTask


        const updatedTask = { ...targetTask, pinTask: newPinState } // Create a new object with the updated field

        console.log(updatedTask, 'sdasd')
        const newList = TaskList.map((task: any) => task._id === targetTask._id ? updatedTask : task) // Update the TaskList with the new task info
        setTaskList(newList) // Update the context with the new TaskList


        try {
            await apiClient.put(`/task/task/${targetTask._id}`, updatedTask)

        } catch (error) {
            console.log('SOmething went wrong', error)
        }

    }


    const turnOffCamera = async () => {
        try {
            await axios.post(`${import.meta.env.VITE_PYTHON_BACKEND_URL}/stop_camera`)
            console.log('Camera started sucessfully')
        } catch (error) {
            console.log('Failed to start camera ', error)
        }
    }

    return (




        <div className={style.sidebarContainer}>

            <div className={style.ContentSidebar}>
                <form action="" className={style.searchForm}>
                    <div className={style.searchInputWrapper}>
                        <FiSearch className={style.searchIconInside} aria-hidden="true" />
                        <input type="text" placeholder='Search...' onChange={(e) => setSearchTerm(e.target.value)} />
                    </div>
                </form>
                <div className={style.ListOptionsContainer}>
                    <div className={style.sidebarOptions} >
                        <div className={style.listOptions} onClick={() => createNewTask()}>
                            <i><FaRegEdit /></i>
                            <span>New Subject</span>
                        </div>
                        <div className={style.listOptions}>
                            <i><VscSparkleFilled /></i>
                            <span>All Classes</span>
                        </div>
                    </div>

                    <div className={style.ItemList}>
                        <p className={style.sectionLabel}>Subjects</p>

                        {TaskList.length < 1 ? <span className={style.noTask}>There's no subject to study yet!</span> : ''}

                        {[...filteredTask]
                            .sort((a, b) => {
                                if (a.pinTask && !b.pinTask) return -1;
                                if (!a.pinTask && b.pinTask) return 1;
                                return 0;
                            }).map((task) => {
                                const isSelected = taskInfo._id && task._id === taskInfo._id
                                return (
                                    (
                                        <div key={task._id} onContextMenu={(e) => handleRightClick(e, task)} className={`${style.itemClasses} ${isSelected ? style.selected : ''}`} onClick={() => { savingProcessTime(task); setSelectedTask(true); }}>
                                            <span>{task.title}</span>
                                            {task.pinTask ? <i><TiPinOutline /></i> : ''}

                                        </div>
                                    )
                                )
                            })}



                        {contextMenu.isVisible && (
                            <ContextMenuComponent contextMenu={contextMenu} deleteTask={deleteTask} updatePinTask={updatePinTask} />
                        )}


                    </div>

                    <div className={style.OptionsProfile}>
                        <div className={style.ProfileInfo}>
                            <div className={style.ImageProfile}>
                                <img src={user?.profilePicture} alt="Profile" />
                            </div>
                            <div className={style.ProfileName}>
                                <span>{user?.username}</span>
                            </div>
                        </div>

                        <div className={style.ProfileActions}>
                            <div className={style.listActionOptions} onClick={() => { ModalContent('settings'); setOpen(true) }}>
                                <IoSettingsOutline />
                            </div>
                            <div className={style.listActionOptions} onClick={() => logout()}>
                                <IoMdLogOut />
                            </div>

                        </div>
                    </div>
                </div>
            </div>
        </div >
    )
}