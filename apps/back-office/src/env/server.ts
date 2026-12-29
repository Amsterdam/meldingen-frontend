import { validateServerEnv } from './validate'

// Accommodates tests env stubbing
export const getServerEnv = () => validateServerEnv()

export const serverEnv = getServerEnv()
