import Focus from './Focus'
import CameraPosition from './CameraPosition'
import { useEffect, useRef, useState, useContext } from 'react'
import {
  FiRefreshCw,
  FiTarget,
  FiVideo,
  FiCamera,
  FiUser,
  FiLock,
  FiEye,
  FiEyeOff
} from 'react-icons/fi'
import { UserContext } from '@renderer/Context/userContext'
import style from './style.module.css'
import apiClient from '@renderer/api/apiClient'
import { setSession } from '@renderer/utils/SessionStorage'
import { jwtDecode } from 'jwt-decode'
import { UserType } from '@renderer/types/user'
import axios from 'axios'
import { toast } from 'react-toastify'

type Props = {
  setOpen: (open: boolean) => void
}

export default function Settings({ setOpen }: Props) {
  const [section, setSection] = useState('Camera')
  const { user } = useContext(UserContext)

  const [checking, setChecking] = useState(false)
  const [version, setVersion] = useState('')
  useEffect(() => {
    if (section !== 'Updates') return
    window.electron.ipcRenderer
      .invoke('app-version')
      .then(setVersion)
      .catch(() => setVersion(''))
  }, [section])

  const checkUpdates = async () => {
    setChecking(true)
    try {
      await window.electron.ipcRenderer.invoke('check-for-updates')
    } catch {
      toast.error('Couldn’t check for updates. Try restarting Study Tracker.')
    } finally {
      setChecking(false)
    }
  }

  const fileRef = useRef<HTMLInputElement>(null)

  const [preview, setPreview] = useState<string | null>(null)
  const [showCurrent, setShowCurrent] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const { setUser } = useContext(UserContext)

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
  }
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Please fill in all password fields.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match.')
      return
    }

    setChangingPassword(true)
    try {
      await apiClient.put('/user/changePassword', {
        currentPassword,
        newPassword,
        confirmPassword
      })
      toast.success('Password changed successfully.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      // The backend sends { message } via its error handler — surface
      // that instead of a generic failure (e.g. "Current password is incorrect").
      const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined
      toast.error(message ?? 'Failed to change password. Please try again.')
    } finally {
      setChangingPassword(false)
    }
  }

  const handleSave = async () => {
    const file = fileRef.current?.files?.[0]
    if (file) {
      const formData = new FormData()
      formData.append('image', file)
      try {
        const response = await apiClient.post<any>('/user/updateProfile', formData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        })
        setSession(response.data.token)
        const decodeJWT = await jwtDecode<UserType>(response.data.token)
        setUser(decodeJWT)
        setOpen(false)
      } catch (error) {
        toast.error('Upload failed. Try again.')
      }
    }
  }

  return (
    <div className={style.settings}>
      <nav>
        {Object.entries({
          Profile: FiUser,
          Camera: FiVideo,
          'Focus Detection': FiTarget,
          Password: FiLock,
          ...(window.electron?.process.platform === 'darwin' ? { Updates: FiRefreshCw } : {})
        }).map(([name, Icon]) => (
          <button key={name} aria-pressed={section === name} onClick={() => setSection(name)}>
            <Icon />
            {name}
          </button>
        ))}
        <footer>
          <FiUser />
          {user?.username}
        </footer>
      </nav>
      <section>
        <h3>{section}</h3>
        {section === 'Updates' && (
          <div className={style.updates}>
            <h4>Study Tracker {version}</h4>
            <p>Check GitHub for a newer version. You decide when to download it.</p>
            <button
              type="button"
              className={style.saveBtn}
              disabled={checking}
              aria-busy={checking}
              onClick={checkUpdates}
            >
              <FiRefreshCw aria-hidden="true" />
              {checking ? 'Checking…' : 'Check for Updates'}
            </button>
          </div>
        )}
        {section === 'Focus Detection' && <Focus />}
        {section === 'Camera' && <CameraPosition />}
        <div hidden={section !== 'Profile'}>
          {/* ── Avatar ── */}
          <div className={style.avatarSection}>
            <div className={style.avatarWrapper} onClick={() => fileRef.current?.click()}>
              {preview || user?.profilePicture ? (
                <img
                  src={preview ?? user?.profilePicture}
                  alt="Profile"
                  className={style.avatarImg}
                />
              ) : (
                <div className={style.avatarPlaceholder}>
                  <FiUser size={28} />
                </div>
              )}
              <div className={style.avatarOverlay}>
                <FiCamera size={18} />
                <span>Change</span>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className={style.fileInput}
              onChange={handlePhoto}
            />
            <p className={style.avatarName}>{user?.username}</p>
          </div>

          {/* ── Form ── */}
          <div className={style.form}>
            {/* Username */}
            <div className={style.fieldGroup}>
              <label>Username</label>
              <div className={style.inputWrapper}>
                <FiUser className={style.inputIcon} />
                <input
                  type="text"
                  placeholder={user?.username ?? 'New username'}
                  readOnly
                  value={user?.username || ''}
                />
              </div>
            </div>

            {/* Save photo */}
            <button className={style.saveBtn} disabled={!preview} onClick={() => handleSave()}>
              Upload Photo
            </button>
          </div>
        </div>
        <div hidden={section !== 'Password'}>
          <div className={style.form}>
            <div className={style.fieldGroup}>
              <label>Current Password</label>
              <div className={style.inputWrapper}>
                <FiLock className={style.inputIcon} />
                <input
                  type={showCurrent ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <button
                  className={style.eyeBtn}
                  onClick={() => setShowCurrent((p) => !p)}
                  type="button"
                >
                  {showCurrent ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>

            {/* New password */}
            <div className={style.fieldGroup}>
              <label>New Password</label>
              <div className={style.inputWrapper}>
                <FiLock className={style.inputIcon} />
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  className={style.eyeBtn}
                  onClick={() => setShowPass((p) => !p)}
                  type="button"
                >
                  {showPass ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>

            {/* Confirm password */}
            <div className={style.fieldGroup}>
              <label>Confirm Password</label>
              <div className={style.inputWrapper}>
                <FiLock className={style.inputIcon} />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  className={style.eyeBtn}
                  onClick={() => setShowConfirm((p) => !p)}
                  type="button"
                >
                  {showConfirm ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>

            {/* Change password */}
            <button
              className={style.saveBtn}
              onClick={() => handleChangePassword()}
              disabled={changingPassword}
            >
              {changingPassword ? 'Changing...' : 'Change Password'}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
