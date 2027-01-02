export type PlanetId = 'terre' | 'vesper' | 'nacre'

export interface PlanetDefinition {
  id: PlanetId
  name: string
  region: string
  color: string
  gate: [number, number, number]
}

// Les portes donnent accès aux planètes. Les vrais défis sont hébergés sur Terre à l'air libre.
export const PLANETS: readonly PlanetDefinition[] = [
  {
    id: 'terre',
    name: 'Terre',
    region: 'Vallée ouverte',
    color: '#82e6a0',
    gate: [0, 0, -9],
  },
  {
    id: 'vesper',
    name: 'Vesper',
    region: 'Désert de verre',
    color: '#c084fc',
    gate: [6.6, 0, -9],
  },
  {
    id: 'nacre',
    name: 'Nacre',
    region: 'Archipel azur',
    color: '#67e8f9',
    gate: [-6.6, 0, -9],
  },
]

export function getPlanet(id: string): PlanetDefinition | undefined {
  return PLANETS.find((planet) => planet.id === id)
}
