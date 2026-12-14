import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { ArrowLeft, Printer } from 'lucide-react';
import { api, type Box } from '../api';
import { ErrorBox, useLoad } from '../components/ui';

/** Etiquetas para imprimir e colar nas caixas: número grande + QR que abre a caixa no celular. */
export function Labels() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const onlyId = Number(params.get('caixa')) || undefined;
  const { data: boxes, error } = useLoad(() => api.boxes(), []);
  const { data: info } = useLoad(() => api.info(), []);
  const [qrs, setQrs] = useState<Record<number, string>>({});

  const selected = (boxes ?? []).filter((b) => !onlyId || b.id === onlyId);

  useEffect(() => {
    if (!info || !boxes) return;
    let alive = true;
    Promise.all(
      boxes.map(async (b) => [b.id, await QRCode.toString(`${info.publicUrl}/caixa/${b.id}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })] as const),
    ).then((pairs) => alive && setQrs(Object.fromEntries(pairs)));
    return () => {
      alive = false;
    };
  }, [info, boxes]);

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => navigate(-1)} className="btn-ghost -ml-2">
          <ArrowLeft size={18} /> Voltar
        </button>
        <div className="flex items-center gap-3">
          <p className="hidden text-sm text-muted sm:block">
            {selected.length} {selected.length === 1 ? 'etiqueta' : 'etiquetas'} · o QR abre a caixa no celular
          </p>
          <button type="button" onClick={() => window.print()} className="btn-dark" disabled={!selected.length}>
            <Printer size={16} /> Imprimir
          </button>
        </div>
      </div>
      <ErrorBox message={error} />
      {boxes && !selected.length && <p className="text-sm text-muted">Nenhuma caixa cadastrada.</p>}

      <div className="labels grid gap-4 sm:grid-cols-2">
        {selected.map((box) => (
          <LabelCard key={box.id} box={box} qrSvg={qrs[box.id]} />
        ))}
      </div>
    </div>
  );
}

function LabelCard({ box, qrSvg }: { box: Box; qrSvg?: string }) {
  return (
    <article className="label-card flex items-center gap-5 rounded-3xl border-2 border-neutral-900 bg-white p-5">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-widest text-muted uppercase">Caixa</p>
        <p className="text-7xl leading-none font-bold tracking-tight">{box.number}</p>
        {box.label && <p className="mt-2 line-clamp-2 text-lg font-semibold">{box.label}</p>}
        {box.dest_room && (
          <p className="mt-2 inline-flex rounded-full bg-neutral-900 px-3 py-1 text-sm font-semibold text-white">→ {box.dest_room}</p>
        )}
      </div>
      {/* SVG gerado localmente pela biblioteca qrcode a partir do nosso próprio endereço */}
      <div className="size-32 shrink-0" dangerouslySetInnerHTML={{ __html: qrSvg ?? '' }} />
    </article>
  );
}
