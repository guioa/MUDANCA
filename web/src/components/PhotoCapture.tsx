import { useRef } from 'react';
import { Camera, ImagePlus } from 'lucide-react';

type Props = {
  onFiles: (files: File[]) => void;
  isBusy?: boolean;
  compact?: boolean;
};

/** Dois botões: câmera (abre direto a câmera traseira no celular) e galeria (várias fotos). */
export function PhotoCapture({ onFiles, isBusy, compact }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length) onFiles(files);
  };

  const size = compact ? 'py-2.5' : 'py-6 flex-col';
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => cameraRef.current?.click()}
        className={`flex items-center justify-center gap-2 rounded-2xl bg-neutral-900 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50 ${size}`}
      >
        <Camera size={compact ? 18 : 24} /> Tirar foto
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => galleryRef.current?.click()}
        className={`flex items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-300 bg-soft text-sm font-semibold text-neutral-700 transition active:scale-[0.98] disabled:opacity-50 ${size}`}
      >
        <ImagePlus size={compact ? 18 : 24} /> Galeria
      </button>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handleChange} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={handleChange} />
    </div>
  );
}
