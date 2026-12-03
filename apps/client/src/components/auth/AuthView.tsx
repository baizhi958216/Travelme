import type { UserPublic } from '@travelme/shared'
import { useEffect, useState } from 'react'
import { api, getOAuthStartUrl, setToken } from '../../lib/api'
import { AppleIcon, GithubIcon, GoogleIcon } from '../ui/BrandIcons'
import { MascotPlane } from '../ui/CartoonArt'

interface AuthViewProps {
  onSuccess: (user: UserPublic) => void
  initialError?: string
}

export function AuthView({ onSuccess, initialError = '' }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState(initialError)
  const [loading, setLoading] = useState(false)
  const [providers, setProviders] = useState<Record<'apple' | 'google' | 'github', boolean>>({
    apple: false,
    google: true,
    github: true,
  })

  useEffect(() => {
    api.oauthProviders()
      .then(res => setProviders(res.providers))
      .catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = mode === 'login'
        ? await api.login({ email, password })
        : await api.register({ email, password, name })
      setToken(res.token)
      onSuccess(res.user)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '操作失败')
    }
    finally {
      setLoading(false)
    }
  }

  async function handleOAuth(provider: 'apple' | 'google' | 'github', label: string) {
    setError('')
    try {
      const res = await api.oauthProviders()
      if (!res.providers[provider]) {
        setError(`尚未配置 ${label} 登录`)
        return
      }
      window.location.href = getOAuthStartUrl(provider)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '无法连接认证服务')
    }
  }

  const hasOAuth = providers.apple || providers.google || providers.github

  return (
    <div className="safe-top safe-bottom min-h-100dvh flex items-center justify-center px-4 py-8">
      <div className="relative max-w-400px w-full overflow-hidden card-soft p-5 sm:p-7">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="animate-float mb-3">
            <MascotPlane className="h-20 w-20" />
          </div>
          <h1 className="m-0 text-2xl text-ink font-extrabold tracking-tight">
            TravelMe
          </h1>
        </div>

        <div className="grid grid-cols-2 mb-5 border border-border rounded-full bg-cream p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`cursor-pointer border-0 rounded-full py-2 text-sm font-semibold transition ${
              mode === 'login' ? 'bg-white text-ink shadow-sm' : 'bg-transparent text-muted'
            }`}
          >
            登录
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError('')
            }}
            className={`cursor-pointer border-0 rounded-full py-2 text-sm font-semibold transition ${
              mode === 'register' ? 'bg-white text-ink shadow-sm' : 'bg-transparent text-muted'
            }`}
          >
            注册账号
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {mode === 'register' && (
            <div>
              <label className="mb-1.5 block pl-1 text-xs text-muted font-semibold">昵称</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="例如：小森 / Alex"
                className="input-soft"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block pl-1 text-xs text-muted font-semibold">邮箱</label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-soft"
            />
          </div>

          <div>
            <label className="mb-1.5 block pl-1 text-xs text-muted font-semibold">密码</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="至少 6 位"
              className="input-soft"
            />
          </div>

          {error && (
            <div className="rounded-2xl bg-sakura-soft px-3.5 py-2.5 text-xs text-sakura-dark font-medium">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="mt-2 w-full btn-primary py-3 text-15px">
            {loading ? '请稍候...' : mode === 'login' ? '登录' : '注册'}
          </button>
        </form>

        {hasOAuth && (
          <>
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[11px] text-muted">或</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <div className="flex gap-2.5">
              {providers.apple && (
                <button
                  type="button"
                  onClick={() => handleOAuth('apple', 'Apple ID')}
                  aria-label="Apple ID 登录"
                  className="h-11 flex flex-1 cursor-pointer items-center justify-center border-[1.5px] border-border rounded-2xl bg-surface text-ink transition active:scale-97 hover:border-ink/40 hover:bg-cream/60"
                >
                  <AppleIcon />
                </button>
              )}
              {providers.google && (
                <button
                  type="button"
                  onClick={() => handleOAuth('google', 'Google')}
                  aria-label="Google 登录"
                  className="h-11 flex flex-1 cursor-pointer items-center justify-center border-[1.5px] border-border rounded-2xl bg-surface text-ink transition active:scale-97 hover:border-ink/40 hover:bg-cream/60"
                >
                  <GoogleIcon />
                </button>
              )}
              {providers.github && (
                <button
                  type="button"
                  onClick={() => handleOAuth('github', 'GitHub')}
                  aria-label="GitHub 登录"
                  className="h-11 flex flex-1 cursor-pointer items-center justify-center border-[1.5px] border-border rounded-2xl bg-surface text-ink transition active:scale-97 hover:border-ink/40 hover:bg-cream/60"
                >
                  <GithubIcon />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
