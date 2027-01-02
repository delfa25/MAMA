import { useEffect, useState } from 'react'
import {
  CATEGORY_LABELS,
  RARITY_COLORS,
  getShopItem,
  type ShopCategory,
  type ShopItem,
} from '../../data/shopCatalog'
import { isItemTransferable, type EconomyState } from '../../state/economyStore'
import type { ConnectionStatus, RemotePlayerSummary } from '../../network/colyseusClient'

export interface InventoryBagProps {
  isOpen: boolean
  playerColor: string
  onColorChange: (color: string) => void
  economy: EconomyState
  connectionStatus: ConnectionStatus
  accountSynced: boolean
  isPersistent: boolean | null
  saveStatus: 'idle' | 'saving' | 'saved' | 'error'
  nearbyPlayers: RemotePlayerSummary[]
  onClose: () => void
  onSave: () => void
  onEquip: (itemId: string) => void
  onDrop: (itemId: string) => void
  onRequestTrade: (targetSessionId: string) => void
}

type BagTab = 'all' | ShopCategory | 'misc'

type PendingAction =
  | { kind: 'activate'; itemId: string; label: string }
  | { kind: 'deactivate'; itemId: string; label: string }
  | { kind: 'drop'; itemId: string; label: string }
  | { kind: 'trade'; targetSessionId: string; partnerName: string; itemLabel?: string }

const BAG_TABS: ReadonlyArray<{ id: BagTab; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'skin', label: 'Skins' },
  { id: 'outfit', label: 'Costumes' },
  { id: 'weapon', label: 'Armes' },
  { id: 'accessory', label: 'Accessoires' },
  { id: 'misc', label: 'Divers' },
]

const SIGNATURE_COLORS = ['#38bdf8', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#fb7185', '#22d3ee', '#c084fc']

// Sac / Inventaire style GTA : statut Actif / Inactif + confirmation avant chaque action
export function InventoryBag({
  isOpen,
  playerColor,
  onColorChange,
  economy,
  connectionStatus,
  accountSynced,
  isPersistent,
  saveStatus,
  nearbyPlayers,
  onClose,
  onSave,
  onEquip,
  onDrop,
  onRequestTrade,
}: InventoryBagProps) {
  const [activeTab, setActiveTab] = useState<BagTab>('all')
  const [selectedTradeTarget, setSelectedTradeTarget] = useState<string>('')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const isOnline = connectionStatus === 'connected' && accountSynced
  const isSyncingAccount = connectionStatus !== 'offline' && !accountSynced

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (pendingAction) {
          setPendingAction(null)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose, pendingAction])

  if (!isOpen) return null

  const ownedItems: ShopItem[] = []
  for (const id of economy.ownedIds) {
    const item = getShopItem(id)
    if (item) ownedItems.push(item)
  }

  const filtered =
    activeTab === 'all'
      ? ownedItems
      : activeTab === 'misc'
        ? []
        : ownedItems.filter((item) => item.category === activeTab)

  const isActive = (item: ShopItem): boolean => {
    if (item.category === 'skin') return economy.equipped.skinId === item.id
    if (item.category === 'outfit') return economy.equipped.outfitId === item.id
    if (item.category === 'weapon') return economy.equipped.weaponId === item.id
    return economy.equipped.accessoryId === item.id
  }

  const tradePartner =
    nearbyPlayers.find((p) => p.sessionId === selectedTradeTarget) ?? nearbyPlayers[0] ?? null
  const tradeTargetId = tradePartner?.sessionId ?? ''

  const handleConfirmPending = () => {
    if (!pendingAction) return
    const action = pendingAction
    setPendingAction(null)

    if (action.kind === 'activate' || action.kind === 'deactivate') {
      onEquip(action.itemId)
    } else if (action.kind === 'drop') {
      onDrop(action.itemId)
    } else if (action.kind === 'trade') {
      onRequestTrade(action.targetSessionId)
    }
  }

  const handleRequestClose = () => {
    setPendingAction(null)
    onClose()
  }

  const confirmDetails = (() => {
    if (!pendingAction) return null
    if (pendingAction.kind === 'activate') {
      return {
        title: 'Activer l’article ?',
        message: `Veux-tu activer « ${pendingAction.label} » sur ton avatar ?`,
        accent: '#00f0ff',
        confirmLabel: 'Activer',
      }
    }
    if (pendingAction.kind === 'deactivate') {
      return {
        title: 'Désactiver l’article ?',
        message: `Veux-tu désactiver « ${pendingAction.label} » et le ranger dans ton sac ?`,
        accent: '#94a3b8',
        confirmLabel: 'Désactiver',
      }
    }
    if (pendingAction.kind === 'drop') {
      return {
        title: 'Déposer au sol ?',
        message: `« ${pendingAction.label} » sera retiré de ton sac et posé devant ton avatar. N’importe quel joueur pourra le ramasser.`,
        accent: '#fbbf24',
        confirmLabel: 'Déposer',
      }
    }
    return {
      title: 'Proposer un échange ?',
      message: pendingAction.itemLabel
        ? `Inviter ${pendingAction.partnerName} à un échange privé (tu pourras sélectionner « ${pendingAction.itemLabel} » dans la fenêtre d’échange) ?`
        : `Inviter ${pendingAction.partnerName} à un échange privé ?`,
      accent: '#c084fc',
      confirmLabel: 'Envoyer l’invitation',
    }
  })()

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sac / Inventaire"
      onClick={handleRequestClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(11, 14, 20, 0.55)',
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
          position: 'relative',
          width: 'min(94vw, 500px)',
          maxHeight: '82vh',
          borderRadius: '14px',
          background: 'rgba(11, 14, 20, 0.95)',
          border: '1px solid rgba(0, 240, 255, 0.55)',
          color: '#f1f5f9',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* En-tête */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '14px 16px',
            borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', color: '#00f0ff' }}>Mon Sac</h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              {ownedItems.length} article{ownedItems.length > 1 ? 's' : ''} · Solde privé :{' '}
              <strong style={{ color: '#fbbf24' }}>{economy.delix} DLX</strong>
            </span>
            <div role="status" style={{ fontSize: '11px', color: saveStatus === 'error' ? '#fca5a5' : '#94a3b8', marginTop: 3 }}>
              {saveStatus === 'saving'
                ? 'Sauvegarde en cours…'
                : saveStatus === 'saved'
                  ? isPersistent === false
                    ? 'Sauvegardé en mémoire · non durable'
                    : 'Compte sauvegardé'
                  : saveStatus === 'error'
                    ? 'Échec de sauvegarde'
                    : isPersistent === false
                      ? 'Serveur sans PostgreSQL · données volatiles'
                      : 'Sauvegarde automatique activée'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={onSave}
              disabled={!isOnline || saveStatus === 'saving'}
              title={!isOnline ? 'Synchronisation du compte requise pour sauvegarder' : 'Sauvegarder le compte maintenant'}
              style={{
                border: '1px solid rgba(0, 240, 255, 0.55)',
                borderRadius: '7px',
                background: isOnline ? 'rgba(0, 240, 255, 0.14)' : '#1e293b',
                color: isOnline ? '#a5f3fc' : '#64748b',
                fontSize: '11px',
                fontWeight: 700,
                padding: '7px 9px',
                cursor: isOnline && saveStatus !== 'saving' ? 'pointer' : 'not-allowed',
              }}
            >
              {saveStatus === 'saving' ? 'Sauvegarde…' : 'Sauvegarder'}
            </button>
            <button
              type="button"
              aria-label="Fermer le sac"
              onClick={handleRequestClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '22px',
                lineHeight: 1,
                cursor: 'pointer',
                padding: '2px 6px',
              }}
            >
              ×
            </button>
          </div>
        </div>

        <section aria-label="Signature de l’avatar" style={{ padding: '10px 14px', borderBottom: '1px solid rgba(148, 163, 184, 0.16)' }}>
          <div style={{ color: '#cbd5e1', fontSize: 12, marginBottom: 8 }}>Couleur de signature</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {SIGNATURE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Signature ${color}`}
                aria-pressed={playerColor === color}
                onClick={() => onColorChange(color)}
                style={{
                  width: 27, height: 27, borderRadius: '50%', background: color, cursor: 'pointer',
                  border: playerColor === color ? '2px solid white' : '2px solid #334155',
                  boxShadow: playerColor === color ? `0 0 8px ${color}` : 'none',
                }}
              />
            ))}
          </div>
        </section>

        {/* Onglets par catégorie */}
        <div
          style={{
            display: 'flex',
            gap: '6px',
            padding: '10px 14px',
            overflowX: 'auto',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
          }}
        >
          {BAG_TABS.map((tab) => {
            const selected = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: `1px solid ${selected ? '#00f0ff' : 'rgba(148, 163, 184, 0.28)'}`,
                  background: selected ? 'rgba(0, 240, 255, 0.16)' : 'transparent',
                  color: selected ? '#00f0ff' : '#cbd5e1',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Sélection rapide d'un joueur pour l'échange */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            background: 'rgba(15, 23, 42, 0.65)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            fontSize: '12px',
          }}
        >
          <span style={{ color: '#cbd5e1', whiteSpace: 'nowrap' }}>Échange :</span>
          {!isOnline ? (
            <span style={{ color: '#64748b' }}>
              {isSyncingAccount ? 'Synchronisation du compte…' : 'Hors ligne (mode solo)'}
            </span>
          ) : nearbyPlayers.length === 0 ? (
            <span style={{ color: '#64748b' }}>Aucun autre joueur dans la salle</span>
          ) : (
            <>
              <select
                value={tradeTargetId}
                onChange={(e) => setSelectedTradeTarget(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: '#0f172a',
                  color: '#f8fafc',
                  border: '1px solid rgba(148, 163, 184, 0.4)',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '12px',
                }}
              >
                {nearbyPlayers.map((p) => (
                  <option key={p.sessionId} value={p.sessionId}>
                    {p.nickname}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (tradePartner) {
                    setPendingAction({
                      kind: 'trade',
                      targetSessionId: tradePartner.sessionId,
                      partnerName: tradePartner.nickname,
                    })
                  }
                }}
                style={{
                  padding: '5px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#fbbf24',
                  color: '#0b0e14',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Échanger
              </button>
            </>
          )}
        </div>

        {/* Liste des articles possédés avec badge Actif / Inactif */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {filtered.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', padding: '18px 0' }}>
              Aucun article dans cette catégorie.
            </div>
          ) : (
            filtered.map((item) => {
              const active = isActive(item)
              const isBaseSkin = item.id === 'skin_elf_male'
              const canDeactivate = active && !isBaseSkin
              const transferable = isItemTransferable(item.id)
              const rarityColor = RARITY_COLORS[item.rarity]

              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '9px 10px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.78)',
                    border: `1px solid ${active ? 'rgba(0, 240, 255, 0.65)' : `${rarityColor}44`}`,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc' }}>
                        {item.name}
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          border: `1px solid ${active ? 'rgba(34, 197, 94, 0.6)' : 'rgba(148, 163, 184, 0.35)'}`,
                          background: active ? 'rgba(34, 197, 94, 0.16)' : 'rgba(100, 116, 139, 0.15)',
                          color: active ? '#4ade80' : '#94a3b8',
                        }}
                      >
                        {active ? 'Actif' : 'Inactif'}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                      {CATEGORY_LABELS[item.category]}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <button
                      type="button"
                      disabled={isBaseSkin && active}
                      title={
                        isBaseSkin && active
                          ? 'Avatar de base actif par défaut'
                          : active
                            ? 'Désactiver cet article'
                            : 'Activer cet article'
                      }
                      onClick={() =>
                        setPendingAction({
                          kind: active ? 'deactivate' : 'activate',
                          itemId: item.id,
                          label: item.name,
                        })
                      }
                      style={{
                        padding: '6px 9px',
                        borderRadius: '7px',
                        border: active
                          ? canDeactivate
                            ? '1px solid rgba(148, 163, 184, 0.5)'
                            : '1px solid rgba(34, 197, 94, 0.5)'
                          : '1px solid rgba(0, 240, 255, 0.55)',
                        background: active
                          ? canDeactivate
                            ? '#1e293b'
                            : 'rgba(34, 197, 94, 0.14)'
                          : 'rgba(0, 240, 255, 0.16)',
                        color: active ? (canDeactivate ? '#e2e8f0' : '#4ade80') : '#00f0ff',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: isBaseSkin && active ? 'default' : 'pointer',
                      }}
                    >
                      {active ? (canDeactivate ? 'Désactiver' : 'Actif') : 'Activer'}
                    </button>

                    <button
                      type="button"
                      disabled={!isOnline || !transferable}
                      title={
                        !isOnline
                          ? 'Connexion serveur requise pour déposer au sol'
                          : !transferable
                            ? 'L’avatar de base ne peut pas être déposé'
                            : 'Déposer devant ton avatar'
                      }
                      onClick={() =>
                        setPendingAction({
                          kind: 'drop',
                          itemId: item.id,
                          label: item.name,
                        })
                      }
                      style={{
                        padding: '6px 9px',
                        borderRadius: '7px',
                        border: '1px solid rgba(251, 191, 36, 0.45)',
                        background: isOnline && transferable ? 'rgba(251, 191, 36, 0.14)' : '#1e293b',
                        color: isOnline && transferable ? '#fde68a' : '#64748b',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: isOnline && transferable ? 'pointer' : 'not-allowed',
                      }}
                    >
                      Déposer
                    </button>

                    <button
                      type="button"
                      disabled={!isOnline || !transferable || !tradePartner}
                      title={
                        !isOnline
                          ? 'Hors ligne'
                          : !tradePartner
                            ? 'Aucun joueur dans la salle'
                            : !transferable
                              ? 'Non échangeable'
                              : 'Proposer un échange'
                      }
                      onClick={() => {
                        if (tradePartner) {
                          setPendingAction({
                            kind: 'trade',
                            targetSessionId: tradePartner.sessionId,
                            partnerName: tradePartner.nickname,
                            itemLabel: item.name,
                          })
                        }
                      }}
                      style={{
                        padding: '6px 9px',
                        borderRadius: '7px',
                        border: '1px solid rgba(168, 85, 247, 0.45)',
                        background:
                          isOnline && transferable && tradePartner
                            ? 'rgba(168, 85, 247, 0.16)'
                            : '#1e293b',
                        color: isOnline && transferable && tradePartner ? '#e9d5ff' : '#64748b',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: isOnline && transferable && tradePartner ? 'pointer' : 'not-allowed',
                      }}
                    >
                      Échanger
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div
          style={{
            padding: '8px 14px',
            borderTop: '1px solid rgba(148, 163, 184, 0.16)',
            fontSize: '11px',
            color: '#94a3b8',
            textAlign: 'center',
          }}
        >
          Raccourci : I / Tab pour ouvrir ou fermer · Échap pour annuler / fermer
        </div>

        {/* Modale de confirmation obligatoire avant Activer / Désactiver / Déposer / Échanger */}
        {confirmDetails && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={confirmDetails.title}
            onClick={() => setPendingAction(null)}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(11, 14, 20, 0.78)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              zIndex: 5,
            }}
          >
            <div
              onClick={(event) => event.stopPropagation()}
              style={{
                width: 'min(90%, 340px)',
                borderRadius: '12px',
                background: '#0f172a',
                border: `1px solid ${confirmDetails.accent}`,
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '16px', fontWeight: 700, color: confirmDetails.accent }}>
                {confirmDetails.title}
              </div>
              <div style={{ fontSize: '13px', lineHeight: 1.45, color: '#cbd5e1' }}>
                {confirmDetails.message}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.45)',
                    background: 'transparent',
                    color: '#e2e8f0',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPending}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    background: confirmDetails.accent,
                    color: '#0b0e14',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {confirmDetails.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
