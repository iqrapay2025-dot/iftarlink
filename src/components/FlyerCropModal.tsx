import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Crop, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { Button, Modal, Segmented, cn } from './ui'

type CropPreset = 'card' | 'wide' | 'original'

const PRESETS: Record<CropPreset, { label: string; aspect: number; outW: number; outH: number }> = {
  card: { label: 'Explore card (16:7)', aspect: 16 / 7, outW: 1280, outH: 560 },
  wide: { label: 'Wide banner (16:9)', aspect: 16 / 9, outW: 1280, outH: 720 },
  original: { label: 'Original', aspect: 16 / 9, outW: 0, outH: 0 },
}

export function FlyerCropModal({
  file,
  busy = false,
  onCancel,
  onConfirm,
}: {
  file: File | null
  busy?: boolean
  onCancel: () => void
  onConfirm: (croppedFile: File) => void | Promise<void>
}) {
  const [imgUrl, setImgUrl] = useState('')
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null)
  const [preset, setPreset] = useState<CropPreset>('card')
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 })
  const frameRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)

  useEffect(() => {
    if (!file) {
      setImgUrl('')
      setNat(null)
      return
    }
    const url = URL.createObjectURL(file)
    setImgUrl(url)
    setPreset('card')
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])

  useEffect(() => {
    if (!file || preset === 'original') return
    const measure = () => {
      const el = frameRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setBoxSize({ w: r.width, h: r.height })
    }
    const raf = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', measure)
    }
  }, [file, preset, imgUrl])

  const activePreset = PRESETS[preset]

  const getCoverDims = (frameW: number, frameH: number, imgW: number, imgH: number, z: number) => {
    if (!frameW || !frameH || !imgW || !imgH) return { drawW: frameW, drawH: frameH, maxX: 0, maxY: 0 }
    const scale = Math.max(frameW / imgW, frameH / imgH) * z
    const drawW = imgW * scale
    const drawH = imgH * scale
    return {
      drawW,
      drawH,
      maxX: Math.max(0, (drawW - frameW) / 2),
      maxY: Math.max(0, (drawH - frameH) / 2),
    }
  }

  const clampOffset = (nextX: number, nextY: number, z = zoom) => {
    if (!nat || !boxSize.w || !boxSize.h) return { x: 0, y: 0 }
    const { maxX, maxY } = getCoverDims(boxSize.w, boxSize.h, nat.w, nat.h, z)
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    }
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (preset === 'original') return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy))
  }

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      dragRef.current = null
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // ignore if already released
      }
    }
  }

  const handleConfirm = async () => {
    if (!file) return
    if (preset === 'original' || !imgRef.current || !nat || !boxSize.w || !boxSize.h) {
      await onConfirm(file)
      return
    }
    const { outW, outH } = activePreset
    const { drawW, drawH } = getCoverDims(boxSize.w, boxSize.h, nat.w, nat.h, zoom)
    const imgLeftInFrame = (boxSize.w - drawW) / 2 + offset.x
    const imgTopInFrame = (boxSize.h - drawH) / 2 + offset.y
    const srcX = (-imgLeftInFrame / drawW) * nat.w
    const srcY = (-imgTopInFrame / drawH) * nat.h
    const srcW = (boxSize.w / drawW) * nat.w
    const srcH = (boxSize.h / drawH) * nat.h

    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      await onConfirm(file)
      return
    }
    ctx.fillStyle = '#0b2b23'
    ctx.fillRect(0, 0, outW, outH)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(imgRef.current, srcX, srcY, srcW, srcH, 0, 0, outW, outH)

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) {
      await onConfirm(file)
      return
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'flyer'
    const cropped = new File([blob], `${baseName}-cropped.jpg`, { type: 'image/jpeg' })
    await onConfirm(cropped)
  }

  const previewDims = nat && boxSize.w && boxSize.h ? getCoverDims(boxSize.w, boxSize.h, nat.w, nat.h, zoom) : null

  return (
    <Modal
      open={Boolean(file)}
      onClose={onCancel}
      wide
      title="Crop flyer for your card"
      desc="Drag the image and adjust zoom to pick the exact part shown at the top of your Explore card."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" loading={busy} onClick={() => { void handleConfirm() }}>
            <Crop size={15} />
            {preset === 'original' ? 'Upload original' : 'Crop & upload'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            value={preset}
            onChange={(next) => {
              setPreset(next)
              setZoom(1)
              setOffset({ x: 0, y: 0 })
            }}
            options={[
              { value: 'card', label: 'Explore card' },
              { value: 'wide', label: '16:9 banner' },
              { value: 'original', label: 'Original' },
            ]}
          />
          {preset !== 'original' && (
            <button
              type="button"
              onClick={() => {
                setZoom(1)
                setOffset({ x: 0, y: 0 })
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine-700 hover:underline"
            >
              <RotateCcw size={13} />Reset crop
            </button>
          )}
        </div>

        {preset === 'original' ? (
          <div className="rounded-xl border border-sand-200 bg-ivory-50 p-3 flex items-center justify-center max-h-80 overflow-hidden">
            {imgUrl && (
              <img
                ref={imgRef}
                src={imgUrl}
                alt="Original flyer preview"
                onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                className="max-h-72 w-auto rounded-lg object-contain"
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border-2 border-pine-700/25 bg-pine-950 p-2 sm:p-3">
              <div
                ref={frameRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                style={{ aspectRatio: String(activePreset.aspect) }}
                className={cn(
                  'relative w-full overflow-hidden rounded-lg bg-pine-900 select-none touch-none',
                  dragRef.current ? 'cursor-grabbing' : 'cursor-grab',
                )}
              >
                {imgUrl && (
                  <img
                    ref={imgRef}
                    src={imgUrl}
                    alt="Flyer crop preview"
                    draggable={false}
                    onLoad={(e) => {
                      setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
                      setOffset({ x: 0, y: 0 })
                    }}
                    style={
                      previewDims
                        ? {
                            width: `${previewDims.drawW}px`,
                            height: `${previewDims.drawH}px`,
                            left: `${(boxSize.w - previewDims.drawW) / 2 + offset.x}px`,
                            top: `${(boxSize.h - previewDims.drawH) / 2 + offset.y}px`,
                          }
                        : { inset: 0, width: '100%', height: '100%', objectFit: 'cover' }
                    }
                    className="absolute max-w-none pointer-events-none"
                  />
                )}
                {/* Subtle rule-of-thirds crop guide */}
                <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                  <div className="border-r border-b border-white/25" />
                  <div className="border-r border-b border-white/25" />
                  <div className="border-b border-white/25" />
                  <div className="border-r border-b border-white/25" />
                  <div className="border-r border-b border-white/25" />
                  <div className="border-b border-white/25" />
                  <div className="border-r border-white/25" />
                  <div className="border-r border-white/25" />
                  <div />
                </div>
                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                  <span className="rounded-full bg-pine-950/75 px-2.5 py-0.5 text-[10px] font-semibold text-mint">
                    Preview: {activePreset.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 px-1">
              <ZoomOut size={15} className="text-muted shrink-0" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={zoom}
                aria-label="Zoom flyer"
                onChange={(e) => {
                  const nextZoom = Number(e.target.value)
                  setZoom(nextZoom)
                  setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom))
                }}
                className="flex-1 accent-pine-700 cursor-pointer"
              />
              <ZoomIn size={15} className="text-muted shrink-0" />
              <span className="text-xs font-semibold text-pine-900 tabular-nums w-10 text-right">
                {zoom.toFixed(1)}×
              </span>
            </div>
            <p className="text-xs text-muted">
              Tip: Drag the flyer up/down or zoom in so your mosque name, date, and headline sit clearly inside the frame.
            </p>
          </div>
        )}
      </div>
    </Modal>
  )
}
