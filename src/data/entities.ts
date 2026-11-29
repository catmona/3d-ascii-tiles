/** Display data for monster kinds. Order MUST match `MonsterKind` in server/Monsters.cs. */
export interface EnemyDef {
    name: string
    char: string
    color: string
    scale: number
}

export const ENEMIES: EnemyDef[] = [
    { name: 'Rat', char: 'r', color: '#b08060', scale: 0.85 },
    { name: 'Slime', char: 's', color: '#9be564', scale: 0.9 },
    { name: 'Bat', char: 'b', color: '#b59ae0', scale: 0.85 },
    { name: 'Goblin', char: 'g', color: '#a6d64a', scale: 1 },
    { name: 'Wolf', char: 'w', color: '#c4c4cc', scale: 1 },
    { name: 'Skeleton', char: 'S', color: '#f0ece0', scale: 1.05 },
    { name: 'Troll', char: 'T', color: '#7fbf7f', scale: 1.5 },
]

export function enemyDef(kind: number): EnemyDef {
    return ENEMIES[kind] ?? ENEMIES[0]
}

export const PLAYER_CHAR = '@'

export const PLAYER_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#a9e34b', '#7CFC00', '#38d9a9', '#3bc9db', '#4dabf7', '#748ffc', '#9775fa', '#da77f2', '#f783ac', '#ffffff']
