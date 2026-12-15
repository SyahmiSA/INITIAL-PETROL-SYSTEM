import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

import CashierDashboard from './cashierdashboard.jsx'
import OwnerDashboard from './ownerdashboard.jsx'
import { T, font } from './theme'

function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)

  const [authLoading, setAuthLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)

  const [message, setMessage] = useState('')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // ===== AUTHENTICATION INITIALIZATION =====
  useEffect(() => {
    let mounted = true

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return

      console.log('AUTH EVENT:', event)

      setSession(newSession)
      setAuthLoading(false)

      if (event === 'SIGNED_OUT') {
        setProfile(null)
        setProfileLoading(false)
        setMessage('')
      }

      if (event === 'SIGNED_IN') {
        setMessage('')
      }
    })

    async function initializeAuth() {
      try {
        const { data, error } = await supabase.auth.getSession()

        if (!mounted) return

        if (error) {
          throw error
        }

        setSession(data.session)

      } catch (error) {
        if (!mounted) return

        console.error('SESSION ERROR:', error)

        setMessage('Session error: ' + error.message)
        setSession(null)

      } finally {
        if (mounted) {
          setAuthLoading(false)
        }
      }
    }

    initializeAuth()

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // ===== GET USER PROFILE =====
  useEffect(() => {
    let mounted = true

    async function getProfile() {
      if (!session?.user?.id) {
        setProfile(null)
        setProfileLoading(false)
        return
      }

      setProfile(null)
      setProfileLoading(true)
      setMessage('')

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, role')
          .eq('id', session.user.id)
          .maybeSingle()

        if (!mounted) return

        if (error) {
          throw error
        }

        if (!data) {
          throw new Error(
            'No profile found for this account. Please contact the Owner.'
          )
        }

        setProfile(data)
        setMessage('')

        console.log('PROFILE LOADED:', data)

      } catch (error) {
        if (!mounted) return

        console.error('PROFILE ERROR:', error)

        setProfile(null)
        setMessage('Profile error: ' + error.message)

      } finally {
        if (mounted) {
          setProfileLoading(false)
        }
      }
    }

    getProfile()

    return () => {
      mounted = false
    }
  }, [session?.user?.id])

  // ===== LOGIN =====
  async function handleLogin(e) {
    e.preventDefault()

    if (authLoading) return

    setMessage('')
    setAuthLoading(true)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      })

      if (error) {
        throw error
      }

      setSession(data.session)
      setPassword('')
      setMessage('')

      console.log('LOGIN SUCCESS:', data.user?.email)

    } catch (error) {
      console.error('LOGIN ERROR:', error)

      setMessage('Login failed: ' + error.message)
      setSession(null)

    } finally {
      setAuthLoading(false)
    }
  }

  // ===== LOGOUT =====
  async function handleLogout() {
    setAuthLoading(true)
    setMessage('')

    try {
      const { error } = await supabase.auth.signOut()

      if (error) {
        throw error
      }

      setSession(null)
      setProfile(null)
      setProfileLoading(false)
      setPassword('')
      setEmail('')

    } catch (error) {
      console.error('LOGOUT ERROR:', error)

      setMessage('Logout error: ' + error.message)

    } finally {
      setAuthLoading(false)
    }
  }

  // ===== LOADING SCREEN =====
  if (authLoading || profileLoading) {
    return (
      <div style={styles.center}>
        <h2>Loading...</h2>

        <p>Please wait while we prepare your account.</p>
      </div>
    )
  }

  // ===== LOGIN PAGE =====
  if (!session) {
    return (
      <div style={styles.loginBackground}>
        <form style={styles.loginCard} onSubmit={handleLogin}>
          <h1>PETRONAS STATION</h1>

          <p>Management System</p>

          <h2>Welcome Back</h2>

          <label>Email Address</label>

          <input
            style={styles.input}
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Enter email"
            required
          />

          <label>Password</label>

          <input
            style={styles.input}
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter password"
            required
          />

          {message && (
            <p style={styles.error}>
              {message}
            </p>
          )}

          <button style={styles.primaryButton} disabled={authLoading}>
            {authLoading ? 'Logging in...' : 'LOGIN'}
          </button>

          <small>Authorised staff only</small>
        </form>
      </div>
    )
  }

  // ===== PROFILE ERROR =====
  if (!profile) {
    return (
      <div style={styles.center}>
        <h2>Unable to load profile</h2>

        <p>
          {message || 'Unable to retrieve account profile.'}
        </p>

        <button style={styles.logoutButton} onClick={handleLogout}>
          LOGOUT
        </button>
      </div>
    )
  }

  // ===== CASHIER DASHBOARD =====
  if (profile.role === 'cashier') {
    return (
      <CashierDashboard
        profile={profile}
        handleLogout={handleLogout}
      />
    )
  }

  // ===== OWNER DASHBOARD =====
  if (profile.role === 'owner') {
    return (
      <OwnerDashboard
        profile={profile}
        handleLogout={handleLogout}
      />
    )
  }

  // ===== UNAUTHORISED ROLE =====
  return (
    <div style={styles.center}>
      <h2>Unauthorised account role.</h2>

      <button style={styles.logoutButton} onClick={handleLogout}>
        LOGOUT
      </button>
    </div>
  )
}

// ===== APP STYLES =====
const styles = {
  center: { minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', fontFamily: font, color: T.ink, padding: 20, textAlign: 'center', background: T.cream },
  loginBackground: { minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: `radial-gradient(circle at 20% 15%, #dcebdd 0, transparent 45%), radial-gradient(circle at 85% 90%, #ead9b3 0, transparent 40%), ${T.cream}`, fontFamily: font, padding: 20 },
  loginCard: { background: T.card, padding: '40px 36px', borderRadius: 28, width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'left', border: `1px solid ${T.line}`, boxShadow: '0 20px 50px rgba(47, 90, 65, 0.15)' },
  input: { padding: '13px 14px', border: '1.5px solid #cfdcc9', borderRadius: 12, fontSize: 15, marginBottom: 10, width: '100%' },
  primaryButton: { padding: 14, marginTop: 8, background: T.green, color: T.card, border: 'none', borderRadius: 12, fontWeight: 700, letterSpacing: 1 },
  logoutButton: { padding: '12px 22px', marginTop: 14, background: T.greenDark, color: T.card, border: 'none', borderRadius: 12, fontWeight: 700 },
  error: { color: '#8a2f27', background: '#f6dedb', padding: 10, borderRadius: 10, fontSize: 14 }
}

export default App
