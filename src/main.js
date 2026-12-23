import { createContext } from './engine/context.js'
import { createPlatform } from './core/platform.js'

const context = createContext(document.querySelector('#stage'))
const host = createPlatform(context)
export const api = host.api
window.pagani = api
