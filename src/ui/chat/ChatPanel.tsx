import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import ChatMessage from './ChatMessage'
import { PrettyMessage } from './ChatWindow'
import { ComponentType } from 'react'
import { FixedSizeList as _FixedSizeList, FixedSizeListProps } from 'react-window'

const FixedSizeList = _FixedSizeList as unknown as ComponentType<FixedSizeListProps>
const ROW = 20

export default function ChatPanel({ messages }: { messages: PrettyMessage[] }) {
    const scrollRef = useRef<HTMLDivElement>(null)
    const boxRef = useRef<HTMLDivElement>(null)
    const [size, setSize] = useState({ width: 300, height: 160 })
    const [hasScrolledUp, setHasScrolledUp] = useState(false)
    const [oldNumMessages, setOldNumMessages] = useState(0)

    // Size the virtual list to its container (the panel is responsive).
    useLayoutEffect(() => {
        const box = boxRef.current
        if (!box) return
        const ro = new ResizeObserver(() => setSize({ width: box.clientWidth, height: box.clientHeight }))
        ro.observe(box)
        return () => ro.disconnect()
    }, [])

    useEffect(() => {
        const currentRef = scrollRef.current
        const handleScroll = () => {
            if (!currentRef) return
            const { scrollTop, scrollHeight, clientHeight } = currentRef
            // If the user has scrolled up more than 20px from the bottom, consider it as "scrolled up"
            setHasScrolledUp(scrollHeight - scrollTop - clientHeight > 20)
        }
        currentRef?.addEventListener('scroll', handleScroll)
        return () => currentRef?.removeEventListener('scroll', handleScroll)
    }, [])

    useEffect(() => {
        if (scrollRef.current && !hasScrolledUp) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight
            setOldNumMessages(messages.length)
        }
    }, [messages.length, hasScrolledUp, size.height])

    const Row = ({ index, style }: { index: number; style: React.CSSProperties }) => (
        <div style={style}>
            <ChatMessage message={messages[index]} />
        </div>
    )

    return (
        <div ref={boxRef} className="relative min-h-0 flex-1 px-2">
            {messages.length < 1 && <p className="pt-1 text-white/40">No messages yet — say hi!</p>}
            <FixedSizeList outerRef={scrollRef} className="chat-scroll" itemCount={messages.length} itemSize={ROW} height={size.height} width={size.width - 16}>
                {Row}
            </FixedSizeList>
            {hasScrolledUp && messages.length > oldNumMessages && (
                <button
                    className="absolute bottom-1 right-3 bg-black/80 px-2 text-xs text-lime-300 ring-1 ring-lime-400/50"
                    onClick={() => {
                        const el = scrollRef.current
                        if (el) el.scrollTop = el.scrollHeight
                        setHasScrolledUp(false)
                    }}
                >
                    new ↓
                </button>
            )}
        </div>
    )
}
