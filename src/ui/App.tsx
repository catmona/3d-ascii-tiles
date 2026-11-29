import HUD, { Hotbar, InspectCard, Toasts, Vignette } from './HUD'
import ChatWindow from './chat/ChatWindow'
import Minimap from './Minimap'
import TouchControls from './TouchControls'
import { Help, PlayersPanel, StatusScreen, Welcome } from './Menu'
import { IS_TOUCH } from '../data/constants'
import { game } from '../core/Game'
import { useSignal } from './useSignal'

function App() {
    const chatOpen = useSignal(game.chatOpen)
    return (
        <div className="pointer-events-none fixed inset-0 text-white">
            <div className="absolute left-[max(0.5rem,env(safe-area-inset-left))] top-[max(0.5rem,env(safe-area-inset-top))]">
                <HUD />
            </div>
            <div className="absolute right-[max(0.5rem,env(safe-area-inset-right))] top-[max(0.5rem,env(safe-area-inset-top))] flex flex-col items-end gap-1">
                <Minimap />
                <div className="flex gap-1">
                    <button className="panel pointer-events-auto px-2 py-1 text-xs" onClick={() => (game.players.data = !game.players.data)} aria-label="Players">
                        ☺
                    </button>
                    <button className="panel pointer-events-auto px-2 py-1 text-xs" onClick={() => (game.help.data = true)} aria-label="Help">
                        ?
                    </button>
                </div>
                {!IS_TOUCH && <InspectCard />}
            </div>

            {IS_TOUCH ? (
                <>
                    {/* On phones chat sits up top so the keyboard doesn't cover it. */}
                    <div className={`absolute left-1/2 -translate-x-1/2 ${chatOpen ? 'top-[max(0.5rem,env(safe-area-inset-top))] z-30' : 'bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+11rem)]'}`}>
                        <ChatWindow />
                    </div>
                    <div className="absolute left-1/2 top-[7.5rem] -translate-x-1/2">
                        <InspectCard />
                    </div>
                    <TouchControls />
                </>
            ) : (
                <>
                    <div className="absolute bottom-2 left-2">
                        <ChatWindow />
                    </div>
                    <div className="absolute bottom-2 left-1/2 hidden -translate-x-1/2 md:block">
                        <Hotbar />
                    </div>
                    <div className="absolute bottom-2 right-2 hidden text-right text-[10px] leading-4 text-white/35 lg:block">
                        <div>F1 help · Tab players · M map</div>
                        <div>Q/E rotate · wheel zoom · click to walk</div>
                    </div>
                </>
            )}

            <Vignette />
            <PlayersPanel />
            <Help />
            <Welcome />
            <StatusScreen />
            <Toasts />
        </div>
    )
}

export default App
