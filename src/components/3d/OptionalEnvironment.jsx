import { Suspense } from 'react'
import { Environment } from '@react-three/drei'
import QuietBoundary from './QuietBoundary'

// The soft reflected lighting is a (fairly large) picture file, kept with the app in /env. It used to hold up the
// whole 3D view while it downloaded, so the scene stayed blank on a slow connection. Now the house appears
// straight away with its ordinary lights, and this joins in when — and if — the file arrives.
export default function OptionalEnvironment(props) {
  return (
    <QuietBoundary>
      <Suspense fallback={null}>
        <Environment {...props} />
      </Suspense>
    </QuietBoundary>
  )
}
