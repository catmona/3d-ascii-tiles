import { useEffect, useState } from 'react'
import ChatInput from './ChatInput'
import ChatPanel from './ChatPanel'
import { server } from '../../net/Server'
import { game } from '../../core/Game'
import { useSignal } from '../useSignal'
import { PRESSURE_MAX, REGION_NAMES, STAGE_NAMES, regionAt } from '../../data/regions'
import type { MsgChannel } from '../../module_bindings'

export type PrettyMessage = {
    key: string
    senderName: string
    senderColor: string
    text: string
    channel: MsgChannel['tag'] | 'Local'
}

const HELP = [
    '/nick <name> · /color #rrggbb · /me <action>',
    '/roll [sides] · /who · /region',
]

export default function ChatWindow() {
    const [newMessage, setNewMessage] = useState('')
    const messages = useSignal(server.messages)
    const players = useSignal(server.players)
    const open = useSignal(game.chatOpen)
    const [local, setLocal] = useState<PrettyMessage[]>([])
    // Unread = messages newer than the last one seen with the chat open (history on join doesn't count).
    // Counted by id, not list length: the list is capped at 300, so its length stops changing.
    const lastId = messages.length ? messages[messages.length - 1].id : 0n
    const [seenId, setSeenId] = useState(0n)
    useEffect(() => {
        if (open) setSeenId(lastId)
    }, [open, lastId])
    const since = seenId > server.historyMessageId ? seenId : server.historyMessageId
    const unread = open ? 0 : messages.filter((m) => m.id > since && m.sender.toHexString() !== server.myHex).length

    const say = (text: string) => setLocal((l) => [...l.slice(-20), { key: `l${Date.now()}${Math.random()}`, senderName: '', senderColor: '', text, channel: 'Local' }])

    const onMessageSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const text = newMessage.trim()
        setNewMessage('')
        if (!text) return
        const cmd = text.split(/\s+/)[0].toLowerCase()
        if (cmd === '/help') HELP.forEach(say)
        else if (cmd === '/who') {
            const online = [...players.values()].filter((p) => p.online)
            say(`${online.length} online: ${online.map((p) => p.name).join(', ')}`)
        } else if (cmd === '/region') {
            const me = server.me.data
            if (!me) return
            const id = regionAt(me.x, me.y)
            const r = server.regions.data.get(id)
            say(r ? `${REGION_NAMES[id]}: ${STAGE_NAMES[r.stage]}, pressure ${r.pressure}/${PRESSURE_MAX}. ${r.cause || 'Nothing has changed here yet.'}` : `${REGION_NAMES[id]}: the director hasn't looked here yet.`)
        } else server.conn?.reducers.sendMessage(text)
    }

    const pretty: PrettyMessage[] = [
        ...messages.map((m) => {
            const p = players.get(m.sender.toHexString())
            return {
                key: `m${m.id}`,
                senderName: p?.name ?? m.sender.toHexString().substring(0, 8),
                senderColor: p?.color ?? '#ffffff',
                text: m.text,
                channel: m.channel.tag,
            } as PrettyMessage
        }),
        ...local,
    ]

    if (!open) {
        return (
            <button className="panel pointer-events-auto px-3 py-2 text-sm" onClick={() => (game.chatOpen.data = true)} aria-label="Open chat">
                <span className="text-lime-300">&gt;</span> chat{unread > 0 && <span className="ml-1 text-amber-300">({unread})</span>}
            </button>
        )
    }

    return (
        <div className="panel pointer-events-auto flex h-52 w-[min(26rem,calc(100vw-1rem))] flex-col sm:h-60">
            <div className="panel-title flex justify-between">
                <span>┤ chat ├</span>
                <button className="px-1 text-white/50 hover:text-white" onClick={() => (game.chatOpen.data = false)} aria-label="Close chat">
                    ×
                </button>
            </div>
            <ChatPanel messages={pretty} />
            <ChatInput onMessageSubmit={onMessageSubmit} newMessage={newMessage} setNewMessage={setNewMessage} />
        </div>
    )
}
