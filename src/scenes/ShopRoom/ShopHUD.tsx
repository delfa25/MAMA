import {
  CATEGORY_LABELS,
  RARITY_COLORS,
  RARITY_LABELS,
  getShopItem,
} from '../../data/shopCatalog'
import type { EconomyState } from '../../state/economyStore'

export interface ShopHUDProps {
  economy: EconomyState
  isConnectedToShop: boolean
  inspectedItemId: string | null
  isPinned: boolean
  onBuy: (itemId: string) => void
  onEquip: (itemId: string) => void
  onCloseCard: () => void
}

// Fiche légère d'article affichée au survol, à l'approche ou à la sélection dans la salle Boutique
export function ShopHUD({
  economy,
  isConnectedToShop,
  inspectedItemId,
  isPinned,
  onBuy,
  onEquip,
  onCloseCard,
}: ShopHUDProps) {
  const item = getShopItem(inspectedItemId)

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 13,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      {/* En-tête discret de la salle */}
      <div
        style={{
          position: 'absolute',
          top: 58,
          left: '50%',
          transform: 'translateX(-50%)',
          padding: '6px 14px',
          borderRadius: '10px',
          background: 'rgba(11, 14, 20, 0.78)',
          border: '1px solid rgba(251, 191, 36, 0.55)',
          color: '#fbbf24',
          fontSize: '12px',
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        Boutique · {economy.delix} DLX
      </div>

      {/* Fiche de détails (survol, approche ou sélection) */}
      {item && (() => {
        const owned = economy.ownedIds.includes(item.id)
        const equipped =
          item.category === 'skin'
            ? economy.equipped.skinId === item.id
            : item.category === 'outfit'
              ? economy.equipped.outfitId === item.id
              : item.category === 'weapon'
                ? economy.equipped.weaponId === item.id
                : economy.equipped.accessoryId === item.id
        const canAfford = economy.delix >= item.price
        const canPurchase = isConnectedToShop
        const rarityColor = RARITY_COLORS[item.rarity]

        return (
          <div
            style={{
              position: 'absolute',
              bottom: 76,
              left: '50%',
              transform: 'translateX(-50%)',
              pointerEvents: 'auto',
              width: 'min(92vw, 350px)',
              padding: '14px 16px',
              borderRadius: '12px',
              background: 'rgba(11, 14, 20, 0.9)',
              border: `1px solid ${equipped ? 'rgba(0, 240, 255, 0.75)' : rarityColor}`,
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '15px', fontWeight: 700 }}>{item.name}</span>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: '999px',
                      color: rarityColor,
                      border: `1px solid ${rarityColor}77`,
                    }}
                  >
                    {RARITY_LABELS[item.rarity]}
                  </span>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                    {CATEGORY_LABELS[item.category]}
                  </span>
                </div>
                <span style={{ fontSize: '12px', color: '#cbd5e1' }}>{item.description}</span>
                {item.weaponStats && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '4px 10px',
                      marginTop: '4px',
                      padding: '6px 8px',
                      borderRadius: '8px',
                      background: 'rgba(15, 23, 42, 0.8)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      fontSize: '11px',
                      color: '#bae6fd',
                    }}
                  >
                    <span>Cadence : {item.weaponStats.fireRateLabel}</span>
                    <span>Vitesse : {item.weaponStats.speedLabel}</span>
                    <span>Précision : {item.weaponStats.precisionLabel}</span>
                    <span style={{ color: '#fbbf24' }}>{item.weaponStats.bonusLabel}</span>
                  </div>
                )}
              </div>

              {isPinned && (
                <button
                  type="button"
                  aria-label="Fermer la fiche"
                  onClick={onCloseCard}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#94a3b8',
                    fontSize: '18px',
                    lineHeight: 1,
                    cursor: 'pointer',
                    padding: '0 4px',
                  }}
                >
                  ×
                </button>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: owned ? '#34d399' : '#fbbf24' }}>
                {equipped ? 'Équipé' : owned ? 'Possédé' : `Prix : ${item.price} DLX`}
              </span>

              {owned ? (
                <button
                  type="button"
                  disabled={item.category === 'skin' && equipped}
                  onClick={() => onEquip(item.id)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '8px',
                    border: equipped
                      ? '1px solid rgba(0, 240, 255, 0.7)'
                      : '1px solid rgba(148, 163, 184, 0.45)',
                    background: equipped ? 'rgba(0, 240, 255, 0.2)' : 'rgba(30, 41, 59, 0.92)',
                    color: equipped ? '#00f0ff' : '#f8fafc',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: item.category === 'skin' && equipped ? 'default' : 'pointer',
                  }}
                >
                  {equipped ? (item.category === 'skin' ? 'Équipé' : 'Retirer') : 'Équiper'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canAfford || !canPurchase}
                  onClick={() => onBuy(item.id)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    background: canAfford && canPurchase ? '#fbbf24' : '#334155',
                    color: canAfford && canPurchase ? '#0b0e14' : '#94a3b8',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: canAfford && canPurchase ? 'pointer' : 'not-allowed',
                  }}
                >
                  {!canPurchase
                    ? 'Connexion serveur requise'
                    : canAfford
                      ? `Acheter (${item.price} DLX)`
                      : 'Solde insuffisant'}
                </button>
              )}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
