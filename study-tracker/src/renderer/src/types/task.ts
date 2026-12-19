export type TaskType = {
    title: string,
    description: string,
}
export type Module = {
    title: string
    goalMinutes: number
    completedMinutes: number
    totalTime: number
    isActive: boolean
    id: any
}

export type Task = {
    icon?: string
    color?: string
    title: string
    description: string
    timer: number
    _id: any
    userId: any,
    createdAt: string,
    updatedAt: string
    pinTask: boolean
    modules: Module[]
}

