import {Wave} from '@renderer/components/Welcome'
import style from './style.module.css'
import { Outlet } from "react-router-dom";
import { Bounce, ToastContainer } from "react-toastify";


function index() {
    return (
        <div className={style.authContainer}>
            <ToastContainer
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="dark"
                transition={Bounce}
            />
            <Wave/><Outlet />
        </div >
    )
}

export default index