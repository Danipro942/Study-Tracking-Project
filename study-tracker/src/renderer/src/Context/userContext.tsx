import { createContext, ReactNode, useState } from "react";
import { UserType } from "@renderer/types/user";

type UserContextType = {
    user: UserType | null;
    setUser: (user: UserType | null) => void;
}

type Props = {
    children: ReactNode;
}

export const UserContext = createContext<UserContextType>(
    {} as UserContextType
)

const UserProvider = ({ children }: Props) => {
    const [user, setUser] = useState<UserType | null>(null);
    return (
        <UserContext.Provider value={{ user, setUser }}>
            {children}
        </UserContext.Provider>
    )
}

export default UserProvider;