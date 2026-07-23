import { Link, useNavigate } from 'react-router-dom'
import { FiMail, FiLock, FiUser } from 'react-icons/fi'
import { zodResolver } from "@hookform/resolvers/zod";

import style from './style.module.css'
import { useForm } from 'react-hook-form';
import { RegisterForm, RegisterFormSchema } from '@renderer/Schemas/RegisterForm'
import useRegister from '@renderer/api/useRegister';
import { setSession } from '@renderer/utils/SessionStorage';
import { isAuth } from '@renderer/utils/isAuth';
import { toast } from 'react-toastify';
import { jwtDecode } from 'jwt-decode';
import { UserType } from '@renderer/types/user';
import { useContext } from 'react';
import { UserContext } from '@renderer/Context/userContext';

export default function Signup() {

    const { mutate } = useRegister();
    const navigate = useNavigate();

    const { setUser } = useContext(UserContext)

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterForm>({
        resolver: zodResolver(RegisterFormSchema),
    });

    const onSubmit = async (data: RegisterForm) => {
        mutate(data, {
            onSuccess: async (data) => {
                setSession(data.token);
                await isAuth();
                const decodeJWT = jwtDecode<UserType>(data.token)
                setUser(decodeJWT)
                navigate('/')
                toast.success('Registration successful!');
            },
            onError: (err) => {
                toast.error(err.response?.data.message);
            }
        })
    }

    console.log(errors)
    return (
        <div className={style.card}>
            <div className={style.header}>
                <h1>Create account</h1>
                <p>Start tracking your study sessions</p>
            </div>

            <div className={style.divider} />

            <form onSubmit={handleSubmit(onSubmit)} className={style.form}>
                <div className={style.fieldGroup}>
                    <label>Name</label>
                    <div className={style.inputWrapper}>
                        <FiUser className={style.inputIcon} />
                        <input {...register('username')} type="text" placeholder="Username" className={errors.username ? 'inputError' : ''} />
                    </div>
                </div>

                <div className={style.fieldGroup}>
                    <label>Email</label>
                    <div className={style.inputWrapper}>
                        <FiMail className={style.inputIcon} />
                        <input {...register('email')} type="email" placeholder="you@example.com" className={errors.email ? 'inputError' : ''} />
                    </div>
                </div>

                <div className={style.fieldGroup}>
                    <label>Password</label>
                    <div className={style.inputWrapper}>
                        <FiLock className={style.inputIcon} />
                        <input {...register('password')} type="password" placeholder="••••••••" className={errors.password ? 'inputError' : ''} />
                    </div>
                    <div className={style.fieldGroup}>
                        <label>Confirm Password</label>
                        <div className={style.inputWrapper}>
                            <FiLock className={style.inputIcon} />
                            <input {...register('confirmPassword')} type="password" placeholder="••••••••" className={errors.confirmPassword ? 'inputError' : ''} />
                        </div>
                    </div>
                </div>

                <button className={style.submitBtn}>Create Account</button>
            </form>

            <p className={style.footer}>
                Already have an account? <Link to="/auth/login">Sign in</Link>
            </p>
        </div>
    )
}