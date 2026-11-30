const env = import.meta.env as Record<string, string | undefined>

function defaultUri() {
    if (typeof window === 'undefined') return 'ws://localhost:3000'
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    return `${proto}://${window.location.hostname || 'localhost'}:3000`
}

/** SpacetimeDB host + database. CI sets these to Maincloud for the live site. */
export const STDB_URI = env.VITE_STDB_URI || defaultUri()
export const STDB_MODULE = env.VITE_STDB_MODULE || 'ascii-tiles'
export const TOKEN_KEY = `ascii-tiles:token:${STDB_URI}:${STDB_MODULE}`

/** Base tile size in CSS pixels at zoom 1 (the original map's tile size). */
export const TILE_SIZE = 20
/** Sweep cooldown (the server's is 220ms). */
export const ACTION_REPEAT_MS = 240

export const IS_TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)
