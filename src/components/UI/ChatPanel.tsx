import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChatMessage, ConnectionStatus } from '../../network/colyseusClient'

export interface ChatPanelProps {
  messages: ChatMessage[]
  connectionStatus: ConnectionStatus
  disableHotkey: boolean
  onSendMessage: (text: string) => boolean
  onFocusChange: (focused: boolean) => void
}

const CHAT_MAX_LENGTH = 140

function useIsMobileTouch(): boolean {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const mediaQuery = window.matchMedia('(pointer: coarse)')
    const update = () => {
      setIsMobile(mediaQuery.matches || navigator.maxTouchPoints > 0)
    }
    update()
    mediaQuery.addEventListener('change', update)
    return () => mediaQuery.removeEventListener('change', update)
  }, [])

  return isMobile
}

// Panneau de chat texte minimal et repliable en bas à gauche (compatible PC & Mobile)
export function ChatPanel({
  messages,
  connectionStatus,
  disableHotkey,
  onSendMessage,
  onFocusChange,
}: ChatPanelProps) {
  const isMobile = useIsMobileTouch()
  const [isOpen, setIsOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)

  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const lastSeenLenRef = useRef(messages.length)
  const isOnline = connectionStatus === 'connected'

  // Auto-scroll sur nouveau message + compteur de non-lus quand replié
  useEffect(() => {
    if (isOpen) {
      lastSeenLenRef.current = messages.length
      if (listRef.current) {
        listRef.current.scrollTop = listRef.current.scrollHeight
      }
      return
    }
    if (messages.length > lastSeenLenRef.current) {
      const added = messages.length - lastSeenLenRef.current
      lastSeenLenRef.current = messages.length
      setUnreadCount((prev) => prev + added)
    } else if (messages.length < lastSeenLenRef.current) {
      lastSeenLenRef.current = messages.length
      setUnreadCount(0)
    }
  }, [isOpen, messages])

  // Raccourci T pour ouvrir & focaliser la saisie, Échap pour fermer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      const inField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement

      if (event.key === 'Escape' && isOpen) {
        event.preventDefault()
        inputRef.current?.blur()
        onFocusChange(false)
        setIsOpen(false)
        return
      }

      if (disableHotkey || inField) return
      if (event.key === 't' || event.key === 'T') {
        event.preventDefault()
        setIsOpen(true)
        setUnreadCount(0)
        window.requestAnimationFrame(() => {
          inputRef.current?.focus()
        })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [disableHotkey, isOpen, onFocusChange])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isOnline) return
    const trimmed = draft.trim()
    if (!trimmed) {
      inputRef.current?.blur()
      return
    }
    if (onSendMessage(trimmed)) {
      setDraft('')
    }
  }

  const bottomOffset = isMobile ? 148 : 20

  return (
    <div
      className={`chat-panel ${isOpen ? 'chat-panel-open' : ''}`}
      style={{
        position: 'absolute',
        bottom: bottomOffset,
        left: 16,
        zIndex: 15,
        fontFamily: 'system-ui, sans-serif',
        pointerEvents: 'none',
      }}
    >
      {!isOpen ? (
        <button
          type="button"
          onClick={(event) => {
            setIsOpen(true)
            setUnreadCount(0)
            event.currentTarget.blur()
            window.requestAnimationFrame(() => {
              inputRef.current?.focus()
            })
          }}
          style={{
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 12px',
            borderRadius: '10px',
            border: `1px solid ${isOnline ? 'rgba(0, 240, 255, 0.45)' : 'rgba(148, 163, 184, 0.35)'}`,
            background: 'rgba(11, 14, 20, 0.75)',
            color: isOnline ? '#e2e8f0' : '#94a3b8',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span>Chat{!isMobile ? ' (T)' : ''}</span>
          {unreadCount > 0 && (
            <span
              style={{
                padding: '1px 6px',
                borderRadius: '999px',
                background: '#00f0ff',
                color: '#0b0e14',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              {unreadCount}
            </span>
          )}
        </button>
      ) : (
        <div
          style={{
            pointerEvents: 'auto',
            width: isMobile ? 'min(82vw, 290px)' : '290px',
            borderRadius: '10px',
            border: '1px solid rgba(0, 240, 255, 0.38)',
            background: 'rgba(11, 14, 20, 0.84)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '6px 10px',
              borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
              fontSize: '11px',
              fontWeight: 700,
              color: isOnline ? '#00f0ff' : '#94a3b8',
            }}
          >
            <span>{isOnline ? 'Chat de la salle' : 'Chat hors ligne (mode solo)'}</span>
            <button
              type="button"
              aria-label="Réduire le chat"
              onClick={() => {
                inputRef.current?.blur()
                onFocusChange(false)
                setIsOpen(false)
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '16px',
                lineHeight: 1,
                cursor: 'pointer',
                padding: '0 4px',
              }}
            >
              ×
            </button>
          </div>

          <div
            ref={listRef}
            className="chat-messages"
            style={{
              maxHeight: '140px',
              minHeight: '56px',
              overflowY: 'auto',
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '5px',
              fontSize: '12px',
              lineHeight: 1.35,
            }}
          >
            {messages.length === 0 ? (
              <div style={{ color: '#64748b', fontStyle: 'italic' }}>
                {isOnline ? 'Aucun message dans cette salle.' : 'Connecte le serveur pour discuter.'}
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div key={`${msg.ts}-${msg.sessionId}-${idx}`} style={{ wordBreak: 'break-word' }}>
                  <span style={{ color: msg.color, fontWeight: 700 }}>{msg.nickname}: </span>
                  <span style={{ color: '#e2e8f0' }}>{msg.text}</span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            style={{
              display: 'flex',
              gap: '6px',
              padding: '6px 8px',
              borderTop: '1px solid rgba(148, 163, 184, 0.2)',
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={draft}
              maxLength={CHAT_MAX_LENGTH}
              disabled={!isOnline}
              placeholder={isOnline ? 'Écrire un message…' : 'Hors ligne'}
              aria-label="Message de chat"
              onFocus={() => onFocusChange(true)}
              onBlur={() => onFocusChange(false)}
              onChange={(event) => setDraft(event.target.value)}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '6px 8px',
                borderRadius: '6px',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                background: isOnline ? '#0f172a' : 'rgba(15, 23, 42, 0.45)',
                color: isOnline ? '#f8fafc' : '#64748b',
                fontSize: '12px',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={!isOnline || draft.trim().length === 0}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                border: 'none',
                background: isOnline && draft.trim().length > 0 ? '#00f0ff' : '#334155',
                color: isOnline && draft.trim().length > 0 ? '#0b0e14' : '#94a3b8',
                fontSize: '12px',
                fontWeight: 700,
                cursor: isOnline && draft.trim().length > 0 ? 'pointer' : 'default',
              }}
            >
              OK
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
