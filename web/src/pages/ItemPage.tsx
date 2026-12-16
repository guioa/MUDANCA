import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { motionTokens, springs } from '../motion/tokens';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Star, Trash2, X } from 'lucide-react';
import { api, photoUrl, type Item } from '../api';
import { ItemFields, draftToInput, initialDraft, type Draft } from '../components/ItemFields';
import { PhotoCapture } from '../components/PhotoCapture';
import { ShareAd } from '../components/ShareAd';
import { ErrorBox, Pill, useLoad } from '../components/ui';
import { DESTINATION_LABEL, shortDate } from '../format';

export function ItemPage() {
  const { id } = useParams();
  const itemId = Number(id);
  const navigate = useNavigate();
  const { data: loaded, error: loadError } = useLoad(() => api.item(itemId), [itemId]);
  const { data: rooms, reload: reloadRooms } = useLoad(() => api.rooms(), []);
  const { data: boxes, reload: reloadBoxes } = useLoad(() => api.boxes(), []);

  const [item, setItem] = useState<Item>();
  const [draft, setDraft] = useState<Draft>({});
  const [active, setActive] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [savedAt, setSavedAt] = useState<number>();

  useEffect(() => {
    if (loaded) {
      setItem(loaded);
      setDraft(initialDraft(loaded));
    }
  }, [loaded]);

  const run = async (fn: () => Promise<Item | void>) => {
    setIsBusy(true);
    setError(undefined);
    try {
      const next = await fn();
      if (next) setItem(next);
      return next;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setIsBusy(false);
    }
  };

  if (loadError) return <ErrorBox message={loadError} />;
  if (!item) return <p className="text-sm text-muted">Carregando…</p>;

  const photos = item.photos ?? [];
  const current = photos[Math.min(active, photos.length - 1)];

  const save = async () => {
    const { photos: _p, ...input } = draftToInput(draft) as Item;
    const next = await run(() => api.updateItem(item.id, input));
    if (next) {
      setDraft(initialDraft(next));
      setSavedAt(Date.now());
    }
  };

  const remove = async () => {
    if (!window.confirm(`Excluir "${item.name}" e todas as fotos? Não dá para desfazer.`)) return;
    await run(() => api.deleteItem(item.id));
    navigate(-1);
  };

  const makeCover = (photoId: number) =>
    run(() => api.orderPhotos(item.id, [photoId, ...photos.filter((p) => p.id !== photoId).map((p) => p.id)])).then(() => setActive(0));

  const step = (d: number) => setActive((a) => (a + d + photos.length) % photos.length);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button type="button" onClick={() => navigate(-1)} className="btn-ghost -ml-2">
          <ArrowLeft size={18} /> Voltar
        </button>
        <div className="flex items-center gap-2">
          <Pill tone="dark">{DESTINATION_LABEL[item.destination]}</Pill>
          <span className="hidden text-xs text-muted sm:inline">Atualizado em {shortDate(item.updated_at)}</span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Galeria */}
        <section className="card flex flex-col gap-3 p-3 md:p-4">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-soft md:aspect-[4/3]">
            {current ? (
              <button type="button" className="size-full" onClick={() => setIsZoomed(true)} aria-label="Ampliar foto">
                <img src={photoUrl(current.file)} alt={item.name} className="size-full object-cover" />
              </button>
            ) : (
              <div className="grid size-full place-items-center text-sm text-muted">Sem fotos</div>
            )}
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label="Anterior" className="absolute top-1/2 left-3 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface/90 shadow">
                  <ChevronLeft size={18} />
                </button>
                <button type="button" onClick={() => step(1)} aria-label="Próxima" className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface/90 shadow">
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            {current && (
              <div className="absolute right-3 bottom-3 flex gap-2">
                {active > 0 && (
                  <button type="button" disabled={isBusy} onClick={() => makeCover(current.id)} className="btn bg-surface/90 py-1.5 text-xs shadow">
                    <Star size={14} /> Usar como capa
                  </button>
                )}
                <button
                  type="button"
                  disabled={isBusy}
                  aria-label="Excluir foto"
                  onClick={() => window.confirm('Excluir esta foto?') && run(() => api.deletePhoto(item.id, current.id)).then(() => setActive(0))}
                  className="grid size-8 place-items-center rounded-full bg-surface/90 text-red-600 shadow"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            )}
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {photos.map((p, i) => (
                <button key={p.id} type="button" onClick={() => setActive(i)} className={`shrink-0 rounded-xl ring-2 ${i === active ? 'ring-accent' : 'ring-transparent'}`}>
                  <img src={photoUrl(p.thumb)} alt="" className="size-16 rounded-xl object-cover" />
                </button>
              ))}
            </div>
          )}
          <PhotoCapture compact isBusy={isBusy} onFiles={(files) => run(() => api.uploadPhotos(item.id, files)).then(() => setActive(photos.length))} />
        </section>

        {/* Dados */}
        <section className="card flex flex-col gap-5 p-5 md:p-6">
          <ItemFields
            isFull
            draft={draft}
            onChange={setDraft}
            rooms={rooms ?? []}
            boxes={boxes ?? []}
            onRoomsChanged={reloadRooms}
            onBoxesChanged={reloadBoxes}
          />
          {item.destination === 'venda' && item.sale_status !== 'vendido' && <ShareAd key={item.updated_at} item={item} />}
          <ErrorBox message={error} />
          <div className="flex items-center gap-2">
            <button type="button" disabled={isBusy} onClick={save} className="btn-dark flex-1 py-3.5">
              {isBusy ? 'Salvando…' : savedAt ? 'Salvo ✓' : 'Salvar alterações'}
            </button>
            <button type="button" disabled={isBusy} onClick={remove} className="btn-outline px-3.5 py-3.5 text-red-600" aria-label="Excluir item">
              <Trash2 size={18} />
            </button>
          </div>
        </section>
      </div>

      <AnimatePresence>
        {isZoomed && current && <PhotoViewer src={photoUrl(current.file)} alt={item.name} onClose={() => setIsZoomed(false)} />}
      </AnimatePresence>
    </div>
  );
}

/** Foto em tela cheia: abre crescendo, fecha com toque, botão ou Esc; trava a rolagem da página. */
function PhotoViewer({ src, alt, onClose }: { src: string | undefined; alt: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de ${alt}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: motionTokens.duration.fast } }}
      transition={{ duration: motionTokens.duration.fast }}
    >
      <button ref={closeRef} type="button" onClick={onClose} aria-label="Fechar" className="absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-white/15 text-white">
        <X size={20} />
      </button>
      <motion.img
        src={src}
        alt={alt}
        className="max-h-full max-w-full rounded-2xl object-contain"
        initial={{ scale: motionTokens.scale.press, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: motionTokens.scale.press, opacity: 0 }}
        transition={springs.snappy}
      />
    </motion.div>
  );
}
