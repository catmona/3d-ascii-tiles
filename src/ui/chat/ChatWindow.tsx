import { useEffect, useState } from 'react'
import ChatInput from './ChatInput'
import ChatPanel from './ChatPanel'
import { server } from '../../net/Server'
import { game } from '../../core/Game'
import { useSignal } from '../useSignal'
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
    '/roll [sides] · /who',
]

export default function ChatWindow() {
    const [newMessage, setNewMessage] = useState('')
    const messages = useSignal(server.messages)
    const players = useSignal(server.players)
    const open = useSignal(game.chatOpen)
    const [local, setLocal] = useState<PrettyMessage[]>([])
    const [unread, setUnread] = useState(0)

    useEffect(() => {
        if (open) setUnread(0)
    }, [open])
    useEffect(() => {
        if (!open) setUnread((n) => n + 1)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages.length])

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
