// Polls the local SpacetimeDB until it answers (used by `bun run dev-all`).
const url = process.env.STDB_HTTP ?? 'http://127.0.0.1:3000/v1/ping'
const deadline = Date.now() + 60_000
for (;;) {
    try {
        if ((await fetch(url)).ok) break
    } catch {
        /* not up yet */
    }
    if (Date.now() > deadline) {
        console.error(`SpacetimeDB did not come up at ${url}`)
        process.exit(1)
    }
    await new Promise((r) => setTimeout(r, 300))
}
console.log('SpacetimeDB is up')
