import { createContext, ReactNode, useState } from 'react'
export const emptyTask: Task = {
  title: '',
  description: '',
  timer: 0,
  _id: '',
  userId: '',
  createdAt: '',
  updatedAt: '',
  pinTask: false,
  modules: []
}
import { Task } from '@renderer/types/task'

type TaskContextType = {
  taskInfo: Task
  setTaskInfo: React.Dispatch<React.SetStateAction<Task>>
  setSelectedTask: (selectedTask: boolean) => void
  selectedTask: boolean
  TaskList: Task[]
  setTaskList: (TaskList: Task[]) => void
}

type Props = {
  children: ReactNode
}

export const TaskContext = createContext<TaskContextType>({} as TaskContextType)

const TaskProvider = ({ children }: Props) => {
  const [taskInfo, setTaskInfo] = useState<Task>(emptyTask)
  const [selectedTask, setSelectedTask] = useState<boolean>(false)
  const [TaskList, setTaskList] = useState<Task[]>([])

  return (
    <TaskContext.Provider
      value={{ taskInfo, setTaskInfo, selectedTask, setSelectedTask, TaskList, setTaskList }}
    >
      {children}
    </TaskContext.Provider>
  )
}

export default TaskProvider
