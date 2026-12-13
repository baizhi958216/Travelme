import type { UserPublic } from '@travelme/shared'
import { Alert, Form, Input } from 'antd'
import { ArrowRight, Compass, Lock, Mail, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, getOAuthStartUrl, isTauriRuntime, setToken } from '../../lib/api'
import { AUTH_HERO_PHOTO, FAN_PREVIEW_PHOTOS } from '../../lib/constants'
import { AppleIcon, GithubIcon, GoogleIcon } from '../ui/BrandIcons'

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
  const [form] = Form.useForm<AuthFormValues>()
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
      if (isTauriRuntime()) {
        const { invoke } = await import('@tauri-apps/api/core')
        const platform = await invoke<string>('app_platform').catch(() => '')
        if (platform === 'ios') {
          const authUrl = getOAuthStartUrl(provider, 'travelme://oauth-callback')
          const callbackUrl = await invoke<string>('start_oauth_session', {
            url: authUrl,
            callbackScheme: 'travelme',
          })
          const hashIndex = callbackUrl.indexOf('#')
          const hashParams = new URLSearchParams(hashIndex >= 0 ? callbackUrl.slice(hashIndex + 1) : '')
          const oauthToken = hashParams.get('oauth_token')
          const oauthError = hashParams.get('oauth_error')
          if (oauthError) {
            setError(oauthError)
            return
          }
          if (!oauthToken) {
            setError('未获取到登录凭证，请重试')
            return
          }
          setToken(oauthToken)
          const me = await api.me()
          onSuccess(me.user)
          return
        }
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
    <div className="min-h-100dvh flex flex-col bg-canvas lg:flex-row lg:p-4">
      {/* Left Scenic Hero Poster (Shot 4 + Shot 6 aesthetic) */}
      <div className="relative h-64 w-full shrink-0 overflow-hidden bg-obsidian lg:h-auto lg:min-h-[calc(100dvh-2rem)] lg:w-[52%] lg:rounded-[28px]">
        <img
          src={AUTH_HERO_PHOTO}
          alt="TravelMe"
          className="h-full w-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(17,17,17,0.28) 0%, rgba(17,17,17,0.12) 45%, rgba(17,17,17,0.78) 100%)',
          }}
        />

        {/* Brand Mark */}
        <div className="safe-top-header absolute left-6 right-6 top-0 flex items-center justify-between text-white lg:left-9 lg:right-9 lg:top-4">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 flex items-center justify-center rounded-full bg-white text-ink">
              <Compass className="h-4.5 w-4.5" />
            </div>
            <span className="text-lg font-bold tracking-tight">
              Travel
              <span className="font-serif-italic font-normal">me</span>
            </span>
          </div>
          <span className="hidden rounded-full bg-white/18 px-3.5 py-1.5 text-xs font-medium backdrop-blur-md lg:inline-flex">
            多人协作 · 实时路书
          </span>
        </div>

        {/* Center-Bottom Fanned 3-Photo Stack & Copy (Desktop) */}
        <div className="absolute bottom-8 left-6 right-6 text-white lg:bottom-10 lg:left-9 lg:right-9">
          <div className="hidden lg:block">
            {/* Fanned 3-Photo Stack inspired by Shots 3 & 6 */}
            <div className="mb-8 flex items-center">
              <div className="h-24 w-20 overflow-hidden rounded-2xl shadow-lg ring-2 ring-white/80 -rotate-8">
                <img src={FAN_PREVIEW_PHOTOS[0]} alt="" className="h-full w-full object-cover" />
              </div>
              <div className="z-10 h-28 w-24 overflow-hidden rounded-2xl shadow-xl ring-2 ring-white -mx-4 -translate-y-2">
                <img src={FAN_PREVIEW_PHOTOS[1]} alt="" className="h-full w-full object-cover" />
              </div>
              <div className="h-24 w-20 rotate-8 overflow-hidden rounded-2xl shadow-lg ring-2 ring-white/80">
                <img src={FAN_PREVIEW_PHOTOS[2]} alt="" className="h-full w-full object-cover" />
              </div>
            </div>

            <h1 className="m-0 text-4xl font-bold leading-[1.15] tracking-tight xl:text-[44px]">
              探索世界，
              <br />
              以你们的方式出发
            </h1>
            <p className="mb-0 mt-3 max-w-420px text-sm text-white/80 leading-relaxed">
              和朋友一起规划每日路线、AA 多币种记账、核对行前清单，让每一次结伴旅行都轻松自在。
            </p>
          </div>

          <div className="pb-4 lg:hidden">
            <h1 className="m-0 text-2xl font-bold leading-snug tracking-tight">
              探索世界，以你的方式
            </h1>
          </div>
        </div>
      </div>

      {/* Right Clean White / Monochrome Sheet */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center rounded-t-[28px] bg-surface px-6 py-9 -mt-7 lg:mt-0 lg:rounded-none lg:bg-transparent lg:px-14 sm:px-10">
        <div className="max-w-390px w-full">
          {/* Two-tone Editorial Heading (Shot 3 signature) */}
          <div className="mb-7">
            <h2 className="m-0 text-3xl font-bold leading-tight tracking-tight">
              <span className="text-ink">{mode === 'login' ? '欢迎回来，' : '开启你的'}</span>
              <span className="text-subtle font-medium">{mode === 'login' ? '旅人' : '下一段旅程'}</span>
            </h2>
            <p className="mb-0 mt-2 text-sm text-muted">
              {mode === 'login'
                ? '登录账号继续管理行程、账单与同行伙伴。'
                : '只需几秒钟，创建属于你和朋友的共享路书。'}
            </p>
          </div>

          {/* Pill Mode Toggle */}
          <div className="grid grid-cols-2 mb-6 rounded-full bg-soft p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError('')
              }}
              className={`cursor-pointer border-0 rounded-full py-2.5 text-sm font-semibold transition-all ${
                mode === 'login'
                  ? 'bg-obsidian text-white shadow-sm'
                  : 'bg-transparent text-muted hover:text-ink'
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
              className={`cursor-pointer border-0 rounded-full py-2.5 text-sm font-semibold transition-all ${
                mode === 'register'
                  ? 'bg-obsidian text-white shadow-sm'
                  : 'bg-transparent text-muted hover:text-ink'
              }`}
            >
              注册账号
            </button>
          </div>

          {error && (
            <Alert type="error" showIcon message={error} className="mb-5 !rounded-2xl" />
          )}

          <Form
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={handleFinish}
            size="large"
          >
            {mode === 'register' && (
              <Form.Item
                label="昵称"
                name="name"
                rules={[{ required: true, message: '请输入昵称' }]}
              >
                <Input
                  prefix={<User className="mr-1 h-4 w-4 text-subtle" />}
                  placeholder="怎么称呼你？例如：林森"
                />
              </Form.Item>
            )}

            <Form.Item
              label="邮箱"
              name="email"
              rules={[
                { required: true, message: '请输入邮箱地址' },
                { type: 'email', message: '请输入正确的邮箱格式' },
              ]}
            >
              <Input
                prefix={<Mail className="mr-1 h-4 w-4 text-subtle" />}
                placeholder="you@example.com"
              />
            </Form.Item>

            <Form.Item
              label="密码"
              name="password"
              rules={[
                { required: true, message: '请输入密码' },
                { min: 6, message: '密码至少 6 位' },
              ]}
            >
              <Input.Password
                prefix={<Lock className="mr-1 h-4 w-4 text-subtle" />}
                placeholder="至少 6 位字符"
              />
            </Form.Item>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 h-12.5 w-full d-btn-black text-[15px]"
            >
              <span>{loading ? '正在处理...' : mode === 'login' ? '立即出发' : '注册并开启旅程'}</span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </Form>

          {hasOAuth && (
            <div className="mt-7">
              <div className="mb-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs text-subtle">快捷登录</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="flex gap-3">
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
