/** Floating-text styling for `fx` rows. Index = `FxKind` in server/Tables.cs. */
export interface FxStyle {
    color: string
    scale: number
    life: number
    /** Only shown to the player who caused it (loot/xp spam stays private). */
    personal?: boolean
}

export const FX_STYLES: FxStyle[] = [
    { color: '#ffffff', scale: 0.8, life: 900 }, // HitMonster
    { color: '#ff5a5a', scale: 0.8, life: 900 }, // HitPlayer
    { color: '#6dff8a', scale: 0.8, life: 1100 }, // Heal
    { color: '#b9a7ff', scale: 0.6, life: 1100, personal: true }, // Xp
    { color: '#ffd43b', scale: 1.0, life: 2200 }, // LevelUp
    { color: '#ff9a9a', scale: 0.6, life: 1200 }, // Death
    { color: '#e0c090', scale: 0.6, life: 900 }, // Harvest
    { color: '#9fd3ff', scale: 0.6, life: 900 }, // Build
    { color: '#9a9a9a', scale: 0.6, life: 800 }, // Miss
    { color: '#ffe27a', scale: 0.6, life: 1100, personal: true }, // Loot
]
