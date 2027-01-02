import {
  ProceduralAvatar,
  type AnimState,
  type AvatarAnim,
  type EmoteId,
  type ProceduralAvatarProps,
} from './ProceduralAvatar'
import { SelfAvatarGLB } from './SelfAvatarGLB'

export type { AnimState, AvatarAnim, EmoteId }
export type AvatarModelProps = ProceduralAvatarProps

// Point d'entrée unique : /models/mama_self.glb uniquement pour mama_self, sinon 100 % procédural PBR
export function AvatarModel(props: AvatarModelProps) {
  if (props.avatarId === 'mama_self') {
    return (
      <SelfAvatarGLB
        anim={props.anim}
        color={props.color}
        outfitId={props.outfitId}
        weaponId={props.weaponId}
        accessoryId={props.accessoryId}
        activeRangeWeaponId={props.activeRangeWeaponId}
        recoilTrigger={props.recoilTrigger}
        scale={props.scale}
      />
    )
  }
  return <ProceduralAvatar {...props} />
}
