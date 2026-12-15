import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { api, type Destination } from '../api';
import { ItemFields, draftToInput, initialDraft, type Draft } from '../components/ItemFields';
import { PhotoCapture } from '../components/PhotoCapture';
import { ErrorBox, PageHeader, useLoad } from '../components/ui';

/** Cadastro rápido: fotos → nome → destino → salvar (e já começar o próximo). */
export function NewItem() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const startDestination = (params.get('destino') as Destination | null) ?? 'indefinido';
  const { data: rooms, reload: reloadRooms } = useLoad(() => api.rooms(), []);
  const { data: boxes, reload: reloadBoxes } = useLoad(() => api.boxes(), []);

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>(() => initialDraft({ destination: startDestination }));
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const save = async (andNext: boolean) => {
    if (!draft.name?.trim()) {
      setError('Dê um nome ao item.');
      return;
    }
    setIsSaving(true);
    setError(undefined);
    try {
      const item = await api.createItem(draftToInput(draft));
      if (files.length) await api.uploadPhotos(item.id, files);
      if (andNext) {
        // mantém destino e cômodos para cadastrar vários itens em sequência
        setDraft(initialDraft({ destination: draft.destination, origin_room: draft.origin_room, dest_room: draft.dest_room, box_id: draft.box_id }));
        setFiles([]);
        setSavedCount((n) => n + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate(`/item/${item.id}`, { replace: true });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Novo item"
        subtitle={savedCount ? `${savedCount} ${savedCount === 1 ? 'item salvo' : 'itens salvos'} nesta sequência.` : 'Fotografe e classifique o item.'}
        actions={
          <button type="button" onClick={() => navigate(-1)} className="btn-ghost" aria-label="Fechar">
            <X size={18} />
          </button>
        }
      />
      <div className="card flex flex-col gap-5 p-5 md:p-6">
        <PhotoCapture onFiles={(f) => setFiles((cur) => [...cur, ...f])} isBusy={isSaving} />
        {previews.length > 0 && (
          <div className="flex gap-2 overflow-x-auto">
            {previews.map((src, i) => (
              <div key={src} className="relative shrink-0">
                <img src={src} alt="" className="size-24 rounded-2xl object-cover" />
                {i === 0 && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] text-white">Capa</span>}
                <button
                  type="button"
                  aria-label="Remover foto"
                  onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                  className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-surface/90 text-neutral-800"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <ItemFields
          draft={draft}
          onChange={setDraft}
          rooms={rooms ?? []}
          boxes={boxes ?? []}
          onRoomsChanged={reloadRooms}
          onBoxesChanged={reloadBoxes}
        />

        <ErrorBox message={error} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" disabled={isSaving} onClick={() => save(true)} className="btn-dark flex-1 py-3.5">
            <Check size={18} /> {isSaving ? 'Salvando…' : 'Salvar e cadastrar outro'}
          </button>
          <button type="button" disabled={isSaving} onClick={() => save(false)} className="btn-outline py-3.5">
            Salvar e abrir
          </button>
        </div>
      </div>
    </div>
  );
}
