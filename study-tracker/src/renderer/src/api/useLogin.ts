import axios, { AxiosError } from 'axios';
import { UserToken } from '@renderer/types/user';
import { useMutation } from '@tanstack/react-query'


type LoginUser = {
    username: string;
    password: string;
}

const postUserLogin = async (dataUser: LoginUser) => {
    const URL = `${import.meta.env.VITE_BACKEND_URL}/api/auth/login`;
    const response = await axios.put<UserToken>(URL, dataUser);
    return response.data;
}

export const useLogin = () => {
    return useMutation<UserToken, AxiosError<{message:string}>, LoginUser>({
        mutationFn: postUserLogin,
    });
}