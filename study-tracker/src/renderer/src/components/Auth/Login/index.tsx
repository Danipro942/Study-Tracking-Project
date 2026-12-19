import { Link, useNavigate } from 'react-router-dom'
import { FiUser, FiLock } from 'react-icons/fi'
import style from './style.module.css'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'

import { LoginForm, LoginFormSchema } from '@renderer/Schemas/LoginForm'
import { useLogin } from '@renderer/api/useLogin'
import { setSession } from '@renderer/utils/SessionStorage'
import { toast } from 'react-toastify'
import { AxiosError } from 'axios'
import { ErrorResponse } from '@renderer/types/user'

type Props = {
  isAuth: () => void
}

export default function Login({ isAuth }: Props) {
  const navigate = useNavigate()

  const { mutate } = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<LoginForm>({
    resolver: zodResolver(LoginFormSchema)
  })

  const onSubmit = async (data: LoginForm) => {
    mutate(data, {
      onSuccess: async (data) => {
        setSession(data.token)
        await isAuth()
        navigate('/')
      },
      onError: (err: AxiosError<ErrorResponse>) => {
        console.error('Login failed:', err.response?.data.message)
        toast.error(err.response?.data.message || 'Could not sign in. Please try again.')
      }
    })
  }

  return (
    <div className={style.card}>
      <div className={style.header}>
        <i className="mark" />
        <h1>Welcome back</h1>
        <p>Sign in to continue your session</p>
      </div>

      <div className={style.divider} />

      <form onSubmit={handleSubmit(onSubmit)} className={style.form}>
        <div className={style.fieldGroup}>
          <label>Username</label>
          <div className={style.inputWrapper}>
            <FiUser className={style.inputIcon} />
            <input
              {...register('username')}
              type="text"
              placeholder="Username"
              className={errors.username ? 'inputError' : ''}
            />
          </div>
        </div>

        <div className={style.fieldGroup}>
          <label>Password</label>
          <div className={style.inputWrapper}>
            <FiLock className={style.inputIcon} />
            <input
              {...register('password')}
              type="password"
              placeholder="••••••••"
              className={errors.password ? 'inputError' : ''}
            />
          </div>
        </div>

        {Object.keys(errors).length > 0 && (
          <small role="alert">{Object.values(errors)[0]?.message}</small>
        )}
        <button className={style.submitBtn}>Sign In</button>
      </form>

      <p className={style.footer}>
        Don't have an account? <Link to="/auth/signup">Sign up</Link>
      </p>
    </div>
  )
}
