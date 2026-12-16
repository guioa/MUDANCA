import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { AnimatedOutlet } from '../motion/Motion';
import { springs } from '../motion/tokens';
import { Archive, DoorOpen, HelpCircle, Home, Map as MapIcon, Package, Plus, Settings as SettingsIcon, Tag, Truck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const NAV: { to: string; label: string; short: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Painel', short: 'Painel', icon: Home },
  { to: '/mudanca', label: 'Mudança', short: 'Mudança', icon: Truck },
  { to: '/caixas', label: 'Caixas', short: 'Caixas', icon: Package },
  { to: '/vendas', label: 'Vendas', short: 'Vendas', icon: Tag },
  { to: '/decidir', label: 'A decidir', short: 'Decidir', icon: HelpCircle },
  { to: '/comodos', label: 'Cômodos', short: 'Cômodos', icon: DoorOpen },
  { to: '/planta', label: 'Planta 3D', short: 'Planta', icon: MapIcon },
  { to: '/ajustes', label: 'Ajustes', short: 'Ajustes', icon: SettingsIcon },
];

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-accent text-on-accent">
        <Archive size={18} />
      </span>
      <span className="text-lg leading-tight font-bold tracking-tight">
        Mudança<span className="text-muted">&amp;</span>Vendas
      </span>
    </div>
  );
}

export function Layout() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto flex min-h-full max-w-[1440px] gap-0 md:p-5 lg:p-6">
      {/* Sidebar (PC) */}
      <aside className="no-print card sticky top-6 hidden h-[calc(100vh-3rem)] w-60 shrink-0 flex-col rounded-r-none p-6 md:flex lg:rounded-3xl">
        <Logo />
        <nav className="mt-10 flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `relative flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'text-on-accent' : 'text-neutral-600 hover:bg-soft hover:text-neutral-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {/* pílula que desliza até o item ativo */}
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-accent" transition={springs.snappy} />}
                  <Icon size={18} className="relative" />
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={() => navigate('/novo')} className="btn-dark mt-6 w-full py-3">
          <Plus size={18} /> Novo item
        </button>
        <div className="mt-auto rounded-2xl bg-soft p-4 text-xs leading-relaxed text-muted">
          No iPhone: abra no Safari, toque em Compartilhar → Adicionar à Tela de Início para usar como app.
        </div>
      </aside>

      {/* Conteúdo */}
      <main className="min-w-0 flex-1 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))] md:rounded-3xl md:bg-panel md:px-8 md:pt-8 md:pb-10 lg:ml-6">
        <div className="no-print mb-5 flex items-center justify-between md:hidden">
          <Logo />
          <Link to="/ajustes" aria-label="Ajustes e aparência" className="grid size-10 place-items-center rounded-full bg-surface text-neutral-700 shadow-sm">
            <SettingsIcon size={19} />
          </Link>
        </div>
        <AnimatedOutlet />
      </main>

      {/* Barra inferior (celular) */}
      <nav className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex items-center justify-around rounded-full bg-accent px-2 py-2 text-on-accent shadow-2xl md:hidden">
        {NAV.slice(0, 2).map((n) => (
          <BottomLink key={n.to} {...n} />
        ))}
        <button
          type="button"
          aria-label="Novo item"
          onClick={() => navigate('/novo')}
          className="grid size-12 place-items-center rounded-full bg-on-accent text-accent shadow-lg active:scale-95"
        >
          <Plus size={24} />
        </button>
        {NAV.slice(3, 5).map((n) => (
          <BottomLink key={n.to} {...n} />
        ))}
      </nav>
    </div>
  );
}

function BottomLink({ to, short, icon: Icon }: { to: string; short: string; icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `relative flex w-14 flex-col items-center gap-0.5 rounded-full py-1 text-[10px] font-medium transition-colors ${isActive ? 'text-on-accent' : 'text-on-accent/55'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="bottom-pill" className="absolute inset-0 rounded-full bg-on-accent/15" transition={springs.snappy} />}
          <Icon size={20} className="relative" />
          <span className="relative">{short}</span>
        </>
      )}
    </NavLink>
  );
}
