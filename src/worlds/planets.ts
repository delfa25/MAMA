export type PlanetId = 'terre' | 'vesper' | 'nacre'

export interface PlanetDefinition {
  id: PlanetId
  name: string
  region: string
  color: string
  trailName: string
  surveyName: string
  holdSeconds: number
  gate: [number, number, number]
  trail: ReadonlyArray<readonly [number, number]>
  surveys: ReadonlyArray<readonly [number, number]>
}

// Les portes donnent accès à des mondes. Les activités sont définies dans leurs régions.
export const PLANETS: readonly PlanetDefinition[] = [
  {
    id: 'terre', name: 'Terre', region: 'Vallée forestière', color: '#82e6a0',
    trailName: 'Sentier nature', surveyName: 'Balises forestières', holdSeconds: 0,
    gate: [0, 0, -9],
    trail: [[-6, -3], [-9, 7], [-1, 15], [7, 4]],
    surveys: [[-11, -8], [11, -5], [4, 17]],
  },
  {
    id: 'vesper', name: 'Vesper', region: 'Désert de verre', color: '#c084fc',
    trailName: 'Résonance cristalline', surveyName: 'Fragments minéraux', holdSeconds: 1.5,
    gate: [6.6, 0, -9],
    trail: [[-5, -3], [-9, 8], [0, 15], [8, 4]],
    surveys: [[-12, -8], [12, -6], [5, 17]],
  },
  {
    id: 'nacre', name: 'Nacre', region: 'Archipel azur', color: '#67e8f9',
    trailName: 'Marées anciennes', surveyName: 'Perles de repérage', holdSeconds: 2,
    gate: [-6.6, 0, -9],
    trail: [[-6, -2], [-9, 8], [-1, 15], [7, 4]],
    surveys: [[-12, -8], [12, -6], [5, 17]],
  },
]

export function getPlanet(id: string): PlanetDefinition | undefined {
  return PLANETS.find((planet) => planet.id === id)
}
