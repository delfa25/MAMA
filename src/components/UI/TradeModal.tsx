import { useState } from 'react'
import { getShopItem } from '../../data/shopCatalog'
import { isItemTransferable, type EconomyState } from '../../state/economyStore'
import type {
  TradeInviteEvent,
  TradeStateEvent,
  TradeWaitingEvent,
} from '../../network/colyseusClient'

export interface TradeModalProps {
  economy: EconomyState
  incomingInvite: TradeInviteEvent | null
  waitingTrade: TradeWaitingEvent | null
  activeTrade: TradeStateEvent | null
  onAcceptInvite: (tradeId: string) => void
  onDeclineInvite: (tradeId: string) => void
  onUpdateOffer: (tradeId: string, items: string[], delix: number) => void
  onConfirm: (tradeId: string) => void
  onCancel: (tradeId: string) => void
}

// Fenêtre privée d'échange P2P entre deux joueurs (invitation + double confirmation atomique)
export function TradeModal({
  economy,
  incomingInvite,
  waitingTrade,
  activeTrade,
  onAcceptInvite,
  onDeclineInvite,
  onUpdateOffer,
  onConfirm,
  onCancel,
}: TradeModalProps) {
  const [delixDraft, setDelixDraft] = useState('0')

  // 1. Invitation reçue
  if (incomingInvite && !activeTrade) {
    return (
      <div
        role="dialog"
        aria-label="Invitation d’échange"
        style={{
          position: 'fixed',
          top: 96,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 38,
          width: 'min(92vw, 330px)',
          padding: '14px 16px',
          borderRadius: '12px',
          background: 'rgba(11, 14, 20, 0.95)',
          border: '1px solid rgba(168, 85, 247, 0.8)',
          color: '#f8fafc',
          fontFamily: 'system-ui, sans-serif',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '14px', fontWeight: 700 }}>
          <span style={{ color: '#c084fc' }}>{incomingInvite.fromNickname}</span> te propose un échange
        </div>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={() => {
              setDelixDraft('0')
              onAcceptInvite(incomingInvite.tradeId)
            }}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#22c55e',
              color: '#0b0e14',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Accepter
          </button>
          <button
            type="button"
            onClick={() => onDeclineInvite(incomingInvite.tradeId)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(239, 68, 68, 0.65)',
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#fca5a5',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Refuser
          </button>
        </div>
      </div>
    )
  }

  // 2. En attente de réponse
  if (waitingTrade && !activeTrade) {
    return (
      <div
        role="status"
        style={{
          position: 'fixed',
          top: 96,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 38,
          padding: '10px 16px',
          borderRadius: '12px',
          background: 'rgba(11, 14, 20, 0.92)',
          border: '1px solid rgba(168, 85, 247, 0.65)',
          color: '#e2e8f0',
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <span>En attente de {waitingTrade.partnerNickname}…</span>
        <button
          type="button"
          onClick={() => onCancel(waitingTrade.tradeId)}
          style={{
            padding: '5px 10px',
            borderRadius: '6px',
            border: '1px solid rgba(148, 163, 184, 0.45)',
            background: 'transparent',
            color: '#cbd5e1',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Annuler
        </button>
      </div>
    )
  }

  if (!activeTrade) return null

  const transferableOwned = economy.ownedIds.filter(isItemTransferable)
  const myItems = activeTrade.myOffer.items
  const partnerItems = activeTrade.partnerOffer.items

  const toggleOfferItem = (itemId: string) => {
    const nextItems = myItems.includes(itemId)
      ? myItems.filter((id) => id !== itemId)
      : [...myItems, itemId]
    const parsedDelix = Math.max(0, Math.min(economy.delix, Number.parseInt(delixDraft, 10) || 0))
    onUpdateOffer(activeTrade.tradeId, nextItems, parsedDelix)
  }

  const handleDelixApply = (raw: string) => {
    setDelixDraft(raw)
    const num = Math.max(0, Math.min(economy.delix, Number.parseInt(raw, 10) || 0))
    onUpdateOffer(activeTrade.tradeId, myItems, num)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Échange sécurisé"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(11, 14, 20, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 38,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div
        style={{
          width: 'min(95vw, 520px)',
          maxHeight: '86vh',
          borderRadius: '14px',
          background: 'rgba(11, 14, 20, 0.96)',
          border: '1px solid rgba(168, 85, 247, 0.75)',
          color: '#f8fafc',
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
            padding: '12px 16px',
            borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '16px', color: '#c084fc' }}>
            Échange avec {activeTrade.partnerNickname}
          </h2>
          <button
            type="button"
            onClick={() => onCancel(activeTrade.tradeId)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '20px',
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
            padding: '14px',
            overflowY: 'auto',
          }}
        >
          {/* Mon offre */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '10px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.75)',
              border: `1px solid ${activeTrade.myOffer.confirmed ? '#22c55e' : 'rgba(0, 240, 255, 0.35)'}`,
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#00f0ff' }}>
              Ton offre {activeTrade.myOffer.confirmed ? '✓ Prêt' : ''}
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: '#cbd5e1' }}>
              Delix à offrir (max {economy.delix} DLX)
              <input
                type="number"
                min={0}
                max={economy.delix}
                value={delixDraft}
                onChange={(e) => handleDelixApply(e.target.value)}
                style={{
                  background: '#0b0e14',
                  color: '#fbbf24',
                  border: '1px solid rgba(251, 191, 36, 0.5)',
                  borderRadius: '6px',
                  padding: '5px 8px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              />
            </label>

            <div style={{ fontSize: '11px', color: '#94a3b8' }}>Articles de ton sac :</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '150px', overflowY: 'auto' }}>
              {transferableOwned.length === 0 ? (
                <div style={{ fontSize: '11px', color: '#64748b' }}>Aucun article échangeable</div>
              ) : (
                transferableOwned.map((id) => {
                  const selected = myItems.includes(id)
                  const name = getShopItem(id)?.name ?? id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleOfferItem(id)}
                      style={{
                        textAlign: 'left',
                        padding: '5px 8px',
                        borderRadius: '6px',
                        border: `1px solid ${selected ? '#00f0ff' : 'rgba(148, 163, 184, 0.25)'}`,
                        background: selected ? 'rgba(0, 240, 255, 0.18)' : 'transparent',
                        color: selected ? '#00f0ff' : '#e2e8f0',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {selected ? '✓ ' : ''}{name}
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Offre du partenaire */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '10px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.75)',
              border: `1px solid ${activeTrade.partnerOffer.confirmed ? '#22c55e' : 'rgba(168, 85, 247, 0.35)'}`,
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#c084fc' }}>
              Offre de {activeTrade.partnerNickname} {activeTrade.partnerOffer.confirmed ? '✓ Prêt' : ''}
            </div>

            <div style={{ fontSize: '13px', fontWeight: 700, color: '#fbbf24' }}>
              {activeTrade.partnerOffer.delix} DLX
            </div>

            <div style={{ fontSize: '11px', color: '#94a3b8' }}>Articles proposés :</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {partnerItems.length === 0 ? (
                <div style={{ fontSize: '11px', color: '#64748b' }}>Aucun article</div>
              ) : (
                partnerItems.map((id) => (
                  <div
                    key={id}
                    style={{
                      padding: '5px 8px',
                      borderRadius: '6px',
                      background: 'rgba(168, 85, 247, 0.14)',
                      border: '1px solid rgba(168, 85, 247, 0.45)',
                      fontSize: '11px',
                      color: '#f3e8ff',
                    }}
                  >
                    {getShopItem(id)?.name ?? id}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
            padding: '12px 16px',
            borderTop: '1px solid rgba(148, 163, 184, 0.2)',
          }}
        >
          <button
            type="button"
            onClick={() => onCancel(activeTrade.tradeId)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(239, 68, 68, 0.55)',
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#fca5a5',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={activeTrade.myOffer.confirmed}
            onClick={() => onConfirm(activeTrade.tradeId)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              background: activeTrade.myOffer.confirmed ? '#166534' : '#22c55e',
              color: activeTrade.myOffer.confirmed ? '#bbf7d0' : '#0b0e14',
              fontSize: '12px',
              fontWeight: 700,
              cursor: activeTrade.myOffer.confirmed ? 'default' : 'pointer',
            }}
          >
            {activeTrade.myOffer.confirmed ? 'En attente…' : 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  )
}
