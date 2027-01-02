import { createPortal } from '@react-three/fiber'
import { DoubleSide, type Object3D } from 'three'
import type { AccessoryShape, WeaponShape } from '../../data/shopCatalog'
import {
  ProceduralCrossbowMesh,
  ProceduralKnifeMesh,
  ProceduralPistolMesh,
} from '../../procedural/weapons'
import type { RangedWeaponId } from '../../procedural/weaponStats'

// Armes low-poly procédurales (réutilisées sur l'avatar et les présentoirs de la Boutique)
export function WeaponMesh({
  shape,
  color,
  emissive,
  emissiveIntensity,
  scale,
}: {
  shape: WeaponShape
  color: string
  emissive: string
  emissiveIntensity: number
  scale: number
}) {
  if (shape === 'tactical_pistol') {
    return <ProceduralPistolMesh isTactical accentColor={emissive || color} scale={scale} />
  }

  if (shape === 'precision_crossbow') {
    return <ProceduralCrossbowMesh isPrecision accentColor={emissive || color} scale={scale} />
  }

  if (shape === 'combat_knife') {
    return <ProceduralKnifeMesh accentColor={emissive || color} scale={scale} />
  }

  if (shape === 'neon_sword') {
    return (
      <group name="weapon-neon-sword" position={[0, 0.09 * scale, 0.02 * scale]} scale={scale}>
        {/* Poignée */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.026, 0.22, 8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Garde */}
        <mesh position={[0, 0, 0.12]}>
          <boxGeometry args={[0.18, 0.04, 0.035]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.25} />
        </mesh>
        {/* Lame énergétique */}
        <mesh position={[0, 0, 0.56]}>
          <boxGeometry args={[0.048, 0.02, 0.86]} />
          <meshStandardMaterial
            color={color}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.2}
          />
        </mesh>
      </group>
    )
  }

  if (shape === 'energy_staff') {
    return (
      <group name="weapon-energy-staff" position={[0, 0.09 * scale, 0.05 * scale]} scale={scale}>
        {/* Hampe */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.22]}>
          <cylinderGeometry args={[0.022, 0.026, 1.15, 8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* Orbe lumineux */}
        <mesh position={[0, 0, 0.86]}>
          <octahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial
            color={color}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.15}
          />
        </mesh>
        {/* Anneau orbital */}
        <mesh position={[0, 0, 0.86]}>
          <torusGeometry args={[0.16, 0.015, 6, 18]} />
          <meshStandardMaterial
            color="#e9d5ff"
            emissive={emissive}
            emissiveIntensity={emissiveIntensity * 0.85}
          />
        </mesh>
      </group>
    )
  }

  // cyber_katana
  return (
    <group name="weapon-cyber-katana" position={[0, 0.09 * scale, 0.02 * scale]} scale={scale}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.022, 0.26, 8]} />
        <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.065, 0.065, 0.02, 10]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.68]}>
        <boxGeometry args={[0.03, 0.014, 1.06]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          roughness={0.15}
        />
      </mesh>
    </group>
  )
}

// Accessoires low-poly procéduraux (réutilisés sur l'avatar et les présentoirs de la Boutique)
export function AccessoryMesh({
  shape,
  color,
  emissive,
  emissiveIntensity,
  scale,
}: {
  shape: AccessoryShape
  color: string
  emissive: string
  emissiveIntensity: number
  scale: number
}) {
  if (shape === 'cyber_visor') {
    return (
      <group name="acc-cyber-visor" position={[0, 0.14 * scale, 0.13 * scale]} scale={scale}>
        <mesh>
          <boxGeometry args={[0.2, 0.055, 0.05]} />
          <meshStandardMaterial
            color={color}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent
            opacity={0.88}
            roughness={0.15}
          />
        </mesh>
        <mesh position={[-0.1, 0, -0.06]}>
          <boxGeometry args={[0.018, 0.02, 0.12]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0.1, 0, -0.06]}>
          <boxGeometry args={[0.018, 0.02, 0.12]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
    )
  }

  if (shape === 'golden_crown') {
    return (
      <group name="acc-golden-crown" position={[0, 0.27 * scale, 0]} scale={scale}>
        <mesh>
          <cylinderGeometry args={[0.115, 0.1, 0.07, 8, 1, true]} />
          <meshStandardMaterial
            color={color}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            metalness={0.85}
            roughness={0.2}
            side={DoubleSide}
          />
        </mesh>
        {[0, 1, 2, 3, 4].map((idx) => {
          const angle = (idx / 5) * Math.PI * 2
          return (
            <mesh
              key={idx}
              position={[Math.sin(angle) * 0.105, 0.065, Math.cos(angle) * 0.105]}
            >
              <coneGeometry args={[0.028, 0.075, 4]} />
              <meshStandardMaterial
                color={color}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
                metalness={0.85}
                roughness={0.2}
              />
            </mesh>
          )
        })}
      </group>
    )
  }

  // holo_wings (attaché à spine_03, orienté dans le dos)
  return (
    <group name="acc-holo-wings" position={[0, 0.12 * scale, -0.15 * scale]} scale={scale}>
      <mesh position={[-0.36, 0.16, -0.08]} rotation={[0.12, 0.35, 0.32]}>
        <boxGeometry args={[0.62, 0.24, 0.02]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent
          opacity={0.55}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[-0.28, -0.02, -0.06]} rotation={[0.1, 0.35, 0.05]}>
        <boxGeometry args={[0.42, 0.14, 0.02]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity * 0.85}
          transparent
          opacity={0.48}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0.36, 0.16, -0.08]} rotation={[0.12, -0.35, -0.32]}>
        <boxGeometry args={[0.62, 0.24, 0.02]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent
          opacity={0.55}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0.28, -0.02, -0.06]} rotation={[0.1, -0.35, -0.05]}>
        <boxGeometry args={[0.42, 0.14, 0.02]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity * 0.85}
          transparent
          opacity={0.48}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

export interface AvatarAttachmentsProps {
  handBone: Object3D | null
  headBone: Object3D | null
  backBone: Object3D | null
  legScale: number
  rangeWeaponId?: RangedWeaponId | null
  weaponShape?: WeaponShape
  weaponColor?: string
  weaponEmissive?: string
  weaponEmissiveIntensity?: number
  accessoryShape?: AccessoryShape
  accessoryColor?: string
  accessoryEmissive?: string
  accessoryEmissiveIntensity?: number
}

// Monte armes & accessoires directement dans les os réels du squelette via createPortal R3F
export function AvatarAttachments({
  handBone,
  headBone,
  backBone,
  legScale,
  rangeWeaponId = null,
  weaponShape,
  weaponColor = '#00f0ff',
  weaponEmissive = '#00f0ff',
  weaponEmissiveIntensity = 1.5,
  accessoryShape,
  accessoryColor = '#fbbf24',
  accessoryEmissive = '#f59e0b',
  accessoryEmissiveIntensity = 0.8,
}: AvatarAttachmentsProps) {
  const attachScale = Math.max(0.55, Math.min(1.15, legScale))

  const accBone = accessoryShape === 'holo_wings' ? backBone : headBone

  const renderRangeWeapon = (id: RangedWeaponId) => {
    if (id === 'knife_standard') {
      return <ProceduralKnifeMesh accentColor="#f97316" scale={attachScale * 1.1} />
    }
    if (id === 'weapon_combat_knife') {
      return <ProceduralKnifeMesh accentColor="#fb923c" scale={attachScale * 1.22} />
    }
    if (id === 'pistol_standard') {
      return <ProceduralPistolMesh isTactical={false} accentColor="#38bdf8" scale={attachScale * 1.08} />
    }
    if (id === 'weapon_tactical_pistol') {
      return <ProceduralPistolMesh isTactical accentColor="#00f0ff" scale={attachScale * 1.08} />
    }
    if (id === 'crossbow_standard') {
      return <ProceduralCrossbowMesh isPrecision={false} accentColor="#fbbf24" scale={attachScale * 1.05} />
    }
    return <ProceduralCrossbowMesh isPrecision accentColor="#67e8f9" scale={attachScale * 1.05} />
  }

  return (
    <>
      {handBone &&
        rangeWeaponId &&
        createPortal(renderRangeWeapon(rangeWeaponId), handBone)}

      {!rangeWeaponId &&
        weaponShape &&
        handBone &&
        createPortal(
          <WeaponMesh
            shape={weaponShape}
            color={weaponColor}
            emissive={weaponEmissive}
            emissiveIntensity={weaponEmissiveIntensity}
            scale={attachScale}
          />,
          handBone,
        )}

      {accessoryShape &&
        accBone &&
        createPortal(
          <AccessoryMesh
            shape={accessoryShape}
            color={accessoryColor}
            emissive={accessoryEmissive}
            emissiveIntensity={accessoryEmissiveIntensity}
            scale={attachScale}
          />,
          accBone,
        )}
    </>
  )
}
