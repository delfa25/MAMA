import { Matrix4, Quaternion, Vector3 } from 'three'

export const AVATAR_HAND_ANCHOR_QUATERNION = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(0, 1, 0)),
)
