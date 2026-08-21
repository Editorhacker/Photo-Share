import { useEffect, useState } from 'react'
import * as api from './api.js'
import { AuthContext } from './authContext.js'

const STORAGE_KEY = 'photoshare_user'

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  }, [user])

  const login = async (credentials) => {
    setLoading(true)
    setError(null)
    try {
      const { user } = await api.loginUser(credentials)
      setUser(user)
      return user
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const register = async (details) => {
    setLoading(true)
    setError(null)
    try {
      await api.registerUser(details)
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      await api.logoutUser()
    } finally {
      setUser(null)
      localStorage.removeItem(STORAGE_KEY)
    }
  }

  const markDriveConnected = () => {
    setUser((prev) => ({ ...prev, googleDriveConnected: true }))
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, error, login, register, logout, markDriveConnected }}
    >
      {children}
    </AuthContext.Provider>
  )
}
