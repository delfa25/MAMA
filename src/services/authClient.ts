import { getColyseusUrl } from '../network/colyseusClient'

export interface AccountProfile {
  id: string
  email: string
  nickname: string
  avatarId: string
  equipment: Record<string, string>
  delix: number
  inventory: { itemId: string; quantity: number }[]
  bestScores: Partial<Record<'collecte' | 'tir', number>>
}

export interface AuthSessionResult {
  token: string
  expiresAt: string
  account: AccountProfile
  persistent: boolean
}

const TOKEN_STORAGE_KEY = 'mama_auth_token'
const ACCOUNT_STORAGE_KEY = 'mama_auth_account'

export function getAuthApiUrl(): string {
  const wsUrl = getColyseusUrl()
  if (wsUrl.startsWith('wss://')) return `https://${wsUrl.slice(6)}`.replace(/\/+$/, '')
  if (wsUrl.startsWith('ws://')) return `http://${wsUrl.slice(5)}`.replace(/\/+$/, '')
  return wsUrl.replace(/\/+$/, '')
}

export function loadStoredAuthToken(): string | null {
  try {
    const raw = window.localStorage.getItem(TOKEN_STORAGE_KEY)
    return raw && raw.length >= 16 ? raw : null
  } catch {
    return null
  }
}

export function loadStoredAccount(): AccountProfile | null {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AccountProfile>
    if (typeof parsed.id !== 'string' || typeof parsed.email !== 'string') return null
    return {
      id: parsed.id,
      email: parsed.email,
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname : 'Voyageur',
      avatarId: typeof parsed.avatarId === 'string' ? parsed.avatarId : 'elf_male',
      equipment: parsed.equipment && typeof parsed.equipment === 'object' ? parsed.equipment : {},
      delix: typeof parsed.delix === 'number' && Number.isFinite(parsed.delix) ? parsed.delix : 0,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
    }
  } catch {
    return null
  }
}

export function saveStoredAuth(token: string, account: AccountProfile): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
    window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account))
  } catch {
    // Stockage indisponible
  }
}

export function clearStoredAuth(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
    window.localStorage.removeItem(ACCOUNT_STORAGE_KEY)
  } catch {
    // Stockage indisponible
  }
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: unknown }
    if (typeof data.message === 'string' && data.message.trim().length > 0) {
      return data.message
    }
  } catch {
    // Réponse non JSON
  }
  return fallback
}

export async function registerWithEmail(
  email: string,
  password: string,
  nickname: string,
  avatarId: string,
): Promise<{ ok: true; data: AuthSessionResult } | { ok: false; message: string }> {
  try {
    const res = await fetch(`${getAuthApiUrl()}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, nickname, avatarId }),
    })
    if (!res.ok) {
      return { ok: false, message: await parseErrorMessage(res, 'Impossible de créer le compte.') }
    }
    const data = (await res.json()) as AuthSessionResult
    saveStoredAuth(data.token, data.account)
    return { ok: true, data }
  } catch {
    return { ok: false, message: 'Serveur hors ligne. Mode solo conservé.' }
  }
}

export async function loginWithEmail(
  email: string,
  password: string,
): Promise<{ ok: true; data: AuthSessionResult } | { ok: false; message: string }> {
  try {
    const res = await fetch(`${getAuthApiUrl()}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    if (!res.ok) {
      return { ok: false, message: await parseErrorMessage(res, 'Identifiants invalides.') }
    }
    const data = (await res.json()) as AuthSessionResult
    saveStoredAuth(data.token, data.account)
    return { ok: true, data }
  } catch {
    return { ok: false, message: 'Serveur hors ligne. Mode solo conservé.' }
  }
}

export async function fetchCurrentAccount(
  token: string,
): Promise<{ ok: true; account: AccountProfile; persistent: boolean } | { ok: false; unauthorized: boolean }> {
  try {
    const res = await fetch(`${getAuthApiUrl()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (res.status === 401) {
      clearStoredAuth()
      return { ok: false, unauthorized: true }
    }
    if (!res.ok) {
      return { ok: false, unauthorized: false }
    }
    const data = (await res.json()) as { account: AccountProfile; persistent: boolean }
    saveStoredAuth(token, data.account)
    return { ok: true, account: data.account, persistent: Boolean(data.persistent) }
  } catch {
    return { ok: false, unauthorized: false }
  }
}

export async function logoutAccount(token: string | null): Promise<void> {
  clearStoredAuth()
  if (!token) return
  try {
    await fetch(`${getAuthApiUrl()}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    // Nettoyage local déjà effectué
  }
}
