import { useEffect, useState } from 'react'
import type { Signal } from '../utils/Signal'

/** Subscribe a component to a Signal (re-renders when its data is replaced). */
export function useSignal<T>(signal: Signal<T>): T {
    const [value, setValue] = useState(signal.data)
    useEffect(() => {
        const listener = (v: T) => setValue(() => v)
        signal.addListener(listener)
        setValue(() => signal.data)
        return () => signal.removeListener(listener)
    }, [signal])
    return value
}
