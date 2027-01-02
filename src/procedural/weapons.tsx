import { useMemo } from 'react'
import { DoubleSide } from 'three'
import { getProceduralTextureSet } from './textures'

// Couteau tactique de survie 100 % procédural (arme de base Vesper / corps à corps)
export function ProceduralKnifeMesh({
  accentColor = '#f97316',
  scale = 1,
}: {
  accentColor?: string
  scale?: number
}) {
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])
  return (
    <group name="weapon-knife-standard" position={[0, 0.04 * scale, 0.02 * scale]} scale={scale}>
      {/* Manche */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.02]}>
        <cylinderGeometry args={[0.022, 0.025, 0.16, 8]} />
        <meshStandardMaterial color="#1f2937" roughness={0.82} metalness={0.18} />
      </mesh>
      {/* Garde */}
      <mesh position={[0, 0, 0.068]}>
        <boxGeometry args={[0.095, 0.026, 0.022]} />
        <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Lame acier brossé */}
      <mesh position={[0, 0.004, 0.21]}>
        <boxGeometry args={[0.014, 0.042, 0.26]} />
        <meshStandardMaterial
          color="#cbd5e1"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.92}
        />
      </mesh>
      {/* Pointe biseautée */}
      <mesh position={[0, 0.004, 0.365]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.021, 0.075, 4]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.6} metalness={0.88} roughness={0.22} />
      </mesh>
    </group>
  )
}

// Pistolet 100 % procédural (crosse, pontet, culasse, canon, mire, rail tactique optionnel)
export function ProceduralPistolMesh({
  isTactical = false,
  accentColor = '#00f0ff',
  scale = 1,
}: {
  isTactical?: boolean
  accentColor?: string
  scale?: number
}) {
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  return (
    <group
      name={isTactical ? 'weapon-tactical-pistol' : 'weapon-pistol-standard'}
      position={[0, 0.04 * scale, 0.02 * scale]}
      scale={scale}
    >
      {/* Crosse ergonomique */}
      <mesh position={[0, -0.065, -0.02]} rotation={[0.24, 0, 0]}>
        <boxGeometry args={[0.042, 0.145, 0.062]} />
        <meshStandardMaterial color={isTactical ? '#0f172a' : '#27272a'} roughness={0.78} metalness={0.18} />
      </mesh>
      {/* Pontet */}
      <mesh position={[0, -0.028, 0.055]}>
        <boxGeometry args={[0.022, 0.012, 0.065]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Détente */}
      <mesh position={[0, -0.008, 0.048]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.012, 0.036, 0.014]} />
        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Carcasse inférieure */}
      <mesh position={[0, 0.018, 0.075]}>
        <boxGeometry args={[0.046, 0.042, 0.22]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.34} />
      </mesh>
      {/* Culasse supérieure */}
      <mesh position={[0, 0.056, 0.088]}>
        <boxGeometry args={[0.05, 0.046, isTactical ? 0.29 : 0.24]} />
        <meshStandardMaterial
          color={isTactical ? '#334155' : '#475569'}
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.86}
        />
      </mesh>
      {/* Canon */}
      <mesh position={[0, 0.054, isTactical ? 0.27 : 0.23]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.018, isTactical ? 0.14 : 0.08, 10]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Mire arrière & guidon */}
      <mesh position={[0, 0.088, -0.008]}>
        <boxGeometry args={[0.042, 0.018, 0.018]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.088, isTactical ? 0.215 : 0.185]}>
        <boxGeometry args={[0.012, 0.02, 0.016]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={isTactical ? 1.8 : 0.9}
        />
      </mesh>

      {/* Variante tactique / impulsion : rail énergie, silencieux compensé et viseur point rouge */}
      {isTactical && (
        <>
          <mesh position={[0, 0.056, 0.165]}>
            <boxGeometry args={[0.054, 0.012, 0.16]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={1.65}
            />
          </mesh>
          <mesh position={[0, 0.012, 0.205]}>
            <boxGeometry args={[0.036, 0.028, 0.11]} />
            <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.005, 0.262]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.012, 8]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={2.0}
            />
          </mesh>
          {/* Micro-optique */}
          <mesh position={[0, 0.102, 0.05]}>
            <boxGeometry args={[0.038, 0.032, 0.052]} />
            <meshStandardMaterial color="#0f172a" metalness={0.82} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.102, 0.052]}>
            <planeGeometry args={[0.026, 0.02]} />
            <meshBasicMaterial color={accentColor} transparent opacity={0.45} side={DoubleSide} />
          </mesh>
        </>
      )}
    </group>
  )
}

// Arbalète 100 % procédurale (crosse, rail, branches courbées, corde, carreau, lunette cryo optionnelle)
export function ProceduralCrossbowMesh({
  isPrecision = false,
  accentColor = '#fbbf24',
  scale = 1,
}: {
  isPrecision?: boolean
  accentColor?: string
  scale?: number
}) {
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  return (
    <group
      name={isPrecision ? 'weapon-precision-crossbow' : 'weapon-crossbow-standard'}
      position={[0, 0.045 * scale, 0.04 * scale]}
      scale={scale}
    >
      {/* Poignée */}
      <mesh position={[0, -0.075, -0.02]} rotation={[0.22, 0, 0]}>
        <boxGeometry args={[0.044, 0.145, 0.06]} />
        <meshStandardMaterial color={isPrecision ? '#0f172a' : '#4a3222'} roughness={0.76} />
      </mesh>
      {/* Crosse arrière */}
      <mesh position={[0, 0.0, -0.15]}>
        <boxGeometry args={[0.044, 0.068, 0.24]} />
        <meshStandardMaterial color={isPrecision ? '#1e293b' : '#5c3c27'} roughness={0.72} />
      </mesh>
      {/* Rail central */}
      <mesh position={[0, 0.036, 0.16]}>
        <boxGeometry args={[0.052, 0.042, 0.46]} />
        <meshStandardMaterial
          color={isPrecision ? '#334155' : '#475569'}
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.84}
        />
      </mesh>
      {/* Branches de l'arc (légèrement reculées en V) */}
      <mesh position={[-0.19, 0.038, 0.34]} rotation={[0, 0.34, 0]}>
        <boxGeometry args={[0.38, 0.03, 0.034]} />
        <meshStandardMaterial
          color={isPrecision ? '#164e63' : '#78350f'}
          metalness={isPrecision ? 0.72 : 0.25}
          roughness={isPrecision ? 0.28 : 0.62}
        />
      </mesh>
      <mesh position={[0.19, 0.038, 0.34]} rotation={[0, -0.34, 0]}>
        <boxGeometry args={[0.38, 0.03, 0.034]} />
        <meshStandardMaterial
          color={isPrecision ? '#164e63' : '#78350f'}
          metalness={isPrecision ? 0.72 : 0.25}
          roughness={isPrecision ? 0.28 : 0.62}
        />
      </mesh>
      {/* Corde tendue */}
      <mesh position={[-0.175, 0.038, 0.17]} rotation={[0, -0.62, 0]}>
        <boxGeometry args={[0.38, 0.008, 0.008]} />
        <meshStandardMaterial
          color={isPrecision ? accentColor : '#cbd5e1'}
          emissive={isPrecision ? accentColor : '#000000'}
          emissiveIntensity={isPrecision ? 1.3 : 0}
        />
      </mesh>
      <mesh position={[0.175, 0.038, 0.17]} rotation={[0, 0.62, 0]}>
        <boxGeometry args={[0.38, 0.008, 0.008]} />
        <meshStandardMaterial
          color={isPrecision ? accentColor : '#cbd5e1'}
          emissive={isPrecision ? accentColor : '#000000'}
          emissiveIntensity={isPrecision ? 1.3 : 0}
        />
      </mesh>
      {/* Carreau posé sur le rail */}
      <mesh position={[0, 0.068, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.009, 0.009, 0.42, 6]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.068, 0.43]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.02, 0.07, 4]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={isPrecision ? 1.9 : 1.0}
        />
      </mesh>

      {/* Variante précision / cryo : lunette + bobines lumineuses sur les extrémités d'arc */}
      {isPrecision && (
        <>
          <mesh position={[0, 0.105, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.028, 0.2, 10]} />
            <meshStandardMaterial color="#0f172a" metalness={0.86} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.105, 0.184]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.01, 10]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={2.0}
            />
          </mesh>
          <mesh position={[-0.36, 0.038, 0.28]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={1.8}
            />
          </mesh>
          <mesh position={[0.36, 0.038, 0.28]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={1.8}
            />
          </mesh>
        </>
      )}
    </group>
  )
}
