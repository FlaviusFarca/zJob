import { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './supabaseClient'

const AuthContext = createContext({
  user: null,
  profile: null,
  profileError: null,
  loading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
})

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState(null)
  const [loading, setLoading] = useState(true)
  const profileUserIdRef = useRef(null)
  const profileRequestRef = useRef(0)
  const profilePromiseRef = useRef(null)
  const navigate = useNavigate()

  const fetchProfile = useCallback((userId, force = false) => {
    if (!supabase || !userId) return Promise.resolve()
    if (!force && profileUserIdRef.current === userId) return profilePromiseRef.current || Promise.resolve()
    profileUserIdRef.current = userId
    const requestId = ++profileRequestRef.current
    const request = supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (requestId !== profileRequestRef.current) return

        if (error) {
          console.error('Error fetching profile:', error.message)
          setProfileError(error.message)
          setProfile(null)
          profileUserIdRef.current = null
          profilePromiseRef.current = null
        } else {
          setProfileError(null)
          setProfile(data)
        }
      })
    profilePromiseRef.current = request
    return request
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    /* Get the initial session */
    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null
      setUser(currentUser)
      if (currentUser) {
        fetchProfile(currentUser.id).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })

    /* Listen for auth changes */
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const currentUser = session?.user ?? null
      if (event === 'TOKEN_REFRESHED' && profileUserIdRef.current === currentUser?.id) return
      setUser(currentUser)
      if (currentUser) {
        fetchProfile(currentUser.id, event === 'USER_UPDATED').finally(() => setLoading(false))
      } else {
        profileUserIdRef.current = null
        profileRequestRef.current += 1
        profilePromiseRef.current = null
        setProfile(null)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [fetchProfile])

  const refreshProfile = useCallback(() => {
    if (!user?.id) return Promise.resolve()
    return fetchProfile(user.id, true)
  }, [fetchProfile, user?.id])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
    navigate('/')
  }, [navigate])

  /* Memoize context value to prevent unnecessary re-renders of all consumers */
  const contextValue = useMemo(
    () => ({ user, profile, profileError, loading, signOut, refreshProfile }),
    [user, profile, profileError, loading, signOut, refreshProfile]
  )

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
