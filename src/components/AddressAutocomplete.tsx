import { useEffect, useRef, useState } from 'react'
import { ExternalLink, LocateFixed, MapPin } from 'lucide-react'
import { Button, Field, Input } from './ui'
import { fetchAddressSuggestions, type AddressSuggestion } from '../lib/locations'
import { mapsPinFromCoords, safeHttpUrl } from '../lib/trust'

interface AddressAutocompleteProps {
  address: string
  country: string
  mapsUrl: string
  label?: string
  hint?: string
  placeholder?: string
  error?: string
  onChangeAddress: (val: string) => void
  onPickSuggestion: (s: AddressSuggestion) => void
  onChangeMapsUrl: (val: string) => void
  onPinCoords: (lat: number, lng: number, mapsUrl: string) => void
}

export function AddressAutocomplete({
  address,
  country,
  mapsUrl,
  label = 'Address',
  hint = 'Start typing your street, mosque name, or area and pick a suggestion — or just type naturally.',
  placeholder = 'e.g. 12 Crescent Way, Wuse II',
  error,
  onChangeAddress,
  onPickSuggestion,
  onChangeMapsUrl,
  onPinCoords,
}: AddressAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [pinning, setPinning] = useState(false)
  const [pinMsg, setPinMsg] = useState('')
  const [showManualLink, setShowManualLink] = useState(Boolean(mapsUrl))
  const skipNextFetchRef = useRef(true)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false
      return
    }
    const q = address.trim()
    if (q.length < 3) {
      setSuggestions([])
      setOpen(false)
      return
    }
    let active = true
    const t = window.setTimeout(async () => {
      setSearching(true)
      const list = await fetchAddressSuggestions(q, country)
      if (!active) return
      setSearching(false)
      setSuggestions(list)
      setOpen(list.length > 0)
    }, 400)
    return () => {
      active = false
      window.clearTimeout(t)
    }
  }, [address, country])

  const pinCurrentSpot = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPinMsg('GPS is unavailable in this browser — picking an address suggestion or state still works.')
      return
    }
    setPinning(true)
    setPinMsg('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPinning(false)
        const url = mapsPinFromCoords(pos.coords.latitude, pos.coords.longitude)
        onPinCoords(pos.coords.latitude, pos.coords.longitude, url)
        setPinMsg('Current mosque spot pinned automatically for Nearby discovery.')
      },
      () => {
        setPinning(false)
        setPinMsg('Location permission was not granted — no problem, your typed address & state still work.')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div ref={boxRef} className="space-y-2.5">
      <div className="relative">
        <Field label={label} hint={hint} error={error}>
          <Input
            value={address}
            invalid={!!error}
            placeholder={placeholder}
            onFocus={() => { if (suggestions.length) setOpen(true) }}
            onChange={(e) => {
              skipNextFetchRef.current = false
              onChangeAddress(e.target.value)
            }}
          />
        </Field>
        {searching && (
          <span className="absolute right-3 top-9.5 text-[11px] text-muted pointer-events-none">Searching…</span>
        )}
        {open && suggestions.length > 0 && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 z-30 mt-1 bg-white border border-sand-200 rounded-lg shadow-pop max-h-60 overflow-y-auto divide-y divide-sand-200"
          >
            {suggestions.map((s, idx) => (
              <li key={`${s.lat}-${s.lng}-${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    skipNextFetchRef.current = true
                    setOpen(false)
                    setSuggestions([])
                    onPickSuggestion(s)
                    setPinMsg('Location coordinates matched automatically for Near Me discovery.')
                  }}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-ivory-50 flex items-start gap-2.5 text-sm transition-colors"
                >
                  <MapPin size={15} className="text-pine-700 mt-0.5 shrink-0" />
                  <span className="min-w-0 flex-1 text-ink leading-snug">{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="secondary" size="sm" loading={pinning} onClick={pinCurrentSpot}>
          <LocateFixed size={14} />I’m at the mosque right now (use my GPS)
        </Button>
        <button
          type="button"
          onClick={() => setShowManualLink((v) => !v)}
          className="text-xs font-medium text-pine-700 hover:underline"
        >
          {showManualLink ? 'Hide Google Maps link' : 'Or paste a Google Maps link'}
        </button>
      </div>

      {pinMsg && <p className="text-xs text-pine-700 font-medium">{pinMsg}</p>}

      {showManualLink && (
        <div className="pt-1 space-y-1.5">
          <Input
            value={mapsUrl}
            onChange={(e) => onChangeMapsUrl(e.target.value)}
            placeholder="https://maps.google.com/... (optional)"
          />
          {safeHttpUrl(mapsUrl) && (
            <div className="flex items-center gap-3 text-xs">
              <a
                href={safeHttpUrl(mapsUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-pine-700 hover:underline"
              >
                <ExternalLink size={12} />Open saved pin
              </a>
              <button
                type="button"
                onClick={() => {
                  onChangeMapsUrl('')
                  setPinMsg('')
                }}
                className="text-muted hover:text-ink hover:underline"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
