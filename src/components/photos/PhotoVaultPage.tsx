import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Lock,
  MoveHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PhotoTag } from '../../types';
import { fromDisplayWeight, toDisplayWeight } from '../../services/calculations';

const PHOTO_TAGS: PhotoTag[] = ['Front', 'Side', 'Back'];

function getTodayLocalIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function formatPhotoDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Compresses an uploaded image strictly on-device via offscreen <canvas>
 * (max width 1080px, JPEG quality 0.8) so IndexedDB stays fast and compact.
 */
async function compressImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file'));
      el.src = objectUrl;
    });

    const maxWidth = 1080;
    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const PhotoVaultPage: React.FC = () => {
  const {
    profile,
    latestWeightKg,
    localProgressPhotos,
    addLocalProgressPhoto,
    removeLocalProgressPhoto,
    showToast,
  } = useApp();

  const unit = profile.defaultUnit || 'kg';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Upload composer state
  const [pendingDataUrl, setPendingDataUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [photoDate, setPhotoDate] = useState(getTodayLocalIso);
  const [photoWeight, setPhotoWeight] = useState(
    latestWeightKg > 0 ? String(toDisplayWeight(latestWeightKg, unit)) : ''
  );
  const [photoTag, setPhotoTag] = useState<PhotoTag>('Front');
  const [photoNote, setPhotoNote] = useState('');

  // Gallery filter
  const [filterTag, setFilterTag] = useState<'All' | PhotoTag>('All');

  // Comparison Slider state
  const [beforeId, setBeforeId] = useState<string>('');
  const [nowId, setNowId] = useState<string>('');
  const [sliderPct, setSliderPct] = useState(50);
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  // Auto-select oldest as Before and newest as Now when 2+ photos exist
  useEffect(() => {
    if (localProgressPhotos.length < 2) {
      setBeforeId('');
      setNowId('');
      return;
    }
    const validIds = new Set(localProgressPhotos.map((p) => p.id));
    const newest = localProgressPhotos[0];
    const oldest = localProgressPhotos[localProgressPhotos.length - 1];

    if (!nowId || !validIds.has(nowId)) {
      setNowId(newest.id);
    }
    if (!beforeId || !validIds.has(beforeId) || beforeId === nowId) {
      setBeforeId(oldest.id === newest.id ? localProgressPhotos[1].id : oldest.id);
    }
  }, [beforeId, localProgressPhotos, nowId]);

  const beforePhoto = useMemo(
    () => localProgressPhotos.find((p) => p.id === beforeId) || null,
    [beforeId, localProgressPhotos]
  );
  const nowPhoto = useMemo(
    () => localProgressPhotos.find((p) => p.id === nowId) || null,
    [localProgressPhotos, nowId]
  );

  const filteredPhotos = useMemo(
    () =>
      filterTag === 'All'
        ? localProgressPhotos
        : localProgressPhotos.filter((p) => p.tag === filterTag),
    [filterTag, localProgressPhotos]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setPendingDataUrl(compressed);
      setPhotoDate(getTodayLocalIso());
      if (latestWeightKg > 0) {
        setPhotoWeight(String(toDisplayWeight(latestWeightKg, unit)));
      }
    } catch {
      showToast('Could not process that image');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDataUrl) return;
    const parsedW = parseFloat(photoWeight);
    const weightKg = !Number.isNaN(parsedW) && parsedW > 0 ? fromDisplayWeight(parsedW, unit) : undefined;

    await addLocalProgressPhoto({
      date: photoDate || getTodayLocalIso(),
      weightKg,
      tag: photoTag,
      note: photoNote.trim() || undefined,
      dataUrl: pendingDataUrl,
    });

    setPendingDataUrl(null);
    setPhotoNote('');
  };

  const updateSliderFromClientX = (clientX: number) => {
    const rect = sliderBoxRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPct(Math.max(4, Math.min(96, Math.round(rawPct * 10) / 10)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
      {/* Quiet On-Device Privacy Lock Badge */}
      <div
        data-testid="photo-vault-privacy-badge"
        className="rounded-[20px] arc-card px-4 py-3 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center shrink-0">
            <Lock className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#F2F4F5]">Private Photo Vault</div>
            <div className="text-[11px] text-[#838D96]">
              Stored only on this device. Never uploaded to cloud.
            </div>
          </div>
        </div>
        <span className="arc-pill-sage shrink-0 tabular-nums">
          {localProgressPhotos.length} local
        </span>
      </div>

      {/* Add Photo Card / Composer */}
      <div className="rounded-[20px] arc-card p-4 space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload progress photo"
        />

        {!pendingDataUrl ? (
          compressing ? (
            <div className="w-full min-h-[52px] rounded-2xl arc-shimmer flex items-center justify-center text-xs text-[#838D96]">
              Compressing privately on device…
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              data-testid="photo-vault-upload-btn"
              className="w-full min-h-[52px] rounded-2xl bg-[#9CC8BA]/12 border border-[#9CC8BA]/20 text-sm font-semibold text-[#9CC8BA] flex items-center justify-center gap-2 arc-press"
            >
              <Camera className="w-4 h-4" strokeWidth={1.5} />
              Add Progress Photo
            </button>
          )
        ) : (
          <form onSubmit={handleSavePhoto} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] tracking-[0.18em] uppercase text-[#9CC8BA]">
                PREVIEW · COMPRESSED LOCALLY
              </span>
              <button
                type="button"
                onClick={() => setPendingDataUrl(null)}
                className="w-8 h-8 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96]"
                aria-label="Cancel photo upload"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-[#0B0D0F] border border-[#1E2328] max-h-72 flex items-center justify-center">
              <img
                src={pendingDataUrl}
                alt="New progress preview"
                className="w-full max-h-72 object-contain"
              />
            </div>

            {/* Tag Selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {PHOTO_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setPhotoTag(tag)}
                  className={`min-h-[38px] rounded-xl text-xs font-medium transition ${
                    photoTag === tag
                      ? 'bg-[#9CC8BA] text-[#0B0D0F] font-semibold'
                      : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-[#838D96]">Date</span>
                <input
                  type="date"
                  value={photoDate}
                  onChange={(e) => setPhotoDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-xs text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#838D96]">Weight ({unit})</span>
                <input
                  type="number"
                  step="0.1"
                  value={photoWeight}
                  onChange={(e) => setPhotoWeight(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-xs text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>
            </div>

            <input
              type="text"
              value={photoNote}
              onChange={(e) => setPhotoNote(e.target.value)}
              placeholder="Optional note (lighting, pump, morning fasted…)"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-xs text-white placeholder:text-[#838D96]/55 focus:outline-none focus:border-[#9CC8BA]/50"
            />

            <button
              type="submit"
              data-testid="photo-vault-save-btn"
              className="w-full min-h-[46px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <Check className="w-4 h-4 stroke-[2.5]" /> Save to Device Vault
            </button>
          </form>
        )}
      </div>

      {/* Interactive Side-by-Side Before / Now Comparison Slider */}
      {localProgressPhotos.length >= 2 && beforePhoto && nowPhoto && (
        <div
          data-testid="photo-comparison-slider"
          className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#9CC8BA]">
                BEFORE / NOW COMPARE
              </div>
              <div className="text-sm font-semibold text-white mt-0.5">
                Drag slider to compare
              </div>
            </div>
            <MoveHorizontal className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">Before</span>
              <select
                value={beforeId}
                onChange={(e) => setBeforeId(e.target.value)}
                className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-xs text-white tabular-nums focus:outline-none"
              >
                {localProgressPhotos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.date} · {p.tag}
                    {p.weightKg ? ` (${toDisplayWeight(p.weightKg, unit)}${unit})` : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">Now</span>
              <select
                value={nowId}
                onChange={(e) => setNowId(e.target.value)}
                className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-xs text-white tabular-nums focus:outline-none"
              >
                {localProgressPhotos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.date} · {p.tag}
                    {p.weightKg ? ` (${toDisplayWeight(p.weightKg, unit)}${unit})` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Touch-Friendly Vertical Divider Frame */}
          <div
            ref={sliderBoxRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-[#0B0D0F] border border-[#1E2328] select-none touch-none cursor-ew-resize"
          >
            {/* Base layer: Now photo */}
            <img
              src={nowPhoto.dataUrl}
              alt="Now progress"
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover"
            />

            {/* Clipped top layer: Before photo */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
            >
              <img
                src={beforePhoto.dataUrl}
                alt="Before progress"
                draggable={false}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Clean Date & Weight Overlays */}
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#0B0D0F]/80 border border-white/10 text-[10px] font-medium text-white tabular-nums pointer-events-none">
              Before · {formatPhotoDate(beforePhoto.date)}
              {beforePhoto.weightKg
                ? ` · ${toDisplayWeight(beforePhoto.weightKg, unit)} ${unit}`
                : ''}
            </div>

            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#0B0D0F]/80 border border-[#9CC8BA]/35 text-[10px] font-medium text-[#9CC8BA] tabular-nums pointer-events-none">
              Now · {formatPhotoDate(nowPhoto.date)}
              {nowPhoto.weightKg
                ? ` · ${toDisplayWeight(nowPhoto.weightKg, unit)} ${unit}`
                : ''}
            </div>

            {/* Sleek Vertical #9CC8BA Divider & Handle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#9CC8BA] pointer-events-none"
              style={{ left: `${sliderPct}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#0B0D0F] border-2 border-[#9CC8BA] flex items-center justify-center text-[#9CC8BA]">
                <MoveHorizontal className="w-4 h-4" strokeWidth={2} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Pills + Saved Photos Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
            SAVED PHOTOS ({filteredPhotos.length})
          </span>
          <div className="flex items-center gap-1">
            {(['All', ...PHOTO_TAGS] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterTag(t)}
                className={`min-h-[28px] px-2.5 rounded-full text-[11px] font-medium transition ${
                  filterTag === t
                    ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/30'
                    : 'bg-[#14181B] text-[#838D96] border border-[#1E2328]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {filteredPhotos.length === 0 ? (
          <div className="rounded-[20px] arc-card p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center mx-auto">
              <Camera className="w-4 h-4 text-[#838D96]" strokeWidth={1.5} />
            </div>
            <p className="text-xs text-[#838D96]">
              No progress photos saved yet. Everything stays strictly on this device.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[36px] px-4 rounded-full bg-[#9CC8BA]/12 text-[#9CC8BA] border border-[#9CC8BA]/20 text-xs font-medium arc-press"
            >
              Add First Photo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {filteredPhotos.map((photo) => (
              <div
                key={photo.id}
                className="rounded-2xl bg-[#14181B] border border-[#1E2328] overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[3/4] bg-[#0B0D0F]">
                  <img
                    src={photo.dataUrl}
                    alt={`${photo.tag} on ${photo.date}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#0B0D0F]/80 text-[10px] font-medium text-[#9CC8BA]">
                    {photo.tag}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeLocalProgressPhoto(photo.id)}
                    aria-label={`Delete photo from ${photo.date}`}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#0B0D0F]/80 border border-white/10 flex items-center justify-center text-[#838D96] hover:text-[#D95F5F] active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>

                <div className="p-2.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-1 text-xs tabular-nums">
                    <span className="font-medium text-white">{formatPhotoDate(photo.date)}</span>
                    {photo.weightKg ? (
                      <span className="text-[#9CC8BA] font-medium">
                        {toDisplayWeight(photo.weightKg, unit)} {unit}
                      </span>
                    ) : null}
                  </div>
                  {photo.note && (
                    <p className="text-[11px] text-[#838D96] truncate">{photo.note}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
