import { useSyncExternalStore } from 'react'

export type GraphicsQuality = 'low' | 'high'

const STORAGE_KEY = 'mama_graphics_quality'

let activeQuality: GraphicsQuality = 'low'
const subscribers = new Set<() => void>()

function subscribeToQualityChange(subscriber: () => void): () => void {
  subscribers.add(subscriber)
  return () => subscribers.delete(subscriber)
}

function getActiveQuality(): GraphicsQuality {
  return activeQuality
}

export function updateActiveGraphicsQuality(quality: GraphicsQuality): void {
  if (activeQuality === quality) return
  activeQuality = quality
  subscribers.forEach((subscriber) => subscriber())
}

export function useGraphicsQuality(): GraphicsQuality {
  return useSyncExternalStore(subscribeToQualityChange, getActiveQuality, getActiveQuality)
}

export function loadGraphicsQuality(isTouchDevice: boolean): GraphicsQuality {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'low' || stored === 'high') return stored
  } catch {
    // Stockage indisponible
  }

  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return isTouchDevice || navigator.hardwareConcurrency <= 4 || (memory !== undefined && memory <= 4)
    ? 'low'
    : 'high'
}

export function saveGraphicsQuality(quality: GraphicsQuality): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, quality)
  } catch {
    // Stockage indisponible
  }
}
