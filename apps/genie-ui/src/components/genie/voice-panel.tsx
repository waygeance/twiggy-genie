import { useEffect, useRef, useState } from 'react'
import { Room, RoomEvent, Track, type TranscriptionSegment, type Participant } from 'livekit-client'
import { Loader2, Mic, MicOff, PhoneOff, Radio } from 'lucide-react'
import { toast } from 'sonner'
import { perceptron } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type Line = { id: string; who: 'you' | 'genie'; text: string; final: boolean }

/** Voice mode: joins a LiveKit room where the Genie voice worker (Sarvam STT/TTS) answers. */
export function VoicePanel({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<'connecting' | 'live' | 'error'>('connecting')
  const [muted, setMuted] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [lines, setLines] = useState<Line[]>([])
  const roomRef = useRef<Room | null>(null)
  const audioRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const room = new Room({ adaptiveStream: true, dynacast: true })
    roomRef.current = room
    let cancelled = false
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) audioRef.current?.appendChild(track.attach())
    })
    room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()))
    room.on(RoomEvent.ActiveSpeakersChanged, (sp: Participant[]) => setSpeaking(sp.some((p) => p.identity !== room.localParticipant.identity)))
    room.on(RoomEvent.TranscriptionReceived, (segs: TranscriptionSegment[], p?: Participant) => {
      const who = p?.identity === room.localParticipant.identity ? 'you' : 'genie'
      setLines((prev) => {
        const next = [...prev]
        for (const s of segs) {
          const i = next.findIndex((l) => l.id === s.id)
          const line = { id: s.id, who, text: s.text, final: s.final } as Line
          if (i >= 0) next[i] = line; else next.push(line)
        }
        return next
      })
    })
    room.on(RoomEvent.Disconnected, () => !cancelled && onClose())
    ;(async () => {
      try {
        const { url, token } = await perceptron<{ url: string; token: string }>('/api/voice/token', { method: 'POST', body: '{}' })
        await room.connect(url, token)
        await room.localParticipant.setMicrophoneEnabled(true)
        if (!cancelled) setState('live')
      } catch (e) {
        if (!cancelled) { setState('error'); toast.error(`Voice unavailable: ${(e as Error).message}`) }
      }
    })()
    return () => { cancelled = true; void room.disconnect() }
  }, [onClose])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [lines])

  async function toggleMic() {
    const room = roomRef.current; if (!room) return
    await room.localParticipant.setMicrophoneEnabled(muted)
    setMuted(!muted)
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-app-surface/95 backdrop-blur">
      <div ref={audioRef} className="hidden" />
      <div className="flex items-center justify-between border-b border-app-border px-6 py-3">
        <div className="flex items-center gap-2 font-semibold"><Radio className="size-4 text-app-primary" />Voice mode
          <span className="rounded-full bg-app-primary-muted px-2 py-0.5 text-[11px] font-medium text-app-primary">Hinglish · en-IN / hi-IN</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>Back to chat</Button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
        <div className="relative flex size-40 items-center justify-center">
          <span className={cn('absolute inset-0 rounded-full bg-app-primary/15', state === 'live' && (speaking ? 'animate-ping' : 'animate-pulse'))} />
          <span className="absolute inset-6 rounded-full bg-app-primary/25" />
          <span className="relative flex size-20 items-center justify-center rounded-full bg-app-primary text-app-primary-foreground shadow-lg">
            {state === 'connecting' ? <Loader2 className="size-8 animate-spin" /> : muted ? <MicOff className="size-8" /> : <Mic className="size-8" />}
          </span>
        </div>
        <div className="text-sm text-app-muted">
          {state === 'connecting' ? 'Connecting to Genie…' : state === 'error' ? 'Could not connect. Check the voice worker.' : speaking ? 'Genie is speaking…' : muted ? 'Mic muted' : 'Listening. Try “Ek paneer biryani mangwa do, 400 ke andar.”'}
        </div>
        <div className="w-full max-w-xl flex-1 space-y-2 overflow-y-auto rounded-xl border border-app-border p-4 text-sm">
          {lines.length === 0 && <div className="text-center text-app-muted">Live transcript appears here.</div>}
          {lines.map((l) => (
            <div key={l.id} className={cn('flex', l.who === 'you' ? 'justify-end' : 'justify-start')}>
              <span className={cn('max-w-[80%] rounded-2xl px-3 py-1.5', l.who === 'you' ? 'bg-app-primary text-app-primary-foreground' : 'bg-app-surface-muted', !l.final && 'opacity-70')}>{l.text}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="flex gap-3">
          <Button variant="outline" size="lg" onClick={toggleMic} disabled={state !== 'live'}>{muted ? <Mic /> : <MicOff />}{muted ? 'Unmute' : 'Mute'}</Button>
          <Button variant="destructive" size="lg" onClick={onClose}><PhoneOff />End</Button>
        </div>
      </div>
    </div>
  )
}
