import { useEffect, useState, type FormEvent } from 'react'
import {
  loginWithEmail,
  registerWithEmail,
  type AccountProfile,
  type AuthSessionResult,
} from '../../services/authClient'

export interface AuthModalProps {
  isOpen: boolean
  account: AccountProfile | null
  isPersistent: boolean | null
  defaultNickname: string
  currentAvatarId: string
  onClose: () => void
  onAuthenticated: (result: AuthSessionResult) => void
  onLogout: () => void
}

type AuthMode = 'login' | 'register'

// Modale légère de connexion / inscription par e-mail (n'empêche jamais le mode solo invité)
export function AuthModal({
  isOpen,
  account,
  isPersistent,
  defaultNickname,
  currentAvatarId,
  onClose,
  onAuthenticated,
  onLogout,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState(defaultNickname)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Saisis une adresse e-mail valide.')
      return
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }

    setIsSubmitting(true)
    const result =
      mode === 'register'
        ? await registerWithEmail(trimmedEmail, password, nickname.trim() || defaultNickname, currentAvatarId)
        : await loginWithEmail(trimmedEmail, password)
    setIsSubmitting(false)

    if (!result.ok) {
      setError(result.message)
      return
    }
    setPassword('')
    onAuthenticated(result.data)
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compte MAMA"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(11, 14, 20, 0.68)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 34,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '370px',
          borderRadius: '14px',
          background: '#0f172a',
          border: '1px solid rgba(0, 240, 255, 0.5)',
          color: '#f1f5f9',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '18px', color: '#00f0ff' }}>Compte MAMA</h2>
          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '20px',
              lineHeight: 1,
              cursor: 'pointer',
              padding: '2px 6px',
            }}
          >
            ×
          </button>
        </div>

        {account ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
            <div
              style={{
                padding: '12px',
                borderRadius: '10px',
                background: 'rgba(11, 14, 20, 0.7)',
                border: '1px solid rgba(34, 197, 94, 0.45)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ color: '#22c55e', fontWeight: 700 }}>Connecté</div>
              <div>
                <span style={{ color: '#94a3b8' }}>E-mail : </span>
                <strong style={{ color: '#f8fafc' }}>{account.email}</strong>
              </div>
              <div>
                <span style={{ color: '#94a3b8' }}>Pseudo : </span>
                <strong style={{ color: '#00f0ff' }}>{account.nickname}</strong>
              </div>
              <div>
                <span style={{ color: '#94a3b8' }}>Solde privé : </span>
                <strong style={{ color: '#fbbf24' }}>{account.delix} DLX</strong>
              </div>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                Stockage :{' '}
                {isPersistent === true
                  ? 'PostgreSQL (persistant)'
                  : isPersistent === false
                    ? 'Mémoire serveur (DATABASE_URL non configurée)'
                    : 'Cache local (hors ligne)'}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onLogout()
                onClose()
              }}
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(239, 68, 68, 0.6)',
                background: 'rgba(239, 68, 68, 0.14)',
                color: '#fca5a5',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Déconnexion
            </button>
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {(['login', 'register'] as const).map((tab) => {
                const active = mode === tab
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab)
                      setError(null)
                    }}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: `1px solid ${active ? '#00f0ff' : 'rgba(148, 163, 184, 0.3)'}`,
                      background: active ? 'rgba(0, 240, 255, 0.16)' : 'rgba(15, 23, 42, 0.7)',
                      color: active ? '#00f0ff' : '#cbd5e1',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {tab === 'login' ? 'Connexion' : 'Créer un compte'}
                  </button>
                )
              })}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {mode === 'register' && (
                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: '#cbd5e1' }}>
                  Pseudo
                  <input
                    type="text"
                    value={nickname}
                    maxLength={20}
                    autoComplete="username"
                    onChange={(e) => setNickname(e.target.value)}
                    style={{
                      padding: '9px 10px',
                      borderRadius: '8px',
                      border: '1px solid rgba(148, 163, 184, 0.35)',
                      background: '#0b0e14',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </label>
              )}

              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: '#cbd5e1' }}>
                E-mail
                <input
                  type="email"
                  required
                  value={email}
                  autoComplete="email"
                  placeholder="toi@exemple.com"
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    padding: '9px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.35)',
                    background: '#0b0e14',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: '#cbd5e1' }}>
                Mot de passe (8 caractères min.)
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    padding: '9px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.35)',
                    background: '#0b0e14',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </label>

              {error && (
                <div
                  role="alert"
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.14)',
                    border: '1px solid rgba(239, 68, 68, 0.5)',
                    color: '#fca5a5',
                    fontSize: '12px',
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  marginTop: '4px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  background: isSubmitting ? '#334155' : '#00f0ff',
                  color: isSubmitting ? '#94a3b8' : '#0b0e14',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: isSubmitting ? 'wait' : 'pointer',
                }}
              >
                {isSubmitting
                  ? 'Veuillez patienter…'
                  : mode === 'login'
                    ? 'Se connecter'
                    : 'Créer mon compte'}
              </button>
            </form>

            <div style={{ fontSize: '11px', color: '#94a3b8', lineHeight: 1.4 }}>
              Optionnel : tu peux jouer librement en invité. Un compte e-mail sauvegarde ton profil et ton solde Delix côté serveur.
            </div>
          </>
        )}
      </div>
    </div>
  )
}
