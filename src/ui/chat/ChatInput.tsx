import { useEffect, useRef } from 'react'

export default function ChatInput({
    onMessageSubmit,
    newMessage,
    setNewMessage,
}: {
    onMessageSubmit: (e: React.FormEvent<HTMLFormElement>) => void
    newMessage: string
    setNewMessage: (message: string) => void
}) {
    const inputRef = useRef<HTMLInputElement>(null)

    // Enter / "/" in the game focuses the chat.
    useEffect(() => {
        const focus = (e: Event) => {
            const prefix = (e as CustomEvent<string>).detail
            if (prefix && !newMessage) setNewMessage(prefix)
            requestAnimationFrame(() => inputRef.current?.focus())
        }
        window.addEventListener('focus-chat', focus)
        return () => window.removeEventListener('focus-chat', focus)
    }, [newMessage, setNewMessage])

    return (
        <div className="h-9 w-full border-t border-lime-400/20 px-2">
            <form
                onSubmit={(e) => {
                    onMessageSubmit(e)
                    inputRef.current?.blur()
                }}
                className="flex size-full items-center gap-1"
            >
                <span className="text-lime-300">&gt;</span>
                <input
                    ref={inputRef}
                    type="text"
                    maxLength={280}
                    enterKeyHint="send"
                    placeholder="say something · /help"
                    className="size-full bg-transparent text-[16px] text-white outline-none placeholder:text-white/30 sm:text-[13px]"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') inputRef.current?.blur()
                        e.stopPropagation()
                    }}
                ></input>
                <button type="submit" className="px-1 text-lime-300" aria-label="Send">
                    ↵
                </button>
            </form>
        </div>
    )
}
