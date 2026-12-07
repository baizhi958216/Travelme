import type { UserPublic } from '@travelme/shared'
import { Compass } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AuthView } from './components/auth/AuthView'
import { TripListView } from './components/trips/TripListView'
import { TripWorkspace } from './components/workspace/TripWorkspace'
import { api, getToken, setToken } from './lib/api'

export function App() {
  const [user, setUser] = useState<UserPublic | null>(null)
  const [checking, setChecking] = useState(true)
  const [activeTripId, setActiveTripId] = useState<string | null>(null)
  const [pendingJoinCode, setPendingJoinCode] = useState<string>('')
  const [authError, setAuthError] = useState<string>('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const join = params.get('join')
    if (join)
      setPendingJoinCode(join.toUpperCase())

    if (window.location.hash.length > 1) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1))
      const oauthToken = hashParams.get('oauth_token')
      const oauthError = hashParams.get('oauth_error')
      if (oauthToken) {
        setToken(oauthToken)
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
      }
      else if (oauthError) {
        setAuthError(oauthError)
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
      }
    }

    if (!getToken()) {
      setChecking(false)
      return
    }

    api.me()
      .then(res => setUser(res.user))
      .catch(() => setToken(null))
      .finally(() => setChecking(false))
  }, [])

  function handleLogout() {
    setToken(null)
    setUser(null)
    setActiveTripId(null)
  }

  if (checking) {
    return (
      <div className="min-h-100dvh flex flex-col items-center justify-center gap-3 bg-canvas">
        <div className="h-11 w-11 flex items-center justify-center rounded-full bg-obsidian text-white">
          <Compass className="h-5 w-5 animate-spin" style={{ animationDuration: '2.5s' }} />
        </div>
        <span className="text-xs text-muted font-medium">正在加载 TravelMe...</span>
      </div>
    )
  }

  if (!user)
    return <AuthView onSuccess={setUser} initialError={authError} />

  if (activeTripId) {
    return (
      <TripWorkspace
        tripId={activeTripId}
        user={user}
        onBack={() => setActiveTripId(null)}
      />
    )
  }

  return (
    <TripListView
      user={user}
      onSelectTrip={setActiveTripId}
      onLogout={handleLogout}
      initialJoinCode={pendingJoinCode}
    />
  )
}
