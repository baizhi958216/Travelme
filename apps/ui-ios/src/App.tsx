import type { UserPublic } from '@travelme/shared'
import { api, getToken, setToken } from '@travelme/client-core'
import { useEffect, useRef, useState } from 'react'
import { AuthView } from './components/auth/AuthView'
import { JoinTripModal } from './components/trips/JoinTripModal'
import { TripListView } from './components/trips/TripListView'
import { BrandLogo } from './components/ui/BrandLogo'
import { TripWorkspace } from './components/workspace/TripWorkspace'
import { useSwipeBack } from './hooks/useSwipeBack'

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
  const [pendingJoinCode, setPendingJoinCode] = useState<string>('')
  const [showAuthInviteModal, setShowAuthInviteModal] = useState(false)
  const [authError, setAuthError] = useState<string>('')
  const homeScrollYRef = useRef(0)

  function restoreHomeScroll() {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: homeScrollYRef.current })
    })
  }

  const swipeBack = useSwipeBack({
    onBack: () => {
      setActiveTripId(null)
      restoreHomeScroll()
    },
    disabled: !activeTripId,
  })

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
    homeScrollYRef.current = 0
  }

  function handleSelectTrip(tripId: string) {
    homeScrollYRef.current = window.scrollY
    swipeBack.reset()
    setActiveTripId(tripId)
  }

  function handleBackToTrips() {
    swipeBack.reset()
    setActiveTripId(null)
    restoreHomeScroll()
  }

  function handleConsumeJoinCode() {
    setPendingJoinCode('')
    setShowAuthInviteModal(false)
    clearJoinParamFromUrl()
  }

  if (checking) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-canvas">
        <BrandLogo className="h-12 w-12 animate-pulse drop-shadow-sm" />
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

  return (
    <>
      {/* Keep TripListView visible underneath (zero transform!) so swiping back reveals the real home screen */}
      <div
        className={activeTripId ? 'pointer-events-none select-none' : undefined}
        aria-hidden={Boolean(activeTripId)}
      >
        <TripListView
          user={user}
          onUpdateUser={setUser}
          onSelectTrip={handleSelectTrip}
          onLogout={handleLogout}
          initialJoinCode={pendingJoinCode}
          onJoinCodeConsumed={handleConsumeJoinCode}
        />
      </div>

      {activeTripId && (
        <div
          key={`trip-${activeTripId}`}
          ref={swipeBack.targetRef}
          className="tm-slide-forward fixed inset-0 z-40 overflow-y-auto overscroll-y-contain bg-canvas"
        >
          <TripWorkspace
            tripId={activeTripId}
            user={user}
            onBack={handleBackToTrips}
          />
        </div>
      )}
    </>
  )
}
