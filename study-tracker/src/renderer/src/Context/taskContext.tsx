import { createContext, ReactNode, useState } from 'react'
import { TaskType } from '@renderer/types/task';
import { Task } from '@renderer/types/task';

type TaskContextType = {
    taskInfo: Task;
    setTaskInfo: (taskInfo: Task) => void;
    setSelectedTask: (selectedTask: boolean) => void;
    selectedTask: boolean;
    TaskList: Task[];
    setTaskList: (TaskList: Task[]) => void;
}

type Props = {
    children: ReactNode;
}

export const TaskContext = createContext<TaskContextType>(
    {} as TaskContextType
)

const TaskProvider = ({ children }: Props) => {
    const [taskInfo, setTaskInfo] = useState<Task>({ title: 'Click this to change the Title 📚', description: 'Click this to change the Description 📚', timer: 0, _id: '', userId: '', createdAt: '', updatedAt: '' });
    const [selectedTask, setSelectedTask] = useState<boolean>(false);
    const [TaskList, setTaskList] = useState<Task[]>([])

    return (
        <TaskContext.Provider value={{ taskInfo, setTaskInfo, selectedTask, setSelectedTask, TaskList, setTaskList }}>
            {children}
        </TaskContext.Provider>
    );
}

export default TaskProvider;