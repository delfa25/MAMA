import { Suspense } from 'react'
import { Environment } from '@react-three/drei'

// Éclairage PBR léger pour T440s / Mobile : 1 ambiance, 1 rebond ciel/sol, 1 clé directionnelle + HDRI léger
export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <hemisphereLight args={['#cfe8ff', '#2a241f', 0.48]} />
      <directionalLight position={[6, 12, 6]} intensity={1.15} color="#f8fafc" />
      <Suspense fallback={null}>
        <Environment preset="city" />
      </Suspense>
    </>
  )
}
