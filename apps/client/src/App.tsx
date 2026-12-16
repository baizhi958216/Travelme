import type { UserPublic } from '@travelme/shared'
import { Compass } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AuthView } from './components/auth/AuthView'
import { JoinTripModal } from './components/trips/JoinTripModal'
import { TripListView } from './components/trips/TripListView'
import { TripWorkspace } from './components/workspace/TripWorkspace'
import { api, getToken, setToken } from './lib/api'

function clearJoinParamFromUrl() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('join'))
    return
  url.searchParams.delete('join')
  const next = `${url.pathname}${url.search}${url.hash}`
  window.history.replaceState(null, '', next)
}

export function App() {
  const [user, setUser] = useState<UserPublic | null>(null)
  const [checking, setChecking] = useState(true)
  const [activeTripId, setActiveTripId] = useState<string | null>(null)
  const [navDir, setNavDir] = useState<'initial' | 'forward' | 'back'>('initial')
  const [pendingJoinCode, setPendingJoinCode] = useState<string>('')
  const [showAuthInviteModal, setShowAuthInviteModal] = useState(false)
  const [authError, setAuthError] = useState<string>('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const join = params.get('join')
    if (join) {
      setPendingJoinCode(join.trim().toUpperCase())
      setShowAuthInviteModal(true)
    }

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
    setNavDir('initial')
  }

  function handleSelectTrip(tripId: string) {
    setNavDir('forward')
    setActiveTripId(tripId)
  }

  function handleBackToTrips() {
    setNavDir('back')
    setActiveTripId(null)
  }

  function handleConsumeJoinCode() {
    setPendingJoinCode('')
    setShowAuthInviteModal(false)
    clearJoinParamFromUrl()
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

  if (!user) {
    return (
      <div key="auth" className="tm-page-enter">
        <AuthView onSuccess={setUser} initialError={authError} />
        {pendingJoinCode && showAuthInviteModal && (
          <JoinTripModal
            initialCode={pendingJoinCode}
            isAuthenticated={false}
            onClose={handleConsumeJoinCode}
            onJoined={handleSelectTrip}
            onRequestLogin={() => setShowAuthInviteModal(false)}
          />
        )}
      </div>
    )
  }

  if (activeTripId) {
    return (
      <div key={`trip-${activeTripId}`} className="tm-slide-forward">
        <TripWorkspace
          tripId={activeTripId}
          user={user}
          onBack={handleBackToTrips}
        />
      </div>
    )
  }

  return (
    <div key="trips-home" className={navDir === 'back' ? 'tm-slide-back' : 'tm-page-enter'}>
      <TripListView
        user={user}
        onUpdateUser={setUser}
        onSelectTrip={handleSelectTrip}
        onLogout={handleLogout}
        initialJoinCode={pendingJoinCode}
        onJoinCodeConsumed={handleConsumeJoinCode}
      />
    </div>
  )
}
