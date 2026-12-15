import { useState } from 'react';
import { Copy, Megaphone, MessageCircle, Share2, X } from 'lucide-react';
import { photoUrl, type Item } from '../api';
import { money } from '../format';

export function buildAdText(item: Pick<Item, 'name' | 'description' | 'price_asked'>): string {
  return [item.name.trim(), item.description.trim(), item.price_asked != null ? `Preço: ${money(item.price_asked)}` : '']
    .filter(Boolean)
    .join('\n\n');
}

/** Copia texto mesmo em http (onde navigator.clipboard não existe). */
function copyText(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, text.length);
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

/** Monta o anúncio do item e compartilha (com fotos quando o aparelho permite). */
export function ShareAd({ item }: { item: Item }) {
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState<string>();
  const [isSharing, setIsSharing] = useState(false);
  const photos = item.photos ?? [];
  const canShare = typeof navigator.share === 'function';

  const open = () => {
    setText(buildAdText(item));
    setFeedback(undefined);
    setIsOpen(true);
  };

  const share = async () => {
    setIsSharing(true);
    setFeedback(undefined);
    try {
      const files = await Promise.all(
        photos.slice(0, 10).map(async (p, i) => {
          const blob = await fetch(photoUrl(p.file)!).then((r) => r.blob());
          return new File([blob], `${item.name.slice(0, 30) || 'foto'}-${i + 1}.jpg`, { type: 'image/jpeg' });
        }),
      );
      const withFiles = { text, files };
      if (files.length && navigator.canShare?.(withFiles)) await navigator.share(withFiles);
      else await navigator.share({ text });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFeedback('Não foi possível compartilhar. Use "Copiar texto".');
    } finally {
      setIsSharing(false);
    }
  };

  const copy = () => setFeedback(copyText(text) ? 'Texto copiado ✓' : 'Não foi possível copiar; selecione o texto e copie.');

  if (!isOpen) {
    return (
      <button type="button" onClick={open} className="btn-outline w-full py-3">
        <Megaphone size={17} /> Criar anúncio
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-soft p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Megaphone size={16} /> Anúncio
        </span>
        <button type="button" onClick={() => setIsOpen(false)} aria-label="Fechar anúncio" className="btn-ghost px-2 py-1">
          <X size={16} />
        </button>
      </div>
      <textarea rows={6} className="field bg-surface text-sm" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {canShare && (
          <button type="button" onClick={share} disabled={isSharing} className="btn-dark">
            <Share2 size={15} /> {isSharing ? 'Preparando…' : photos.length ? `Compartilhar com ${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'}` : 'Compartilhar'}
          </button>
        )}
        <button type="button" onClick={copy} className={canShare ? 'btn-outline' : 'btn-dark'}>
          <Copy size={15} /> Copiar texto
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn-outline">
          <MessageCircle size={15} /> WhatsApp
        </a>
      </div>
      {!canShare && photos.length > 0 && (
        <p className="text-xs leading-relaxed text-muted">
          Para levar as fotos junto, toque e segure cada foto da galeria acima e escolha "Salvar na Fotos".
        </p>
      )}
      {feedback && <p className="text-xs font-medium">{feedback}</p>}
    </div>
  );
}
