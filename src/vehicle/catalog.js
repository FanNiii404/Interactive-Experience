import {createVehicleRegistry} from './registry.js'

// Build-time catalogue. Extra registrations are local to the current module
// instance (including dev-only test entries); no storage or network discovery.
export const catalog=createVehicleRegistry()
export const registerVehicle=input=>catalog.register(input)
