import { createHashRouter, RouterProvider, Navigate, Outlet, useNavigate } from "react-router-dom";
import { jwtDecode } from 'jwt-decode'
// Import Pages
import Dashboard from './Dashboard'
import Auth from './Auth'
import Layout from './Layout'
import { useContext, useEffect, useState } from "react";
import Modal from "@renderer/Modal";

import Login from '../components/Auth/Login'
import Signup from "@renderer/components/Auth/Register";
import { isAuth } from "@renderer/utils/isAuth";
import { getSession } from "@renderer/utils/SessionStorage";
import { UserType } from "@renderer/types/user";
import { UserContext } from "@renderer/Context/userContext";


import axios from 'axios'


const AppLayout = () => {
    return (
        <>

            <Layout />
        </>
    )
}
const AppRouter = () => {


    const [authenticated, setAuthenticated] = useState<boolean | null>(null)

    const { setUser } = useContext(UserContext)

    useEffect(() => {
        checkAuthentication()
    }, [])





    const checkAuthentication = async () => {
        const auth = await isAuth()
        if (auth) {
            const session = getSession();
            console.log(session);
            if (session) {
                const decodeJWT = jwtDecode<UserType>(session);
                setUser(decodeJWT)
                setAuthenticated(true)
                // turnOnCamera()
            } else {
                setAuthenticated(false)
            }

        } else {
            setAuthenticated(false)

        }

    }

    if (authenticated === null) {
        return <div>Loading...</div>
    }
    console.log('Authenticated:', authenticated)

    const router = createHashRouter([
        {
            path: '/',
            element: authenticated ? <AppLayout /> : <Navigate to='/auth/login' />
        },
        {
            path: '/auth',
            element: <Auth />,
            children: [
                { path: '', element: <Navigate to='/auth/login' replace /> },
                { path: 'login', element: <Login isAuth={checkAuthentication} /> },
                { path: 'signup', element: <Signup /> }
            ]
        }
    ])


    return <RouterProvider router={router} />
}



export default AppRouter