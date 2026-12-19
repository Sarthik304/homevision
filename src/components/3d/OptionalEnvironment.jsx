import { Suspense } from 'react'
import { Environment } from '@react-three/drei'
import QuietBoundary from './QuietBoundary'

// The soft reflected lighting is a file downloaded from a public host. It used to hold up the whole 3D
// view: if the download was slow or blocked (a work network, no signal) the scene stayed blank. Now the
// house appears straight away with its ordinary lights, and this joins in when — and if — the file arrives.
export default function OptionalEnvironment(props) {
  return (
    <QuietBoundary>
      <Suspense fallback={null}>
        <Environment {...props} />
      </Suspense>
    </QuietBoundary>
  )
}
