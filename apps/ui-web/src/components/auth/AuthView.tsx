import type { UserPublic } from '@travelme/shared'
import { api, getOAuthStartUrl, setToken } from '@travelme/client-core'
import { AlertCircle, ArrowRight, Lock, Mail, Sparkles, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AUTH_HERO_PHOTO } from '../../lib/constants'
import { AppleIcon, GithubIcon, GoogleIcon } from '../ui/BrandIcons'
import { BrandLogo } from '../ui/BrandLogo'
import { AppInput, AppPasswordInput } from '../ui/Controls'

interface AuthViewProps {
  onSuccess: (user: UserPublic) => void
  initialError?: string
}

interface AuthFormValues {
  name?: string
  email: string
  password: string
}

export function AuthView({ onSuccess, initialError = '' }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState(initialError)
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [step, setStep] = useState<'account' | 'password'>('account')
  const [providers, setProviders] = useState<Record<'apple' | 'google' | 'github', boolean>>({
    apple: false,
    google: true,
    github: true,
  })

  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const isIOS = /iP(?:hone|ad|od)/.test(ua) || (typeof navigator !== 'undefined' && ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
  // iOS WebKit（含各类 App 内置 WKWebView）会把含密码框的登录表单整体视为凭据表单，可能锁定邮箱框的第三方输入法，因此 iOS 统一拆分为两步
  const twoStep = isIOS

  useEffect(() => {
    api.oauthProviders()
      .then(res => setProviders(res.providers))
      .catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (mode === 'register' && !name.trim() && (!twoStep || step === 'account')) {
      setError('请输入昵称')
      return
    }
    if ((!twoStep || step === 'account') && (!email.trim() || !/^[^\s@]+@[^\s@][^\s@.]*\.[^\s@]+$/.test(email.trim()))) {
      setError('请输入正确的邮箱格式')
      return
    }
    if (twoStep && step === 'account') {
      setError('')
      setStep('password')
      return
    }
    if (password.length < 6) {
      setError('密码至少 6 位')
      return
    }
    await handleFinish({ email: email.trim(), password, name: name.trim() })
  }

  async function handleFinish(values: AuthFormValues) {
    setError('')
    setLoading(true)
    try {
      const res = mode === 'login'
        ? await api.login({ email: values.email, password: values.password })
        : await api.register({ email: values.email, password: values.password, name: values.name || '' })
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
      const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '无法连接认证服务'
      if (msg !== '已取消登录')
        setError(msg)
    }
  }

  const hasOAuth = providers.apple || providers.google || providers.github

  return (
    <div className="min-h-dvh flex flex-col bg-surface lg:flex-row lg:bg-canvas lg:p-4">
      {/* Left / Top Editorial Hero Panel */}
      <div className="relative h-64 w-full shrink-0 overflow-hidden bg-[#1C2A35] lg:h-auto lg:min-h-[calc(100dvh-32px)] lg:w-[48%] lg:rounded-[32px] lg:shadow-[0_24px_60px_-20px_rgba(20,21,24,0.28)]">
        <img
          src={AUTH_HERO_PHOTO}
          alt="TravelMe"
          className="h-full w-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(20,21,24,0.26) 0%, rgba(20,21,24,0.08) 42%, rgba(20,21,24,0.72) 100%)',
          }}
        />

        {/* Top Brand Bar */}
        <div className="safe-top-header absolute left-5 right-5 top-0 flex items-center justify-between text-white lg:left-9 lg:right-9 lg:top-6">
          <div className="flex items-center gap-2 border border-white/25 rounded-full bg-white/18 py-1.5 pl-1.5 pr-3.5 backdrop-blur-md">
            <BrandLogo className="h-6.5 w-6.5" />
            <span className="text-sm font-bold tracking-tight">TravelMe</span>
          </div>
          <span className="hidden items-center gap-1.5 border border-white/20 rounded-full bg-white/16 px-3.5 py-1.5 text-xs text-white/90 font-medium backdrop-blur-md lg:inline-flex">
            <Sparkles className="h-3.5 w-3.5 text-sky-300" />
            <span>多人协作路书 · AI 行程规划</span>
          </span>
        </div>

        {/* Desktop Editorial Caption */}
        <div className="absolute bottom-10 left-9 right-9 hidden text-white lg:block">
          <p className="mb-3 text-xs text-white/75 font-medium tracking-[0.18em] uppercase">
            Discover Your Next Adventure
          </p>
          <h1 className="m-0 text-[40px] font-bold leading-[1.18] tracking-[-0.03em]">
            把每一次同行，
            <br />
            写成从容优雅的路书
          </h1>
          <p className="mb-0 mt-4 max-w-420px text-sm text-white/82 leading-relaxed">
            每日时间轴与地图联动、多币种 AA 自动结算、行前清单协同核对，让结伴出发少一些混乱，多一份风景。
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {['实时多人协同', '智能路线与地图', '多币种 AA 账本'].map(tag => (
              <span
                key={tag}
                className="border border-white/22 rounded-full bg-white/16 px-3.5 py-1.5 text-xs text-white/90 font-medium backdrop-blur-md"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Mobile Arched Curve Overlay (Tripzo-inspired) */}
        <div className="pointer-events-none absolute left-0 right-0 -bottom-px lg:hidden">
          <svg viewBox="0 0 390 36" fill="none" className="block h-9 w-full" preserveAspectRatio="none">
            <path d="M0 36C95 2 295 2 390 36H0Z" fill="#FFFFFF" />
          </svg>
        </div>
      </div>

      {/* Right / Bottom Form Area */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center bg-surface px-6 pb-10 pt-2 lg:bg-transparent lg:px-14 lg:py-10 sm:px-10">
        <div className="max-w-400px w-full lg:border lg:border-black/[0.04] lg:rounded-[32px] lg:bg-surface lg:p-10 lg:shadow-[0_14px_40px_-16px_rgba(20,21,24,0.08)]">
          <div className="mb-6 text-center lg:text-left">
            <h2 className="m-0 text-[28px] text-ink font-bold leading-tight tracking-[-0.025em] lg:text-[30px]">
              {mode === 'login' ? '开启下一场旅程' : '加入 TravelMe'}
            </h2>
            <p className="mb-0 mt-2 text-sm text-muted leading-relaxed">
              {mode === 'login'
                ? '使用邮箱继续管理你的行程、账本与同行伙伴。'
                : '创建账号，与朋友一起规划清晰愉快的路线。'}
            </p>
          </div>

          {/* Sliding Pill Segmented Switch */}
          <div className="tm-segmented relative grid grid-cols-2 mb-6 rounded-full bg-soft p-1">
            <span
              aria-hidden="true"
              className={`tm-segmented-thumb pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full bg-surface shadow-[0_2px_10px_-3px_rgba(20,21,24,0.14)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                mode === 'register' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError('')
                setStep('account')
              }}
              className={`relative z-10 cursor-pointer border-0 rounded-full bg-transparent py-2 text-sm font-semibold transition-colors duration-200 ${
                mode === 'login' ? 'text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              邮箱登录
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError('')
                setStep('account')
              }}
              className={`relative z-10 cursor-pointer border-0 rounded-full bg-transparent py-2 text-sm font-semibold transition-colors duration-200 ${
                mode === 'register' ? 'text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              注册新账号
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-5 flex items-center gap-2 border border-[#FECACA] rounded-2xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626] font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'register' && (!twoStep || step === 'account') && (
              <div>
                <label className="mb-1.5 block text-xs text-ink font-medium">昵称</label>
                <AppInput
                  value={name}
                  onChange={e => setName(e.target.value)}
                  prefix={<User className="h-4 w-4" />}
                  placeholder="怎么称呼你？例如：林深"
                  wrapperClassName="h-12"
                />
              </div>
            )}

            {(!twoStep || step === 'account') && (
              <div>
                <label className="mb-1.5 block text-xs text-ink font-medium">邮箱</label>
                <AppInput
                  type={twoStep ? 'text' : 'email'}
                  autoComplete={twoStep ? 'off' : 'email'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  prefix={<Mail className="h-4 w-4" />}
                  placeholder="you@example.com"
                  wrapperClassName="h-12"
                />
              </div>
            )}

            {twoStep && step === 'password' && (
              <div className="relative flex items-center justify-between gap-3 border border-border rounded-2xl bg-canvas px-3.5 py-3">
                <input
                  type="text"
                  name="email"
                  autoComplete="username"
                  value={email.trim()}
                  readOnly
                  tabIndex={-1}
                  aria-hidden="true"
                  className="sr-only"
                />
                <div className="min-w-0">
                  <div className="text-[11px] text-muted">{mode === 'login' ? '登录账号' : '注册邮箱'}</div>
                  <div className="mt-0.5 truncate text-sm text-ink font-medium">{email.trim()}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    setStep('account')
                  }}
                  className="shrink-0 cursor-pointer border-0 rounded-full bg-surface px-3 py-1.5 text-xs text-ink font-medium shadow-[0_1px_3px_rgba(20,21,24,0.08)]"
                >
                  修改
                </button>
              </div>
            )}

            {(!twoStep || step === 'password') && (
              <div>
                <label className="mb-1.5 block text-xs text-ink font-medium">密码</label>
                <AppPasswordInput
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  prefix={<Lock className="h-4 w-4" />}
                  placeholder="至少 6 位字符"
                  wrapperClassName="h-12"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 h-12 w-full d-btn-black text-sm font-semibold"
            >
              <span>
                {loading
                  ? '正在处理...'
                  : twoStep && step === 'account'
                    ? '下一步'
                    : mode === 'login' ? '立即启程' : '创建账号'}
              </span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {hasOAuth && (
            <div className="mt-7">
              <div className="mb-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs text-subtle">或使用第三方账号</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="flex gap-2.5">
                {providers.apple && (
                  <button
                    type="button"
                    onClick={() => handleOAuth('apple', 'Apple ID')}
                    className="h-11 d-btn-white flex-1 text-xs"
                  >
                    <AppleIcon />
                    <span>Apple</span>
                  </button>
                )}
                {providers.google && (
                  <button
                    type="button"
                    onClick={() => handleOAuth('google', 'Google')}
                    className="h-11 d-btn-white flex-1 text-xs"
                  >
                    <GoogleIcon />
                    <span>Google</span>
                  </button>
                )}
                {providers.github && (
                  <button
                    type="button"
                    onClick={() => handleOAuth('github', 'GitHub')}
                    className="h-11 d-btn-white flex-1 text-xs"
                  >
                    <GithubIcon />
                    <span>GitHub</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
