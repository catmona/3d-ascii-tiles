import { PrettyMessage } from './ChatWindow'

export default function ChatMessage({ message }: { message: PrettyMessage }) {
    return (
        <div className="truncate text-[13px] leading-5 text-white" title={message.text}>
            {message.channel === 'System' && <span className="text-amber-300/90">» {message.text}</span>}
            {message.channel === 'Local' && <span className="text-sky-300/80">{message.text}</span>}
            {message.channel === 'Emote' && (
                <span className="italic" style={{ color: message.senderColor }}>
                    * {message.senderName} {message.text}
                </span>
            )}
            {message.channel === 'Global' && (
                <>
                    <b style={{ color: message.senderColor }}>{message.senderName}</b>
                    <span className="text-white/40">: </span>
                    {message.text}
                </>
            )}
        </div>
    )
}
