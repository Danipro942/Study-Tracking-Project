import { createHashRouter, RouterProvider, Navigate } from 'react-router-dom'
import { jwtDecode } from 'jwt-decode'
// Import Pages

import Auth from './Auth'
import Layout from './Layout'
import { useContext, useEffect, useState, useMemo } from 'react'

import Login from '../components/Auth/Login'
import Signup from '@renderer/components/Auth/Register'
import { isAuth } from '@renderer/utils/isAuth'
import { getSession } from '@renderer/utils/SessionStorage'
import { UserType } from '@renderer/types/user'
import { UserContext } from '@renderer/Context/userContext'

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
      const session = getSession()

      if (session) {
        const decodeJWT = jwtDecode<UserType>(session)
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

  console.log('Authenticated:', authenticated)

  const router = useMemo(
    () =>
      createHashRouter([
        {
          path: '/',
          element: authenticated ? <AppLayout /> : <Navigate to="/auth/login" />
        },
        {
          path: '/auth',
          element: <Auth />,
          children: [
            { path: '', element: <Navigate to="/auth/login" replace /> },
            { path: 'login', element: <Login isAuth={checkAuthentication} /> },
            { path: 'signup', element: <Signup isAuth={checkAuthentication} /> }
          ]
        }
      ]),
    [authenticated]
  )
  if (authenticated === null) return <div>Loading…</div>

  return <RouterProvider router={router} />
}

export default AppRouter
