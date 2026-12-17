
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

import CashierDashboard from './CashierDashboard'
import OwnerDashboard from './OwnerDashboard'
import { T, font } from './theme'

function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)

  const [authLoading, setAuthLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)

  const [message, setMessage] = useState('')
  const [authMode, setAuthMode] = useState('login')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // AUTH INITIALIZATION
  useEffect(() => {
    let mounted = true

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return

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

        if (error) throw error
        if (!mounted) return

        setSession(data.session)
      } catch (error) {
        if (!mounted) return

        setMessage('Session error: ' + error.message)
        setSession(null)
      } finally {
        if (mounted) setAuthLoading(false)
      }
    }

    initializeAuth()

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // LOAD PROFILE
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
          .select('id, full_name, role, is_approved, approval_status')
          .eq('id', session.user.id)
          .maybeSingle()

        if (!mounted) return
        if (error) throw error

        if (!data) {
          throw new Error(
            'No profile found. Please contact the Owner.'
          )
        }

        setProfile(data)
      } catch (error) {
        if (!mounted) return

        console.error('PROFILE ERROR:', error)
        setProfile(null)
        setMessage('Profile error: ' + error.message)
      } finally {
        if (mounted) setProfileLoading(false)
      }
    }

    getProfile()

    return () => {
      mounted = false
    }
  }, [session?.user?.id])

  // LOGIN
  async function handleLogin(e) {
    e.preventDefault()

    setMessage('')
    setAuthLoading(true)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password
      })

      if (error) throw error

      setSession(data.session)
      setPassword('')
    } catch (error) {
      console.error('LOGIN ERROR:', error)
      setMessage('Login failed: ' + error.message)
      setSession(null)
    } finally {
      setAuthLoading(false)
    }
  }

  // CASHIER SELF REGISTRATION
  async function handleSignUp(e) {
    e.preventDefault()
    setMessage('')

    if (password.length < 8) {
      setMessage('Password must contain at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setMessage('Passwords do not match.')
      return
    }

    setAuthLoading(true)

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim()
          }
        }
      })

      if (error) throw error

      setPassword('')
      setConfirmPassword('')
      setFullName('')

      if (data.session) {
        setSession(data.session)
        setMessage('')
      } else {
        setAuthMode('login')
        setMessage(
          'Registration submitted! Please confirm your email if requested. Your account is waiting for Owner approval.'
        )
      }
    } catch (error) {
      console.error('SIGN UP ERROR:', error)
      setMessage('Registration failed: ' + error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  // LOGOUT
  async function handleLogout() {
    setAuthLoading(true)
    setMessage('')

    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error

      setSession(null)
      setProfile(null)
      setPassword('')
      setConfirmPassword('')
      setEmail('')
      setFullName('')
      setAuthMode('login')
    } catch (error) {
      setMessage('Logout error: ' + error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  // LOADING
  if (authLoading || profileLoading) {
    return (
      <div style={styles.center}>
        <h2>Loading...</h2>
        <p>Please wait while we prepare your account.</p>
      </div>
    )
  }

  // LOGIN AND SIGN UP
  if (!session) {
    return (
      <div style={styles.loginBackground}>
        <form
          style={styles.loginCard}
          onSubmit={authMode === 'login' ? handleLogin : handleSignUp}
        >
          <h1>PETRONAS STATION</h1>
          <p>Management System</p>

          {authMode === 'login' ? (
            <>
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

              {message && <p style={styles.info}>{message}</p>}

              <button style={styles.primaryButton} disabled={authLoading}>
                {authLoading ? 'Please wait...' : 'LOGIN'}
              </button>

              <small style={styles.centerText}>
                Don't have an account?
              </small>

              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => {
                  setMessage('')
                  setAuthMode('signup')
                }}
              >
                CREATE CASHIER ACCOUNT
              </button>

              <small style={styles.centerText}>
                Authorised staff only
              </small>
            </>
          ) : (
            <>
              <h2>Create Cashier Account</h2>

              <p style={styles.muted}>
                New accounts require Owner approval before access.
              </p>

              <label>Full Name</label>
              <input
                style={styles.input}
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Enter full name"
                required
              />

              <label>Email Address</label>
              <input
                style={styles.input}
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Enter email"
                required
              />

              <label>Password (minimum 8 characters)</label>
              <input
                style={styles.input}
                type="password"
                minLength={8}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Create password"
                required
              />

              <label>Confirm Password</label>
              <input
                style={styles.input}
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                required
              />

              {message && <p style={styles.error}>{message}</p>}

              <button style={styles.primaryButton} disabled={authLoading}>
                {authLoading ? 'Creating account...' : 'SIGN UP'}
              </button>

              <small style={styles.centerText}>
                Already have an account?
              </small>

              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => {
                  setMessage('')
                  setAuthMode('login')
                }}
              >
                BACK TO LOGIN
              </button>
            </>
          )}
        </form>
      </div>
    )
  }

  // PROFILE ERROR
  if (!profile) {
    return (
      <div style={styles.center}>
        <h2>Unable to load profile</h2>
        <p>{message || 'Unable to retrieve account profile.'}</p>
        <button style={styles.logoutButton} onClick={handleLogout}>
          LOGOUT
        </button>
      </div>
    )
  }

  // OWNER
  if (profile.role === 'owner') {
    return (
      <OwnerDashboard
        profile={profile}
        handleLogout={handleLogout}
      />
    )
  }

  // CASHIER APPROVAL CHECK
  if (profile.role === 'cashier' && !profile.is_approved) {
    const rejected = profile.approval_status === 'rejected'

    return (
      <div style={styles.center}>
        <div style={styles.pendingCard}>
          <h1>
            {rejected ? 'Registration Rejected' : 'Account Pending'}
          </h1>

          <p>
            {rejected
              ? 'Your registration was not approved. Please contact the station Owner.'
              : 'Your account has been created successfully and is waiting for Owner approval.'}
          </p>

          {!rejected && (
            <p style={styles.muted}>
              You will be able to access the Cashier Dashboard after approval.
            </p>
          )}

          <button style={styles.logoutButton} onClick={handleLogout}>
            LOGOUT
          </button>
        </div>
      </div>
    )
  }

  // APPROVED CASHIER
  if (profile.role === 'cashier') {
    return (
      <CashierDashboard
        profile={profile}
        handleLogout={handleLogout}
      />
    )
  }

  // UNAUTHORISED
  return (
    <div style={styles.center}>
      <h2>Unauthorised account role.</h2>
      <button style={styles.logoutButton} onClick={handleLogout}>
        LOGOUT
      </button>
    </div>
  )
}

const styles = {
  center: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    fontFamily: font,
    color: T.ink,
    padding: 20,
    textAlign: 'center',
    background: T.cream
  },
  loginBackground: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    background: `radial-gradient(circle at 20% 15%, #dcebdd 0, transparent 45%), radial-gradient(circle at 85% 90%, #ead9b3 0, transparent 40%), ${T.cream}`,
    fontFamily: font,
    padding: 20
  },
  loginCard: {
    background: T.card,
    padding: '40px 36px',
    borderRadius: 28,
    width: '100%',
    maxWidth: 420,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    textAlign: 'left',
    border: `1px solid ${T.line}`,
    boxShadow: '0 20px 50px rgba(47, 90, 65, 0.15)'
  },
  input: {
    padding: '13px 14px',
    border: '1.5px solid #cfdcc9',
    borderRadius: 12,
    fontSize: 15,
    marginBottom: 10,
    width: '100%'
  },
  primaryButton: {
    padding: 14,
    marginTop: 8,
    background: T.green,
    color: T.card,
    border: 'none',
    borderRadius: 12,
    fontWeight: 700,
    letterSpacing: 1
  },
  secondaryButton: {
    padding: 13,
    background: T.mint,
    color: T.greenDark,
    border: `1px solid ${T.line}`,
    borderRadius: 12,
    fontWeight: 700
  },
  logoutButton: {
    padding: '12px 22px',
    marginTop: 14,
    background: T.greenDark,
    color: T.card,
    border: 'none',
    borderRadius: 12,
    fontWeight: 700
  },
  error: {
    color: '#8a2f27',
    background: '#f6dedb',
    padding: 10,
    borderRadius: 10,
    fontSize: 14
  },
  info: {
    color: T.greenDark,
    background: T.mint,
    padding: 10,
    borderRadius: 10,
    fontSize: 14
  },
  muted: {
    color: T.muted,
    fontSize: 14
  },
  centerText: {
    textAlign: 'center',
    marginTop: 8
  },
  pendingCard: {
    background: T.card,
    padding: 32,
    borderRadius: 22,
    maxWidth: 440,
    border: `1px solid ${T.line}`,
    boxShadow: T.shadow
  }
}

export default App
