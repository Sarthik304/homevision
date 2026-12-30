import { useShallow } from 'zustand/react/shallow'

// A selector for a store hook that gathers these fields into one object, so a component re-renders only when one of them changes:
// const { user, signIn } = useAuthStore(usePicked('user', 'signIn'))
export const usePicked = (...keys) => useShallow((state) => Object.fromEntries(keys.map((key) => [key, state[key]])))
