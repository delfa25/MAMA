import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { XR, createXRStore } from '@react-three/xr'
import { ACESFilmicToneMapping, type Group } from 'three'
import { HubEnvironment } from './components/Scene/HubEnvironment'
import { Lighting } from './components/Scene/Lighting'
import { Portal } from './components/Scene/Portal'
import { LeaderboardBoard } from './components/Scene/LeaderboardBoard'
import { DroppedItems } from './components/Scene/DroppedItems'
import { HubScene } from './scenes/Hub'
import { PlanetRegion } from './worlds/PlanetRegion'
import { getPlanet, PLANETS } from './worlds/planets'
import { ALIEN_BOUNDS, ALIEN_CAMERA_BOUNDS, ALIEN_COLLIDERS } from './worlds/planetLayout'
import { EARTH_BOUNDS, EARTH_CAMERA_BOUNDS, EARTH_COLLIDERS, EARTH_SPAWN_POS } from './scenes/Earth/earthLayout'
import {
  getVesperHeight,
  VESPER_BOUNDS,
  VESPER_CAMERA_BOUNDS,
  VESPER_COLLIDERS,
  VESPER_SPAWN_POS,
} from './scenes/Vesper/vesperLayout'
import {
  VesperWarzone,
  type VesperBurstEvent,
  type VesperTracerEvent,
} from './scenes/Vesper/VesperWarzone'
import { VesperHUD, type VesperKillFeedEntry } from './scenes/Vesper/VesperHUD'
import {
  findNearestAvailableSeat,
  HUB_CAMERA_BOUNDS,
  HUB_COLLIDERS,
  HUB_LEADERBOARD_POS,
  HUB_PORTAL_COLLECTE_POS,
  HUB_PORTAL_SHOP_POS,
  HUB_PORTAL_TIR_POS,
  HUB_ROOM_BOUNDS,
  HUB_SEATS,
  type SeatSpot,
} from './scenes/Hub/hubLayout'
import {
  AvatarController,
  type EmoteTrigger,
  type JoystickState,
  type MovementPosture,
} from './components/Player/AvatarController'
import type { AvatarAnim, EmoteId } from './components/Player/AvatarModel'
import { CameraRig } from './components/Player/CameraRig'
import { RemotePlayers } from './components/Player/RemotePlayers'
import { HUD, type SceneId } from './components/UI/HUD'
import { AuthModal } from './components/UI/AuthModal'
import { ChatPanel } from './components/UI/ChatPanel'
import { InventoryBag } from './components/UI/InventoryBag'
import { TradeModal } from './components/UI/TradeModal'
import { MiniGame1 } from './games/MiniGame1'
import { MiniGame1HUD } from './games/MiniGame1/MiniGame1HUD'
import {
  COLLECTE_CAMERA_BOUNDS,
  COLLECTE_COLLIDERS,
  COLLECTE_ROOM_BOUNDS,
  createInitialHudState,
  saveBestTime,
  type MiniGame1HudState,
} from './games/MiniGame1/constants'
import { MiniGame2 } from './games/MiniGame2'
import { MiniGame2HUD } from './games/MiniGame2/MiniGame2HUD'
import {
  TIR_CAMERA_BOUNDS,
  TIR_COLLIDERS,
  TIR_ROOM_BOUNDS,
  createInitialMg2HudState,
  saveMg2BestScore,
  type MiniGame2HudState,
} from './games/MiniGame2/constants'
import { resolveActiveRangeWeapon } from './procedural/weaponStats'
import { ShopRoom } from './scenes/ShopRoom'
import {
  SHOP_CAMERA_BOUNDS,
  SHOP_COLLIDERS,
  SHOP_ROOM_BOUNDS,
} from './scenes/ShopRoom/shopLayout'
import { ShopHUD } from './scenes/ShopRoom/ShopHUD'
import {
  isSfxMuted,
  playCoinPickup,
  playCrossbowShot,
  playKnifeSlash,
  playPistolShot,
  playPunchSwing,
  playPortal,
  setSfxMuted,
} from './utils/sfx'
import {
  MamaNetworkClient,
  loadNickname,
  loadPlayerColor,
  saveNickname,
  savePlayerColor,
  type ChatMessage,
  type NetworkSnapshot,
  type RemotePlayerData,
  type TradeInviteEvent,
  type TradeStateEvent,
  type TradeWaitingEvent,
} from './network/colyseusClient'
import {
  loadAvatarId,
  normalizeAvatarId,
  saveAvatarId,
  type AvatarId,
} from './constants/avatars'
import { getShopItem, getSkinItemByAvatarId } from './data/shopCatalog'
import {
  loadGraphicsQuality,
  saveGraphicsQuality,
  type GraphicsQuality,
  updateActiveGraphicsQuality,
} from './state/graphicsQuality'
import {
  addDelix,
  addOwnedItem,
  equipShopItem,
  loadEconomyState,
  removeOwnedItem,
  resetAfterVesperWipe,
  saveEconomyState,
  type EconomyState,
} from './state/economyStore'
import {
  clearStoredAuth,
  fetchCurrentAccount,
  loadStoredAccount,
  loadStoredAuthToken,
  logoutAccount,
  saveStoredAuth,
  type AccountProfile,
  type AuthSessionResult,
} from './services/authClient'
import {
  createEmptyLeaderboards,
  loadLocalLeaderboards,
  mergeLeaderboards,
  recordLocalScore,
  type GameId,
  type LeaderboardState,
} from './services/leaderboard'

const store = createXRStore()
const GraphicsQualityEffects = lazy(() =>
  import('./components/Scene/GraphicsQualityEffects').then((module) => ({
    default: module.GraphicsQualityEffects,
  })),
)

const TELEPORT_COOLDOWN_MS = 1000
const FADE_HALF_DURATION_MS = 90 // 180 ms total (90 ms fermeture + 90 ms ouverture)

const INITIAL_NETWORK_SNAPSHOT: NetworkSnapshot = {
  status: 'offline',
  accountSynced: false,
  roomName: null,
  sessionId: null,
  playerCount: 1,
  roster: [],
  droppedItems: [],
  droppedCoins: [],
}

const CHAT_HISTORY_LIMIT = 20
const CHAT_BUBBLE_DURATION_MS = 4000
const TOAST_DURATION_MS = 2800

function economyFromAccount(profile: AccountProfile): EconomyState {
  const ownedIds = Array.from(
    new Set(profile.inventory.map((entry) => entry.itemId).filter((id) => Boolean(getShopItem(id)))),
  )
  if (!ownedIds.includes('skin_elf_male')) ownedIds.push('skin_elf_male')
  const accountSkin = getSkinItemByAvatarId(normalizeAvatarId(profile.avatarId))?.id ?? 'skin_elf_male'
  const owned = new Set(ownedIds)
  const outfitId = profile.equipment.outfitId ?? ''
  const weaponId = profile.equipment.weaponId ?? ''
  const accessoryId = profile.equipment.accessoryId ?? ''

  return {
    delix: profile.delix,
    ownedIds,
    equipped: {
      skinId: owned.has(accountSkin) ? accountSkin : 'skin_elf_male',
      outfitId: owned.has(outfitId) && getShopItem(outfitId)?.category === 'outfit' ? outfitId : '',
      weaponId: owned.has(weaponId) && getShopItem(weaponId)?.category === 'weapon' ? weaponId : '',
      accessoryId:
        owned.has(accessoryId) && getShopItem(accessoryId)?.category === 'accessory' ? accessoryId : '',
    },
  }
}

function getArrivalSpawn(from: SceneId, to: SceneId): { pos: [number, number, number]; yaw: number } {
  if (to === 'hub') {
    const planet = getPlanet(from)
    if (planet) {
      return { pos: [planet.gate[0], 0, planet.gate[2] + 2.8], yaw: 0 }
    }
    if (from === 'tir') {
      // Dos au portail violet (Stand de Tir)
      return { pos: [HUB_PORTAL_TIR_POS[0], 0, HUB_PORTAL_TIR_POS[2] + 2.8], yaw: 0 }
    }
    if (from === 'shop') {
      // Dos au portail doré (Boutique)
      return { pos: [HUB_PORTAL_SHOP_POS[0], 0, HUB_PORTAL_SHOP_POS[2] + 2.8], yaw: 0 }
    }
    // Dos au portail cyan (Collecte d'Orbes)
    return { pos: [HUB_PORTAL_COLLECTE_POS[0], 0, HUB_PORTAL_COLLECTE_POS[2] + 2.8], yaw: 0 }
  }
  if (to === 'terre') {
    return { pos: [EARTH_SPAWN_POS[0], EARTH_SPAWN_POS[1], EARTH_SPAWN_POS[2]], yaw: 0 }
  }
  if (to === 'vesper') {
    return {
      pos: [
        VESPER_SPAWN_POS[0],
        getVesperHeight(VESPER_SPAWN_POS[0], VESPER_SPAWN_POS[2]),
        VESPER_SPAWN_POS[2],
      ],
      yaw: 0,
    }
  }
  if (getPlanet(to)) return { pos: [0, 0, -17], yaw: 0 }
  // Dos au portail de retour à l'intérieur de Collecte d'Orbes / Stand de Tir / Boutique
  return { pos: [0, 0, -3.2], yaw: 0 }
}

export default function App() {
  const [touchDevice] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() =>
    loadGraphicsQuality(touchDevice),
  )
  const [activeScene, setActiveScene] = useState<SceneId>('hub')
  const activePlanet = getPlanet(activeScene)
  const [isFading, setIsFading] = useState(false)
  const [isTutorialOpen, setIsTutorialOpen] = useState(false)
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false)
  const [isBagOpen, setIsBagOpen] = useState(false)
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const [isGraphicsSettingsOpen, setIsGraphicsSettingsOpen] = useState(false)
  const [authToken, setAuthToken] = useState<string | null>(() => loadStoredAuthToken())
  const [account, setAccount] = useState<AccountProfile | null>(() => loadStoredAccount())
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => Boolean(loadStoredAuthToken()))
  const [isAuthPersistent, setIsAuthPersistent] = useState<boolean | null>(null)
  const [isChatFocused, setIsChatFocused] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [activeBubbles, setActiveBubbles] = useState<Record<string, string>>({})
  const [rewardToast, setRewardToast] = useState<string | null>(null)
  const [emoteTrigger, setEmoteTrigger] = useState<EmoteTrigger | null>(null)
  const [isMuted, setIsMuted] = useState<boolean>(() => isSfxMuted())
  const [sprintToggled, setSprintToggled] = useState(false)
  const [movementPosture, setMovementPosture] = useState<MovementPosture>('stand')
  const [jumpTrigger, setJumpTrigger] = useState(0)
  const [nickname, setNickname] = useState<string>(() => loadNickname())
  const [playerColor, setPlayerColor] = useState<string>(() => loadPlayerColor())
  const [economy, setEconomy] = useState<EconomyState>(() => loadEconomyState(loadAvatarId()))
  const [networkSnapshot, setNetworkSnapshot] = useState<NetworkSnapshot>(INITIAL_NETWORK_SNAPSHOT)
  const isAuthPersistentRef = useRef(isAuthPersistent)

  // États d'échange P2P privé
  const [incomingTradeInvite, setIncomingTradeInvite] = useState<TradeInviteEvent | null>(null)
  const [waitingTrade, setWaitingTrade] = useState<TradeWaitingEvent | null>(null)
  const [activeTrade, setActiveTrade] = useState<TradeStateEvent | null>(null)

  // États d'inspection dans la salle Boutique 3D
  const [shopSelectedId, setShopSelectedId] = useState<string | null>(null)
  const [shopHoveredId, setShopHoveredId] = useState<string | null>(null)
  const [shopNearbyId, setShopNearbyId] = useState<string | null>(null)

  // État d'assise dans le Salon du Hub
  const [activeSeat, setActiveSeat] = useState<SeatSpot | null>(null)
  const [nearbySeat, setNearbySeat] = useState<SeatSpot | null>(null)

  const occupiedSeatIds = useMemo(() => {
    const set = new Set<string>()
    for (const p of networkSnapshot.roster) {
      if (p.seatId) set.add(p.seatId)
    }
    return set
  }, [networkSnapshot.roster])

  const activeAvatarId: AvatarId = useMemo(() => {
    const skin = getShopItem(economy.equipped.skinId)
    return skin?.category === 'skin' && skin.avatarId ? skin.avatarId : 'elf_male'
  }, [economy.equipped.skinId])

  const [localLeaderboards, setLocalLeaderboards] = useState<LeaderboardState>(() =>
    loadLocalLeaderboards(),
  )
  const [remoteLeaderboards, setRemoteLeaderboards] = useState<LeaderboardState>(() =>
    createEmptyLeaderboards(),
  )
  const mergedLeaderboards = useMemo(
    () => mergeLeaderboards(localLeaderboards, remoteLeaderboards),
    [localLeaderboards, remoteLeaderboards],
  )

  const [minigame1Hud, setMinigame1Hud] = useState<MiniGame1HudState>(() => createInitialHudState())
  const [minigame1StartSignal, setMinigame1StartSignal] = useState(0)
  const [minigame2Hud, setMinigame2Hud] = useState<MiniGame2HudState>(() =>
    createInitialMg2HudState(),
  )
  const [minigame2StartSignal, setMinigame2StartSignal] = useState(0)
  const [rangeWeaponSlot, setRangeWeaponSlot] = useState<1 | 2 | 3 | 4>(1)
  const [shotRecoilTrigger, setShotRecoilTrigger] = useState(0)
  const [earthZone, setEarthZone] = useState<'explore' | 'collecte' | 'tir'>('explore')
  const earthZoneRef = useRef<'explore' | 'collecte' | 'tir'>('explore')

  // État PvP local pour la planète de guerre Vesper
  const [vesperHp, setVesperHp] = useState(100)
  const [vesperDeaths, setVesperDeaths] = useState(0)
  const [vesperKills, setVesperKills] = useState(0)
  const [vesperShieldActive, setVesperShieldActive] = useState(false)
  const [vesperGuarding, setVesperGuarding] = useState(false)
  const [vesperDodgeTrigger, setVesperDodgeTrigger] = useState(0)
  const [vesperKillFeed, setVesperKillFeed] = useState<VesperKillFeedEntry[]>([])
  const [vesperBanner, setVesperBanner] = useState<string | null>(null)
  const [vesperTracer, setVesperTracer] = useState<VesperTracerEvent | null>(null)
  const [vesperBurst, setVesperBurst] = useState<VesperBurstEvent | null>(null)
  const vesperLightFireRef = useRef<(() => void) | null>(null)
  const vesperHeavyFireRef = useRef<(() => void) | null>(null)
  const vesperKillSeqRef = useRef(1)
  const vesperTracerSeqRef = useRef(1)
  const vesperBurstSeqRef = useRef(1)
  const vesperLastFireRef = useRef(0)
  const vesperBannerTimerRef = useRef<number | null>(null)
  const vesperShieldTimerRef = useRef<number | null>(null)
  const mySessionIdRef = useRef<string | null>(null)
  const navigateToRef = useRef<((scene: SceneId) => void) | null>(null)

  const slot1Weapon = useMemo(
    () => resolveActiveRangeWeapon(1, economy.ownedIds, economy.equipped.weaponId),
    [economy.equipped.weaponId, economy.ownedIds],
  )
  const slot2Weapon = useMemo(
    () => resolveActiveRangeWeapon(2, economy.ownedIds, economy.equipped.weaponId),
    [economy.equipped.weaponId, economy.ownedIds],
  )
  const slot3Weapon = useMemo(
    () => resolveActiveRangeWeapon(3, economy.ownedIds, economy.equipped.weaponId),
    [economy.equipped.weaponId, economy.ownedIds],
  )
  const isRangeShootingActive =
    activeScene === 'tir' || (activeScene === 'terre' && earthZone === 'tir')
  const isVesperActive = activeScene === 'vesper'
  const isShootingActive = isRangeShootingActive || isVesperActive
  const activeRangeWeapon = isShootingActive
    ? rangeWeaponSlot === 1
      ? slot1Weapon
      : rangeWeaponSlot === 2
        ? slot2Weapon
        : rangeWeaponSlot === 3
          ? slot3Weapon
          : null
    : null

  const activeSceneRef = useRef<SceneId>('hub')
  const nicknameRef = useRef(nickname)
  const playerColorRef = useRef(playerColor)
  const playerRef = useRef<Group | null>(null)
  const joystickRef = useRef<JoystickState>({ x: 0, y: 0 })
  const cameraYawRef = useRef<number>(Math.PI) // Au démarrage, face aux portails (-Z)
  const snapRequestedRef = useRef<boolean>(false)
  const isRunningRef = useRef<boolean>(false)
  const cooldownUntilRef = useRef<number>(0)
  const transitionTimerRef = useRef<number | null>(null)
  const rewardTimerRef = useRef<number | null>(null)
  const isTransitioningRef = useRef<boolean>(false)
  const networkClientRef = useRef<MamaNetworkClient | null>(null)
  const remotePlayersRef = useRef<Map<string, RemotePlayerData>>(new Map())
  const bubbleTimersRef = useRef<Map<string, number>>(new Map())
  const initialProfileRef = useRef({
    nickname,
    color: playerColor,
    avatarId: activeAvatarId,
    outfitId: economy.equipped.outfitId,
    weaponId: economy.equipped.weaponId,
    accessoryId: economy.equipped.accessoryId,
  })
  const pendingShopPurchaseRef = useRef<string | null>(null)

  useEffect(() => {
    activeSceneRef.current = activeScene
  }, [activeScene])

  useEffect(() => {
    isAuthPersistentRef.current = isAuthPersistent
  }, [isAuthPersistent])

  useEffect(() => {
    nicknameRef.current = nickname
  }, [nickname])

  useEffect(() => {
    mySessionIdRef.current = networkSnapshot.sessionId
  }, [networkSnapshot.sessionId])

  const syncProfile = useCallback(
    (nextName: string, nextEconomy: EconomyState) => {
      const skin = getShopItem(nextEconomy.equipped.skinId)
      const nextAvatarId: AvatarId =
        skin?.category === 'skin' && skin.avatarId ? skin.avatarId : 'elf_male'
      saveAvatarId(nextAvatarId)
      networkClientRef.current?.updateProfile({
        nickname: nextName,
        color: playerColorRef.current,
        avatarId: nextAvatarId,
        outfitId: nextEconomy.equipped.outfitId,
        weaponId: nextEconomy.equipped.weaponId,
        accessoryId: nextEconomy.equipped.accessoryId,
      })
    },
    [],
  )

  const showToast = useCallback((text: string) => {
    if (!text) return
    if (rewardTimerRef.current !== null) {
      window.clearTimeout(rewardTimerRef.current)
    }
    setRewardToast(text)
    rewardTimerRef.current = window.setTimeout(() => {
      setRewardToast(null)
      rewardTimerRef.current = null
    }, TOAST_DURATION_MS)
  }, [])

  const showVesperBanner = useCallback((text: string, durationMs = 2800) => {
    if (vesperBannerTimerRef.current !== null) {
      window.clearTimeout(vesperBannerTimerRef.current)
    }
    setVesperBanner(text)
    vesperBannerTimerRef.current = window.setTimeout(() => {
      setVesperBanner(null)
      vesperBannerTimerRef.current = null
    }, durationMs)
  }, [])

  const triggerVesperShield = useCallback(() => {
    if (vesperShieldTimerRef.current !== null) {
      window.clearTimeout(vesperShieldTimerRef.current)
    }
    setVesperShieldActive(true)
    vesperShieldTimerRef.current = window.setTimeout(() => {
      setVesperShieldActive(false)
      vesperShieldTimerRef.current = null
    }, 3000)
  }, [])

  const clearAllBubbles = useCallback(() => {
    bubbleTimersRef.current.forEach((timerId) => window.clearTimeout(timerId))
    bubbleTimersRef.current.clear()
    setActiveBubbles({})
  }, [])

  const handleChatMessage = useCallback((message: ChatMessage) => {
    setChatMessages((prev) => {
      const next = [...prev, message]
      return next.length > CHAT_HISTORY_LIMIT ? next.slice(-CHAT_HISTORY_LIMIT) : next
    })

    if (!message.sessionId) return
    const prevTimer = bubbleTimersRef.current.get(message.sessionId)
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer)
    }

    setActiveBubbles((prev) => ({
      ...prev,
      [message.sessionId]: message.text,
    }))

    const timerId = window.setTimeout(() => {
      bubbleTimersRef.current.delete(message.sessionId)
      setActiveBubbles((prev) => {
        if (!(message.sessionId in prev)) return prev
        const next = { ...prev }
        delete next[message.sessionId]
        return next
      })
    }, CHAT_BUBBLE_DURATION_MS)
    bubbleTimersRef.current.set(message.sessionId, timerId)
  }, [])

  const handleChatHistory = useCallback(
    (messages: ChatMessage[]) => {
      setChatMessages(messages)
      if (messages.length === 0) {
        clearAllBubbles()
      }
    },
    [clearAllBubbles],
  )

  const handleAwardDelix = useCallback(
    (amount: number) => {
      if (amount <= 0) return
      const serverExpected = networkSnapshot.status !== 'offline'
      if (networkClientRef.current?.awardDelix(amount)) return
      if (serverExpected) {
        showToast('Gain non confirmé par le serveur')
        return
      }
      setEconomy((prev) => addDelix(prev, amount))
      showToast(`+${amount} Delix · sauvegarde locale uniquement`)
    },
    [networkSnapshot.status, showToast],
  )

  const handleGraphicsQualityChange = (quality: GraphicsQuality) => {
    saveGraphicsQuality(quality)
    updateActiveGraphicsQuality(quality)
    setGraphicsQuality(quality)
  }

  useEffect(() => {
    updateActiveGraphicsQuality(graphicsQuality)
  }, [graphicsQuality])

  // Raccourcis I / Tab pour ouvrir/fermer le Sac (désactivés quand le chat ou une autre modale est actif)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isChatFocused) return
      const target = event.target
      const inField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      if (inField) return

      const key = event.key.toLowerCase()
      if (key === 'i' || event.key === 'Tab') {
        event.preventDefault()
        setIsTutorialOpen(false)
        setIsLeaderboardOpen(false)
        setIsGraphicsSettingsOpen(false)
        setIsBagOpen((prev) => !prev)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isChatFocused])

  // Initialise le client Colyseus une fois (repli solo transparent si le serveur est arrêté)
  useEffect(() => {
    const client = new MamaNetworkClient(
      initialProfileRef.current,
      setNetworkSnapshot,
      {
        onLeaderboard: setRemoteLeaderboards,
        onChatMessage: handleChatMessage,
        onChatHistory: handleChatHistory,
        onWalletUpdate: (delix) => {
          setEconomy((prev) => {
            const next = { ...prev, delix }
            saveEconomyState(next)
            return next
          })
          setAccount((prev) => {
            if (!prev) return prev
            const next = { ...prev, delix }
            const token = loadStoredAuthToken()
            if (token) saveStoredAuth(token, next)
            return next
          })
        },
        onWalletReward: (amount) => {
          showToast(`+${amount} Delix`)
        },
        onWalletRewardFailed: () => {
          showToast('Gain non sauvegardé · vérifie la connexion')
        },
        onShopPurchaseResult: ({ ok, reason }) => {
          if (ok) {
            showToast('Achat confirmé · sauvegarde automatique')
          } else {
            pendingShopPurchaseRef.current = null
            showToast(reason === 'insufficient_funds' ? 'Solde Delix insuffisant' : 'Achat impossible')
          }
        },
        onAccountSaved: (ok) => {
          setSaveStatus(ok ? 'saved' : 'error')
          showToast(
            ok
              ? isAuthPersistentRef.current === false
                ? 'Sauvegardé en mémoire · configure PostgreSQL pour conserver le compte'
                : 'Compte sauvegardé'
              : 'Sauvegarde impossible · réessaie',
          )
        },
        onProfileUpdateFailed: () => {
          showToast('Équipement non sauvegardé · vérifie tes articles')
        },
        onAccountSyncFailed: () => {
          showToast('Synchronisation du compte impossible · vérifie le serveur')
        },
        onAccountProfile: (profile) => {
          setAccount(profile)
          const token = loadStoredAuthToken()
          if (token) saveStoredAuth(token, profile)
          if (profile.bestScores.collecte !== undefined) saveBestTime(profile.bestScores.collecte)
          if (profile.bestScores.tir !== undefined) saveMg2BestScore(profile.bestScores.tir)
          const savedName = saveNickname(profile.nickname)
          setNickname(savedName)
          let next = economyFromAccount(profile)
          const ownedIds = new Set(next.ownedIds)
          const pendingItemId = pendingShopPurchaseRef.current
          const shouldEquipPurchased = pendingItemId !== null && ownedIds.has(pendingItemId)
          if (shouldEquipPurchased && pendingItemId) {
            next = equipShopItem(next, pendingItemId)
            pendingShopPurchaseRef.current = null
            syncProfile(profile.nickname, next)
          }
          saveEconomyState(next)
          setEconomy(next)
        },
        onSessionReplaced: () => {
          showToast('Session ouverte dans un autre onglet')
        },
        onDropAccepted: ({ itemId }) => {
          setEconomy((prev) => {
            const next = removeOwnedItem(prev, itemId)
            syncProfile(nicknameRef.current, next)
            return next
          })
          const name = getShopItem(itemId)?.name ?? itemId
          showToast(`Déposé : ${name}`)
        },
        onDropRejected: ({ reason }) => {
          showToast(
            reason === 'room_full'
              ? 'Trop d’objets au sol dans cette salle'
              : reason === 'not_owned'
                ? 'Cet article ne t’appartient plus'
                : 'Dépôt refusé · sauvegarde impossible',
          )
        },
        onPickupAccepted: ({ itemId }) => {
          setEconomy((prev) => addOwnedItem(prev, itemId))
          const name = getShopItem(itemId)?.name ?? itemId
          showToast(`Ramassé : ${name}`)
        },
        onTradeInvite: (invite) => {
          setIncomingTradeInvite(invite)
        },
        onTradeWaiting: (wait) => {
          setWaitingTrade(wait)
        },
        onTradeState: (state) => {
          setIncomingTradeInvite(null)
          setWaitingTrade(null)
          setIsBagOpen(false)
          setActiveTrade(state)
        },
        onTradeComplete: () => {
          setIncomingTradeInvite(null)
          setWaitingTrade(null)
          setActiveTrade(null)
          showToast('Échange effectué !')
        },
        onTradeCancelled: ({ reason }) => {
          setIncomingTradeInvite(null)
          setWaitingTrade(null)
          setActiveTrade(null)
          if (reason === 'declined') showToast('Échange refusé')
          else if (reason === 'cancelled') showToast('Échange annulé')
          else if (reason === 'disconnected') showToast('Partenaire déconnecté')
        },
        onTradeError: ({ reason }) => {
          setWaitingTrade(null)
          setActiveTrade(null)
          showToast(
            reason === 'busy'
              ? 'Joueur déjà en échange'
              : reason === 'not_found'
                ? 'Joueur introuvable'
                : 'Échange refusé · solde ou inventaire modifié',
          )
        },
        onPvpDamaged: (ev) => {
          setVesperHp(Math.max(0, Math.min(100, Math.round(ev.hp))))
          showVesperBanner(`Touché par ${ev.attackerNickname} (-${ev.damage} PV)`, 1400)
        },
        onPvpBlocked: ({ parried }) => {
          showVesperBanner(parried ? 'PARADE !' : 'Garde', 900)
        },
        onPvpCombo: (count) => {
          showVesperBanner(`COMBO x${count} !`, 950)
        },
        onPvpKill: (ev) => {
          const id = vesperKillSeqRef.current++
          const text = ev.eliminated
            ? `${ev.killerNickname} a ÉLIMINÉ ${ev.victimNickname} (3/3) !`
            : `${ev.killerNickname} → ${ev.victimNickname} (${ev.victimDeaths}/3)`
          setVesperKillFeed((prev) => [...prev.slice(-4), { id, text, eliminated: ev.eliminated }])
          if (ev.killerId && ev.killerId === mySessionIdRef.current) {
            setVesperKills((k) => k + 1)
          }
        },
        onPvpRespawn: (ev) => {
          setVesperHp(100)
          setVesperDeaths(ev.deaths)
          const player = playerRef.current
          if (player) {
            player.position.set(ev.x, getVesperHeight(ev.x, ev.z), ev.z)
          }
          snapRequestedRef.current = true
          triggerVesperShield()
          showVesperBanner(`Éliminé par ${ev.killerNickname} · ${3 - ev.deaths} vie(s) restante(s)`)
        },
        onPvpEliminated: (ev) => {
          setVesperBurst({ id: vesperBurstSeqRef.current++, x: ev.x, z: ev.z })
          if (ev.sessionId !== mySessionIdRef.current) {
            showVesperBanner(`${ev.nickname} a explosé en ${ev.totalBounty} DLX !`, 3200)
          }
        },
        onPvpWipe: (ev) => {
          setEconomy((prev) => {
            const next = resetAfterVesperWipe(prev, ev.newDelix)
            syncProfile(nicknameRef.current, next)
            return next
          })
          setVesperHp(100)
          setVesperDeaths(0)
          setVesperKills(0)
          setRangeWeaponSlot(1)
          setVesperGuarding(false)
          setVesperShieldActive(false)
          showToast(`3e mort ! Tout perdu · ${ev.newDelix} DLX laissés pour recommencer`)
          navigateToRef.current?.('hub')
        },
        onPvpWipeFailed: () => {
          setVesperHp(100)
          showVesperBanner('Sauvegarde Vesper impossible · aucun objet perdu', 2600)
        },
        onCoinPicked: (ev) => {
          playCoinPickup()
          showToast(`+${ev.amount} Delix ramassé`)
        },
      },
    )
    networkClientRef.current = client
    client.setAuthToken(loadStoredAuthToken())
    remotePlayersRef.current = client.remotePlayers
    const bubbleTimers = bubbleTimersRef.current

    return () => {
      client.dispose()
      networkClientRef.current = null
      bubbleTimers.forEach((timerId) => window.clearTimeout(timerId))
      bubbleTimers.clear()
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current)
      }
      if (rewardTimerRef.current !== null) {
        window.clearTimeout(rewardTimerRef.current)
      }
      if (vesperBannerTimerRef.current !== null) {
        window.clearTimeout(vesperBannerTimerRef.current)
      }
      if (vesperShieldTimerRef.current !== null) {
        window.clearTimeout(vesperShieldTimerRef.current)
      }
    }
  }, [
    handleChatHistory,
    handleChatMessage,
    showToast,
    showVesperBanner,
    syncProfile,
    triggerVesperShield,
  ])

  // Vérifie la session sauvegardée au démarrage (compte obligatoire pour entrer)
  useEffect(() => {
    const token = loadStoredAuthToken()
    if (!token) return
    let active = true
    void fetchCurrentAccount(token).then((result) => {
      if (!active) return
      if (result.ok) {
        setAccount(result.account)
        setIsAuthPersistent(result.persistent)
        setAuthToken(token)
        networkClientRef.current?.setAuthToken(token)
        if (result.account.bestScores.collecte !== undefined) saveBestTime(result.account.bestScores.collecte)
        if (result.account.bestScores.tir !== undefined) saveMg2BestScore(result.account.bestScores.tir)
        const savedName = saveNickname(result.account.nickname)
        setNickname(savedName)
        const next = economyFromAccount(result.account)
        saveEconomyState(next)
        setEconomy(next)
      } else if (result.unauthorized) {
        setAccount(null)
        setAuthToken(null)
        setIsAuthPersistent(null)
        networkClientRef.current?.setAuthToken(null)
      }
      setIsAuthChecking(false)
    })
    return () => {
      active = false
    }
  }, [])

  const handleAuthenticated = useCallback(
    (result: AuthSessionResult) => {
      setAuthToken(result.token)
      setAccount(result.account)
      setIsAuthPersistent(result.persistent)
      saveStoredAuth(result.token, result.account)
      networkClientRef.current?.setAuthToken(result.token)
      if (result.account.bestScores.collecte !== undefined) saveBestTime(result.account.bestScores.collecte)
      if (result.account.bestScores.tir !== undefined) saveMg2BestScore(result.account.bestScores.tir)
      const savedName = saveNickname(result.account.nickname)
      setNickname(savedName)
      const next = economyFromAccount(result.account)
      saveEconomyState(next)
      setEconomy(next)
      showToast(`Connecté : ${result.account.nickname}`)
    },
    [showToast],
  )

  const handleLogout = useCallback(() => {
    const previousToken = authToken
    void logoutAccount(previousToken)
    clearStoredAuth()
    setAuthToken(null)
    setAccount(null)
    setIsAuthPersistent(null)
    setIsAccountOpen(false)
    setIsBagOpen(false)
    setIsTutorialOpen(false)
    setIsLeaderboardOpen(false)
    networkClientRef.current?.setAuthToken(null)
    networkClientRef.current?.dispose()
    showToast('Déconnecté')
  }, [authToken, showToast])

  // Change de room Colyseus uniquement quand le joueur est authentifié
  const accountId = account?.id
  useEffect(() => {
    const client = networkClientRef.current
    if (!client || !accountId || !authToken) return
    client.setAuthToken(authToken)
    const player = playerRef.current
    const x = player ? player.position.x : 0
    const z = player ? player.position.z : activeScene === 'hub' ? 12.2 : -3.2
    const rotY = player ? player.rotation.y : activeScene === 'hub' ? Math.PI : 0
    void client.switchRoom(activeScene, x, z, rotY)
  }, [accountId, activeScene, authToken])

  const handleMoveSample = useCallback(
    (x: number, z: number, rotY: number, anim: AvatarAnim, seatId = '', jumpY = 0) => {
      networkClientRef.current?.sendMove(x, z, rotY, anim, seatId, jumpY)
      if (activeSceneRef.current === 'terre') {
        const nextZone: 'explore' | 'collecte' | 'tir' =
          x < -10 && z > -2 && z < 28
            ? 'collecte'
            : x > 10 && z > -2 && z < 28
              ? 'tir'
              : 'explore'
        if (nextZone !== earthZoneRef.current) {
          earthZoneRef.current = nextZone
          setEarthZone(nextZone)
        }
      } else if (earthZoneRef.current !== 'explore') {
        earthZoneRef.current = 'explore'
        setEarthZone('explore')
      }
    },
    [],
  )

  const handleStandUp = useCallback(() => {
    if (!activeSeat) return
    const player = playerRef.current
    if (player) {
      player.position.set(activeSeat.exitX, 0, activeSeat.exitZ)
      player.rotation.y = activeSeat.yaw
      networkClientRef.current?.sendMove(activeSeat.exitX, activeSeat.exitZ, activeSeat.yaw, 'idle', '')
    }
    setActiveSeat(null)
  }, [activeSeat])

  const handleSitFurniture = useCallback(
    (furnitureId: string) => {
      if (activeSceneRef.current !== 'hub') return
      const player = playerRef.current
      const px = player ? player.position.x : 0
      const pz = player ? player.position.z : 0
      const seat = findNearestAvailableSeat(px, pz, HUB_SEATS, occupiedSeatIds, 7.5, furnitureId)
      if (!seat) {
        showToast('Approche-toi du siège (ou place occupée)')
        return
      }
      setActiveSeat(seat)
      setNearbySeat(null)
      networkClientRef.current?.sendMove(seat.x, seat.z, seat.yaw, 'sit', seat.id)
    },
    [occupiedSeatIds, showToast],
  )

  const handleToggleSit = useCallback(() => {
    if (activeSeat) {
      handleStandUp()
      return
    }
    if (!nearbySeat || occupiedSeatIds.has(nearbySeat.id)) return
    setActiveSeat(nearbySeat)
    setNearbySeat(null)
    networkClientRef.current?.sendMove(
      nearbySeat.x,
      nearbySeat.z,
      nearbySeat.yaw,
      'sit',
      nearbySeat.id,
    )
  }, [activeSeat, handleStandUp, nearbySeat, occupiedSeatIds])

  const handleChangeNickname = useCallback(
    (nextNickname: string) => {
      if (networkSnapshot.status !== 'offline' && !networkSnapshot.accountSynced) {
        showToast('Attends la synchronisation du compte')
        return
      }
      const saved = saveNickname(nextNickname)
      setNickname(saved)
      syncProfile(saved, economy)
    },
    [economy, networkSnapshot.accountSynced, networkSnapshot.status, showToast, syncProfile],
  )

  const handleChangeColor = useCallback(
    (color: string) => {
      if (networkSnapshot.status !== 'offline' && !networkSnapshot.accountSynced) {
        showToast('Attends la synchronisation du compte')
        return
      }
      const saved = savePlayerColor(color)
      playerColorRef.current = saved
      setPlayerColor(saved)
      syncProfile(nicknameRef.current, economy)
    },
    [economy, networkSnapshot.accountSynced, networkSnapshot.status, showToast, syncProfile],
  )

  const handleSaveAccount = useCallback(() => {
    setSaveStatus('saving')
    if (!networkClientRef.current?.saveAccount()) {
      setSaveStatus('error')
      showToast('Connexion serveur requise pour sauvegarder le compte')
    }
  }, [showToast])

  const handleBuyItem = useCallback(
    (itemId: string) => {
      if (networkSnapshot.status !== 'offline' && !networkSnapshot.accountSynced) {
        showToast('Attends la synchronisation du compte')
        return
      }
      if (economy.ownedIds.includes(itemId)) {
        setEconomy((prev) => {
          const next = equipShopItem(prev, itemId)
          syncProfile(nickname, next)
          return next
        })
        return
      }

      if (
        networkSnapshot.status !== 'connected' ||
        !networkSnapshot.accountSynced ||
        networkSnapshot.roomName !== 'shop'
      ) {
        showToast('Attends la connexion au serveur avant d’acheter')
        return
      }

      pendingShopPurchaseRef.current = itemId
      if (networkClientRef.current?.buyShopItem(itemId)) return
      pendingShopPurchaseRef.current = null
      showToast('Achat non envoyé · vérifie la connexion à la Boutique')
    },
    [
      economy.ownedIds,
      networkSnapshot.accountSynced,
      networkSnapshot.roomName,
      networkSnapshot.status,
      nickname,
      showToast,
      syncProfile,
    ],
  )

  const handleEquipItem = useCallback(
    (itemId: string) => {
      if (networkSnapshot.status !== 'offline' && !networkSnapshot.accountSynced) {
        showToast('Attends la synchronisation du compte')
        return
      }
      setEconomy((prev) => {
        const next = equipShopItem(prev, itemId)
        syncProfile(nickname, next)
        return next
      })
    },
    [networkSnapshot.accountSynced, networkSnapshot.status, nickname, showToast, syncProfile],
  )

  const handleDropItem = useCallback((itemId: string) => {
    const player = playerRef.current
    const yaw = player ? player.rotation.y : 0
    const x = (player ? player.position.x : 0) + Math.sin(yaw) * 1.4
    const z = (player ? player.position.z : 0) + Math.cos(yaw) * 1.4
    networkClientRef.current?.dropItem(itemId, x, z)
  }, [])

  const handlePickupItem = useCallback((dropId: string) => {
    networkClientRef.current?.pickupItem(dropId)
  }, [])

  const handleRequestTrade = useCallback(
    (targetSessionId: string) => {
      if (activeTrade || waitingTrade) return
      setIsBagOpen(false)
      if (!networkClientRef.current?.requestTrade(targetSessionId)) {
        showToast('Serveur hors ligne')
      }
    },
    [activeTrade, showToast, waitingTrade],
  )

  const handleRecordScore = useCallback(
    (game: GameId, value: number) => {
      setLocalLeaderboards((prev) => recordLocalScore(prev, game, nickname, value))
      networkClientRef.current?.submitScore(game, value, nickname)
    },
    [nickname],
  )

  const navigateTo = useCallback((scene: SceneId) => {
    if (isTransitioningRef.current) return
    const fromScene = activeSceneRef.current
    isTransitioningRef.current = true
    cooldownUntilRef.current = performance.now() + TELEPORT_COOLDOWN_MS
    playPortal()
    setIsFading(true)

    transitionTimerRef.current = window.setTimeout(() => {
      const arrival = getArrivalSpawn(fromScene, scene)
      const player = playerRef.current
      if (player) {
        player.position.set(arrival.pos[0], arrival.pos[1], arrival.pos[2])
        player.rotation.y = arrival.yaw
      }
      cameraYawRef.current = arrival.yaw
      snapRequestedRef.current = true
      cooldownUntilRef.current = performance.now() + TELEPORT_COOLDOWN_MS

      earthZoneRef.current = 'explore'
      setEarthZone('explore')
      if (scene === 'collecte' || scene === 'terre') {
        setMinigame1StartSignal(0)
        setMinigame1Hud(createInitialHudState())
      }
      if (scene === 'tir' || scene === 'terre') {
        setMinigame2StartSignal(0)
        setMinigame2Hud(createInitialMg2HudState())
      }
      if (scene === 'shop') {
        setShopSelectedId(null)
        setShopHoveredId(null)
        setShopNearbyId(null)
      }
      if (scene === 'vesper') {
        const weaponId = economy.equipped.weaponId
        setRangeWeaponSlot(
          weaponId === 'weapon_tactical_pistol'
            ? 1
            : weaponId === 'weapon_precision_crossbow'
              ? 2
              : weaponId === 'weapon_combat_knife'
                ? 3
                : 1,
        )
        setVesperHp(100)
        setVesperDeaths(0)
        setVesperKills(0)
        setVesperKillFeed([])
        triggerVesperShield()
        showVesperBanner('Bouclier 3 s actif · 3 morts = perte totale', 2600)
      } else {
        setVesperGuarding(false)
        setVesperShieldActive(false)
        setVesperBanner(null)
      }

      setActiveSeat(null)
      setNearbySeat(null)
      setActiveScene(scene)
      setIsFading(false)
      isTransitioningRef.current = false
      transitionTimerRef.current = null
    }, FADE_HALF_DURATION_MS)
  }, [economy.equipped.weaponId, showVesperBanner, triggerVesperShield])

  useEffect(() => {
    navigateToRef.current = navigateTo
  }, [navigateTo])

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      setSfxMuted(next)
      return next
    })
  }, [])

  const handleSendChatMessage = useCallback((text: string): boolean => {
    return networkClientRef.current?.sendChatMessage(text) ?? false
  }, [])

  const handleTriggerEmote = useCallback((emote: EmoteId) => {
    setEmoteTrigger((prev) => ({ id: (prev?.id ?? 0) + 1, emote }))
  }, [])

  const handleStartMiniGame1 = useCallback(() => {
    setMinigame1StartSignal((n) => n + 1)
  }, [])

  const handleStartMiniGame2 = useCallback(() => {
    setMinigame2StartSignal((n) => n + 1)
  }, [])

  const fireVesperFeedback = useCallback(
    (
      toX: number,
      toY: number,
      toZ: number,
      weapon: typeof slot1Weapon | null,
      attackType: 'light' | 'heavy',
    ): boolean => {
      const now = performance.now()
      const baseCooldown = weapon?.fireCooldownMs ?? 420
      const cooldownMs = Math.max(
        120,
        Math.round(baseCooldown * (attackType === 'heavy' ? 1.8 : 1)),
      )
      if (now - vesperLastFireRef.current < cooldownMs) return false
      vesperLastFireRef.current = now

      const player = playerRef.current
      const fromX = player ? player.position.x : 0
      const fromY = (player ? player.position.y : 0) + 1.32
      const fromZ = player ? player.position.z : 0

      if (!weapon) {
        playPunchSwing(attackType === 'heavy')
      } else if (weapon.kind === 'knife') {
        playKnifeSlash()
      } else if (weapon.kind === 'crossbow') {
        playCrossbowShot(weapon.id === 'weapon_precision_crossbow')
      } else {
        playPistolShot(weapon.id === 'weapon_tactical_pistol')
      }

      setShotRecoilTrigger((n) => n + 1)
      if (weapon && weapon.kind !== 'knife') {
        setVesperTracer({
          id: vesperTracerSeqRef.current++,
          fromX,
          fromY,
          fromZ,
          toX,
          toY,
          toZ,
          color: weapon.tracerColor,
        })
      }
      return true
    },
    [],
  )

  const resolveVesperAttack = useCallback(
    (attackType: 'light' | 'heavy') => {
      if (attackType === 'heavy' && (rangeWeaponSlot === 1 || rangeWeaponSlot === 2)) {
        return { weaponId: 'fists', weapon: null }
      }
      if (rangeWeaponSlot === 4) return { weaponId: 'fists', weapon: null }
      if (rangeWeaponSlot === 3) {
        const ownsCombatKnife = economy.ownedIds.includes('weapon_combat_knife')
        return {
          weaponId: ownsCombatKnife ? 'weapon_combat_knife' : 'knife_standard',
          weapon: slot3Weapon,
        }
      }
      if (rangeWeaponSlot === 1) {
        return economy.ownedIds.includes('weapon_tactical_pistol')
          ? { weaponId: 'weapon_tactical_pistol', weapon: slot1Weapon }
          : { weaponId: 'pistol_standard', weapon: slot1Weapon }
      }
      if (rangeWeaponSlot === 2 && economy.ownedIds.includes('weapon_precision_crossbow')) {
        return { weaponId: 'weapon_precision_crossbow', weapon: slot2Weapon }
      }
      return null
    },
    [economy.ownedIds, rangeWeaponSlot, slot1Weapon, slot2Weapon, slot3Weapon],
  )

  const getVesperAttackRange = useCallback(
    (attackType: 'light' | 'heavy') => {
      const attack = resolveVesperAttack(attackType)
      return attack?.weapon?.pvpRange ?? (attack?.weaponId === 'fists' ? 2.7 : 0)
    },
    [resolveVesperAttack],
  )

  const handleVesperFireTarget = useCallback(
    (
      targetSessionId: string,
      tx: number,
      ty: number,
      tz: number,
      aimYaw: number,
      attackType: 'light' | 'heavy',
    ) => {
      if (activeSceneRef.current !== 'vesper') return
      const target = remotePlayersRef.current.get(targetSessionId)
      const attack = resolveVesperAttack(attackType)
      if (!target || !target.alive || !attack) {
        if (!attack) showToast('Arme verrouillée : achète-la dans la boutique')
        return
      }
      if (!fireVesperFeedback(tx, ty, tz, attack.weapon, attackType)) return
      networkClientRef.current?.sendPvpAttack(
        targetSessionId,
        attack.weaponId,
        attackType,
        aimYaw,
      )
    },
    [fireVesperFeedback, resolveVesperAttack, showToast],
  )

  const handleVesperFireMiss = useCallback(
    (tx: number, ty: number, tz: number, attackType: 'light' | 'heavy') => {
      if (activeSceneRef.current !== 'vesper') return
      const attack = resolveVesperAttack(attackType)
      if (!attack) {
        showToast('Arme verrouillée : achète-la dans la boutique')
        return
      }
      fireVesperFeedback(tx, ty, tz, attack.weapon, attackType)
    },
    [fireVesperFeedback, resolveVesperAttack, showToast],
  )

  const handleVesperPlayerClick = useCallback(() => {
    vesperLightFireRef.current?.()
  }, [])

  const handleVesperGuard = useCallback((guarding: boolean) => {
    setVesperGuarding(guarding)
    networkClientRef.current?.setPvpGuard(guarding, cameraYawRef.current)
  }, [])

  const handleVesperDodge = useCallback(() => {
    setVesperDodgeTrigger((trigger) => trigger + 1)
    networkClientRef.current?.sendPvpDodge()
  }, [])

  const handleSelectVesperSlot = useCallback(
    (slot: 1 | 2 | 3 | 4) => {
      if (slot === 2 && !economy.ownedIds.includes('weapon_precision_crossbow')) {
        showToast('Arbalète verrouillée · à acheter dans la boutique')
        return
      }
      setRangeWeaponSlot(slot)
      const weaponId =
        slot === 1 && economy.ownedIds.includes('weapon_tactical_pistol')
          ? 'weapon_tactical_pistol'
          : slot === 2
            ? 'weapon_precision_crossbow'
            : slot === 3 && economy.ownedIds.includes('weapon_combat_knife')
              ? 'weapon_combat_knife'
              : ''
      if (!weaponId || economy.equipped.weaponId === weaponId) return
      setEconomy((prev) => {
        const next = { ...prev, equipped: { ...prev.equipped, weaponId } }
        saveEconomyState(next)
        syncProfile(nicknameRef.current, next)
        return next
      })
    },
    [economy.equipped.weaponId, economy.ownedIds, showToast, syncProfile],
  )

  const handleVesperPickupCoin = useCallback((coinId: string) => {
    networkClientRef.current?.pickupCoin(coinId)
  }, [])

  const tradeBlocking = activeTrade !== null
  const modalsOpen =
    isTutorialOpen ||
    isLeaderboardOpen ||
    isBagOpen ||
    isAccountOpen ||
    isGraphicsSettingsOpen ||
    tradeBlocking
  const shortcutsDisabled = modalsOpen || isChatFocused
  const localChatBubble = networkSnapshot.sessionId
    ? (activeBubbles[networkSnapshot.sessionId] ?? null)
    : null

  // Raccourcis E (s'asseoir / se lever), Échap / Espace (se lever) dans le Salon du Hub
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (activeSceneRef.current !== 'hub' || shortcutsDisabled) return
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }
      const key = event.key.toLowerCase()
      if (key === 'e') {
        event.preventDefault()
        handleToggleSit()
      } else if ((event.key === 'Escape' || event.key === ' ') && activeSeat) {
        event.preventDefault()
        handleStandUp()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeSeat, handleStandUp, handleToggleSit, shortcutsDisabled])

  // Priorité fiche Boutique : survol souris > article sélectionné (clic) > article à proximité
  const inspectedShopItemId = shopHoveredId ?? shopSelectedId ?? shopNearbyId

  const isAuthenticated = account !== null && authToken !== null

  if (!isAuthenticated) {
    return (
      <div className="mama-game" style={{ width: '100vw', height: '100vh', position: 'fixed', inset: 0, background: '#0b0e14' }}>
        <AuthModal
          isOpen
          required
          isChecking={isAuthChecking}
          account={null}
          isPersistent={isAuthPersistent}
          defaultNickname={nickname}
          currentAvatarId={activeAvatarId}
          onClose={() => undefined}
          onAuthenticated={handleAuthenticated}
          onLogout={handleLogout}
        />
      </div>
    )
  }

  return (
    <div className="mama-game" style={{ width: '100vw', height: '100vh', position: 'fixed', inset: 0 }}>
      <HUD
        joystickRef={joystickRef}
        isTutorialOpen={isTutorialOpen}
        isLeaderboardOpen={isLeaderboardOpen}
        isBagOpen={isBagOpen}
        isAccountOpen={isAccountOpen}
        isGraphicsSettingsOpen={isGraphicsSettingsOpen}
        graphicsQuality={graphicsQuality}
        accountEmail={account?.email ?? null}
        delixBalance={economy.delix}
        leaderboards={mergedLeaderboards}
        isMuted={isMuted}
        sprintToggled={sprintToggled}
        movementPosture={movementPosture}
        disableEmoteShortcuts={shortcutsDisabled || isShootingActive}
        nickname={nickname}
        connectionStatus={networkSnapshot.status}
        playerCount={networkSnapshot.playerCount}
        isVesperActive={isVesperActive}
        onChangeNickname={handleChangeNickname}
        onTriggerEmote={handleTriggerEmote}
        onToggleSprint={() => setSprintToggled((prev) => !prev)}
        onMovementPostureChange={setMovementPosture}
        onJump={() => setJumpTrigger((current) => current + 1)}
        onToggleMute={handleToggleMute}
        onToggleTutorial={setIsTutorialOpen}
        onToggleLeaderboard={setIsLeaderboardOpen}
        onToggleBag={setIsBagOpen}
        onToggleAccount={setIsAccountOpen}
        onToggleGraphicsSettings={setIsGraphicsSettingsOpen}
        onGraphicsQualityChange={handleGraphicsQualityChange}
        onEnterVR={() => void store.enterVR()}
      />

      <AuthModal
        isOpen={isAccountOpen}
        account={account}
        isPersistent={isAuthPersistent}
        defaultNickname={nickname}
        currentAvatarId={activeAvatarId}
        onClose={() => setIsAccountOpen(false)}
        onAuthenticated={handleAuthenticated}
        onLogout={handleLogout}
      />

      <InventoryBag
        isOpen={isBagOpen}
        playerColor={playerColor}
        onColorChange={handleChangeColor}
        economy={economy}
        connectionStatus={networkSnapshot.status}
        accountSynced={networkSnapshot.accountSynced}
        isPersistent={isAuthPersistent}
        saveStatus={saveStatus}
        nearbyPlayers={networkSnapshot.roster}
        onClose={() => setIsBagOpen(false)}
        onSave={handleSaveAccount}
        onEquip={handleEquipItem}
        onDrop={handleDropItem}
        onRequestTrade={handleRequestTrade}
      />

      <TradeModal
        economy={economy}
        incomingInvite={incomingTradeInvite}
        waitingTrade={waitingTrade}
        activeTrade={activeTrade}
        onAcceptInvite={(tradeId) => networkClientRef.current?.acceptTrade(tradeId)}
        onDeclineInvite={(tradeId) => networkClientRef.current?.declineTrade(tradeId)}
        onUpdateOffer={(tradeId, items, delix) =>
          networkClientRef.current?.updateTradeOffer(tradeId, items, delix)
        }
        onConfirm={(tradeId) => networkClientRef.current?.confirmTrade(tradeId)}
        onCancel={(tradeId) => networkClientRef.current?.cancelTrade(tradeId)}
      />

      {rewardToast && (
        <div
          role="status"
          style={{
            position: 'absolute',
            top: 96,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '7px 16px',
            borderRadius: '999px',
            background: 'rgba(11, 14, 20, 0.88)',
            border: '1px solid rgba(251, 191, 36, 0.85)',
            color: '#fbbf24',
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            fontWeight: 700,
            pointerEvents: 'none',
            zIndex: 25,
          }}
        >
          {rewardToast}
        </div>
      )}

      <ChatPanel
        messages={chatMessages}
        connectionStatus={networkSnapshot.status}
        disableHotkey={modalsOpen}
        onSendMessage={handleSendChatMessage}
        onFocusChange={setIsChatFocused}
      />

      {activeScene === 'hub' && !modalsOpen && (activeSeat || nearbySeat) && (
        <button
          type="button"
          onClick={handleToggleSit}
          style={{
            position: 'absolute',
            bottom: 78,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 16px',
            borderRadius: '999px',
            border: `1px solid ${activeSeat ? 'rgba(251, 191, 36, 0.8)' : 'rgba(0, 240, 255, 0.75)'}`,
            background: 'rgba(11, 14, 20, 0.82)',
            color: activeSeat ? '#fbbf24' : '#e0f2fe',
            fontFamily: 'system-ui, sans-serif',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            zIndex: 15,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span
            style={{
              padding: '1px 6px',
              borderRadius: '4px',
              background: activeSeat ? 'rgba(251, 191, 36, 0.2)' : 'rgba(0, 240, 255, 0.2)',
              fontSize: '11px',
            }}
          >
            E
          </span>
          {activeSeat ? 'Se lever' : `S'asseoir · ${nearbySeat?.label ?? 'Siège'}`}
        </button>
      )}

      {(activeScene === 'collecte' || (activeScene === 'terre' && earthZone === 'collecte')) && (
        <MiniGame1HUD
          hud={minigame1Hud}
          disableShortcuts={shortcutsDisabled}
          onStart={handleStartMiniGame1}
        />
      )}

      {isRangeShootingActive && (
        <MiniGame2HUD
          hud={minigame2Hud}
          disableShortcuts={shortcutsDisabled}
          activeSlot={rangeWeaponSlot === 2 ? 2 : 1}
          slot1Weapon={slot1Weapon}
          slot2Weapon={slot2Weapon}
          onSelectSlot={(slot) => setRangeWeaponSlot(slot)}
          onStart={handleStartMiniGame2}
        />
      )}

      {isVesperActive && (
        <VesperHUD
          hp={vesperHp}
          deaths={vesperDeaths}
          kills={vesperKills}
          shieldActive={vesperShieldActive}
          activeSlot={rangeWeaponSlot}
          slot1Weapon={slot1Weapon}
          slot2Weapon={slot2Weapon}
          slot3Weapon={slot3Weapon}
          ownedWeaponIds={economy.ownedIds}
          killFeed={vesperKillFeed}
          banner={vesperBanner}
          isGuarding={vesperGuarding}
          disableShortcuts={shortcutsDisabled}
          touchControls={touchDevice}
          onSelectSlot={handleSelectVesperSlot}
          onLockedWeapon={() => showToast('Arme verrouillée · à acheter dans la boutique')}
          onFire={() => vesperLightFireRef.current?.()}
          onHeavyAttack={() => vesperHeavyFireRef.current?.()}
          onGuardChange={handleVesperGuard}
          onDodge={handleVesperDodge}
        />
      )}

      {activeScene === 'shop' && (
        <ShopHUD
          economy={economy}
          isConnectedToShop={
            networkSnapshot.status === 'connected' &&
            networkSnapshot.accountSynced &&
            networkSnapshot.roomName === 'shop'
          }
          inspectedItemId={inspectedShopItemId}
          isPinned={shopSelectedId !== null && shopHoveredId === null}
          onBuy={handleBuyItem}
          onEquip={handleEquipItem}
          onCloseCard={() => setShopSelectedId(null)}
        />
      )}

      {/* Fondu CSS très léger (180 ms max) aux couleurs du fond pour masquer le swap de scène */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: '#0b0e14',
          opacity: isFading ? 1 : 0,
          transition: `opacity ${FADE_HALF_DURATION_MS}ms ease-in-out`,
          pointerEvents: 'none',
          zIndex: 20,
        }}
      />

      <Canvas
        dpr={
          graphicsQuality === 'high'
            ? [1, 2]
            : touchDevice
              ? [1, 1.25]
              : [1, 1.5]
        }
        camera={{ position: [0, 2.8, 17.7], fov: 60 }}
        gl={{
          toneMapping: ACESFilmicToneMapping,
          antialias: !touchDevice,
        }}
        shadows={graphicsQuality === 'high'}
        style={{ touchAction: 'none' }}
      >
        <XR store={store}>
          {graphicsQuality === 'high' && (
            <Suspense fallback={null}>
              <GraphicsQualityEffects
                quality={graphicsQuality}
                sceneRevision={`${activeScene}:${networkSnapshot.playerCount}:${networkSnapshot.droppedItems.length}`}
              />
            </Suspense>
          )}
          <Lighting
            quality={graphicsQuality}
            sceneRevision={`${activeScene}:${networkSnapshot.playerCount}:${networkSnapshot.droppedItems.length}`}
          />
          <HubEnvironment
            quality={graphicsQuality}
            activeScene={activeScene}
            fogNear={
              activeScene === 'vesper'
                ? 55
                : activePlanet
                  ? (activePlanet.id === 'terre' ? 48 : 40)
                  : 12
            }
            fogFar={
              activeScene === 'vesper'
                ? 185
                : activePlanet
                  ? (activePlanet.id === 'terre' ? 165 : 145)
                  : 46
            }
          />

          {activeScene === 'vesper' && (
            <VesperWarzone
              playerRef={playerRef}
              remotePlayersRef={remotePlayersRef}
              cooldownUntilRef={cooldownUntilRef}
              droppedCoins={networkSnapshot.droppedCoins}
              tracerEvent={vesperTracer}
              burstEvent={vesperBurst}
              lightFireRef={vesperLightFireRef}
              heavyFireRef={vesperHeavyFireRef}
              lightRange={getVesperAttackRange('light')}
              heavyRange={getVesperAttackRange('heavy')}
              onPickupCoin={handleVesperPickupCoin}
              onFireTarget={handleVesperFireTarget}
              onFireMiss={handleVesperFireMiss}
              onExit={() => navigateTo('hub')}
            />
          )}

          {activePlanet && activePlanet.id !== 'vesper' && (
            <PlanetRegion
              key={activePlanet.id}
              planet={activePlanet}
              playerRef={playerRef}
              cooldownUntilRef={cooldownUntilRef}
              collecteStartSignal={minigame1StartSignal}
              tirStartSignal={minigame2StartSignal}
              activeWeapon={activeRangeWeapon ?? slot1Weapon}
              onFireShot={() => setShotRecoilTrigger((n) => n + 1)}
              onCollecteHudUpdate={setMinigame1Hud}
              onTirHudUpdate={setMinigame2Hud}
              onFinishCollecte={(runTime) => handleRecordScore('collecte', runTime)}
              onFinishTir={(score) => handleRecordScore('tir', score)}
              onDelixReward={handleAwardDelix}
              onExit={() => navigateTo('hub')}
            />
          )}
          {activeScene === 'collecte' && (
            <MiniGame1
              playerRef={playerRef}
              cooldownUntilRef={cooldownUntilRef}
              startSignal={minigame1StartSignal}
              onHudUpdate={setMinigame1Hud}
              onFinishRun={(runTime) => handleRecordScore('collecte', runTime)}
              onRoundReward={handleAwardDelix}
              onExit={() => navigateTo('hub')}
            />
          )}

          {activeScene === 'tir' && (
            <MiniGame2
              playerRef={playerRef}
              cooldownUntilRef={cooldownUntilRef}
              startSignal={minigame2StartSignal}
              activeWeapon={activeRangeWeapon ?? slot1Weapon}
              onFireShot={() => setShotRecoilTrigger((n) => n + 1)}
              onHudUpdate={setMinigame2Hud}
              onFinishRun={(score) => handleRecordScore('tir', score)}
              onRoundReward={handleAwardDelix}
              onExit={() => navigateTo('hub')}
            />
          )}

          {activeScene === 'shop' && (
            <ShopRoom
              playerRef={playerRef}
              cooldownUntilRef={cooldownUntilRef}
              economy={economy}
              selectedItemId={shopSelectedId}
              hoveredItemId={shopHoveredId}
              onSelectItem={setShopSelectedId}
              onHoverItem={setShopHoveredId}
              onProximityItem={setShopNearbyId}
              onExit={() => navigateTo('hub')}
            />
          )}

          {activeScene === 'hub' && (
            <>
              <HubScene
                connectionStatus={networkSnapshot.status}
                playerCount={networkSnapshot.playerCount}
                onSitFurniture={handleSitFurniture}
              />
              {PLANETS.map((planet) => (
                <Portal
                  key={planet.id}
                  position={planet.gate}
                  label={planet.name}
                  subtitle={planet.region}
                  color={planet.color}
                  destination={planet.id}
                  targetRef={playerRef}
                  cooldownUntilRef={cooldownUntilRef}
                  onEnter={() => navigateTo(planet.id)}
                />
              ))}
              <Portal
                position={HUB_PORTAL_SHOP_POS}
                label="Boutique"
                destination="shop"
                color="#fbbf24"
                targetRef={playerRef}
                cooldownUntilRef={cooldownUntilRef}
                onEnter={() => navigateTo('shop')}
              />
              <LeaderboardBoard position={HUB_LEADERBOARD_POS} leaderboards={mergedLeaderboards} />
            </>
          )}

          <DroppedItems
            items={networkSnapshot.droppedItems}
            playerRef={playerRef}
            localSessionId={networkSnapshot.sessionId}
            onPickup={handlePickupItem}
          />

          <RemotePlayers
            remotePlayersRef={remotePlayersRef}
            roster={networkSnapshot.roster}
            chatBubbles={activeBubbles}
            getGroundY={isVesperActive ? getVesperHeight : undefined}
            showCombatHud={isVesperActive}
            onPlayerClick={isVesperActive ? handleVesperPlayerClick : undefined}
          />

          <AvatarController
            playerRef={playerRef}
            joystickRef={joystickRef}
            cameraYawRef={cameraYawRef}
            isRunningRef={isRunningRef}
            sprintToggled={sprintToggled}
            movementPosture={movementPosture}
            onMovementPostureChange={setMovementPosture}
            jumpTrigger={jumpTrigger}
            dodgeTrigger={vesperDodgeTrigger}
            isChatFocused={shortcutsDisabled}
            chatBubble={localChatBubble}
            emoteTrigger={emoteTrigger}
            avatarId={activeAvatarId}
            outfitId={economy.equipped.outfitId}
            weaponId={economy.equipped.weaponId}
            accessoryId={economy.equipped.accessoryId}
            activeRangeWeaponId={activeRangeWeapon?.id ?? null}
            recoilTrigger={shotRecoilTrigger}
            color={playerColor}
            getGroundY={isVesperActive ? getVesperHeight : undefined}
            roomBounds={
              activeScene === 'vesper'
                ? VESPER_BOUNDS
                : activePlanet
                ? (activePlanet.id === 'terre' ? EARTH_BOUNDS : ALIEN_BOUNDS)
                : activeScene === 'hub'
                ? HUB_ROOM_BOUNDS
                : activeScene === 'collecte'
                  ? COLLECTE_ROOM_BOUNDS
                  : activeScene === 'tir'
                    ? TIR_ROOM_BOUNDS
                    : activeScene === 'shop'
                      ? SHOP_ROOM_BOUNDS
                      : undefined
            }
            colliders={
              activeScene === 'vesper'
                ? VESPER_COLLIDERS
                : activePlanet
                ? activePlanet.id === 'terre' ? EARTH_COLLIDERS : ALIEN_COLLIDERS
                : activeScene === 'hub'
                ? HUB_COLLIDERS
                : activeScene === 'collecte'
                  ? COLLECTE_COLLIDERS
                  : activeScene === 'tir'
                    ? TIR_COLLIDERS
                    : activeScene === 'shop'
                      ? SHOP_COLLIDERS
                      : undefined
            }
            seats={activeScene === 'hub' ? HUB_SEATS : undefined}
            occupiedSeatIds={activeScene === 'hub' ? occupiedSeatIds : undefined}
            activeSeat={activeScene === 'hub' ? activeSeat : null}
            onRequestStand={handleStandUp}
            onNearbySeatChange={setNearbySeat}
            onMoveSample={handleMoveSample}
          />
          <CameraRig
            targetRef={playerRef}
            cameraYawRef={cameraYawRef}
            snapRequestedRef={snapRequestedRef}
            isRunningRef={isRunningRef}
            getGroundY={isVesperActive ? getVesperHeight : undefined}
            roomBounds={
              activeScene === 'vesper'
                ? VESPER_CAMERA_BOUNDS
                : activePlanet
                ? (activePlanet.id === 'terre' ? EARTH_CAMERA_BOUNDS : ALIEN_CAMERA_BOUNDS)
                : activeScene === 'hub'
                ? HUB_CAMERA_BOUNDS
                : activeScene === 'collecte'
                  ? COLLECTE_CAMERA_BOUNDS
                  : activeScene === 'tir'
                    ? TIR_CAMERA_BOUNDS
                    : activeScene === 'shop'
                      ? SHOP_CAMERA_BOUNDS
                      : undefined
            }
            mode="tps"
          />
        </XR>
      </Canvas>
    </div>
  )
}
