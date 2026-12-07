import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Calendar,
  ClipboardList,
  Filter,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, ROLE_LABEL } from "@/lib/session";

export const Route = createFileRoute("/_app")({ ssr: false, component: AppLayout });

const NAV = [
  { to: "/", label: "Início", icon: LayoutDashboard },
  { to: "/agenda", label: "Agenda", icon: Calendar },
  { to: "/pacientes", label: "Pacientes", icon: Users },
  { to: "/avaliacoes", label: "Fichas de avaliação", icon: ClipboardList },
  { to: "/crm", label: "CRM / Funil", icon: Filter },
  { to: "/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <img src="/logo.png" alt="" className="h-14 w-14 shrink-0 object-contain" />
      <div className="leading-tight">
        <div className="text-base font-bold text-primary">Respirando</div>
        <div className="text-base font-bold text-[#7FA81A]">Movimento</div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Fisioterapia e Pilates</div>
      </div>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.map((item) => {
        const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-muted"
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBlock() {
  const me = useMe();
  return (
    <div className="border-t px-4 py-3">
      <div className="truncate text-sm font-semibold">{me.nome}</div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {me.roles.map((r) => ROLE_LABEL[r]).join(" · ")}
      </div>
      <button
        onClick={() => void supabase.auth.signOut()}
        className="mt-2 flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
      >
        <LogOut className="h-3.5 w-3.5" /> Sair
      </button>
    </div>
  );
}

function AppLayout() {
  const me = useMe();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!me.loading && !me.session) void navigate({ to: "/login" });
  }, [me.loading, me.session, navigate]);

  if (me.loading || !me.session) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Carregando…</div>;
  }

  if (!me.isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-sm rounded-2xl border bg-card p-8 text-center shadow-card">
          <img src="/logo.png" alt="" className="mx-auto h-24 w-24 object-contain" />
          <h1 className="mt-4 font-semibold">Acesso aguardando liberação</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Seu cadastro foi criado. Peça a um administrador da clínica para liberar seu acesso em Configurações → Usuários.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <button className="rounded-md border px-3 py-2 text-sm" onClick={() => void me.refresh()}>Verificar novamente</button>
            <button className="rounded-md border px-3 py-2 text-sm" onClick={() => void supabase.auth.signOut()}>Sair</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-sidebar lg:flex print:!hidden">
        <Brand />
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <UserBlock />
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-card px-4 py-2 lg:hidden print:hidden">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="" className="h-10 w-10 object-contain" />
          <span className="font-semibold text-primary">Respirando Movimento</span>
        </div>
        <button onClick={() => setOpen(true)} aria-label="Abrir menu" className="rounded-md p-2 hover:bg-muted">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-sidebar shadow-xl">
            <div className="flex items-start justify-between">
              <Brand />
              <button onClick={() => setOpen(false)} className="m-3 rounded-md p-2 hover:bg-muted" aria-label="Fechar menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavList onNavigate={() => setOpen(false)} />
            </div>
            <UserBlock />
          </aside>
        </div>
      )}

      <main className="lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
