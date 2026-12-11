import { createFileRoute, Link, Navigate, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Calendar,
  ClipboardCheck,
  ClipboardList,
  Filter,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  Stethoscope,
  UserCircle,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Respira } from "@/components/Respira";
import { useMe, ROLE_LABEL } from "@/lib/session";
import { useSettings } from "@/lib/queries";
import { urlAssinada } from "@/lib/storage";

export const Route = createFileRoute("/_app")({ ssr: false, component: AppLayout });

const NAV = [
  { to: "/", label: "Início", icon: LayoutDashboard },
  { to: "/agenda", label: "Agenda", icon: Calendar },
  { to: "/solicitacoes", label: "Aguardando aprovação", icon: ClipboardCheck },
  { to: "/pacientes", label: "Pacientes", icon: Users },
  { to: "/avaliacoes", label: "Fichas de avaliação", icon: ClipboardList },
  { to: "/assistente-clinico", label: "Assistente clínico", icon: Stethoscope },
  { to: "/crm", label: "CRM / Funil", icon: Filter },
  { to: "/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { to: "/fisioterapeutas", label: "Fisioterapeutas", icon: Stethoscope },
  { to: "/financeiro", label: "Financeiro", icon: Wallet },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <img src="/logo.png" alt="Respirando Movimento" className="h-16 w-16 shrink-0 object-contain" />
      <div className="leading-tight">
        <div className="font-display text-lg font-extrabold tracking-[0.01em]">
          <span className="text-rm-blue">Respirando</span> <span className="text-rm-green-deep">Movimento</span>
        </div>
        <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-rm-gray">Fisioterapia e Pilates</div>
      </div>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const me = useMe();
  const acessos = useQuery({
    queryKey: ["nav-acessos"],
    enabled: me.isAdmin,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count } = await supabase.from("solicitacoes_acesso").select("id", { count: "exact", head: true }).eq("status", "pendente");
      return count ?? 0;
    },
  });
  const pendentes = useQuery({
    queryKey: ["nav-pendentes"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const [a, f] = await Promise.all([
        supabase.from("agendamentos").select("id", { count: "exact", head: true }).eq("status", "solicitado"),
        supabase.from("avaliacoes").select("id", { count: "exact", head: true }).eq("origem", "link_publico").is("revisada_em", null),
      ]);
      return (a.count ?? 0) + (f.count ?? 0);
    },
  });
  const itens = me.soContabil ? NAV.filter((i) => i.to === "/financeiro") : NAV.filter((i) => i.to !== "/assistente-clinico" || me.isClinico);
  return (
    <nav className="flex flex-col gap-1 px-3">
      {itens.map((item) => {
        const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? "nav-link-active" : "nav-link"}`}
          >
            <Icon className="h-[18px] w-[18px]" />
            <span className="flex-1">{item.label}</span>
            {item.to === "/solicitacoes" && (pendentes.data ?? 0) > 0 && (
              <span className="rounded-full bg-rm-green px-1.5 text-[11px] font-bold text-white">{pendentes.data}</span>
            )}
            {item.to === "/fisioterapeutas" && (acessos.data ?? 0) > 0 && (
              <span className="rounded-full bg-rm-green px-1.5 text-[11px] font-bold text-white" title="Solicitações de acesso">{acessos.data}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBlock() {
  const me = useMe();
  const [foto, setFoto] = useState<string | null>(null);
  useEffect(() => {
    void urlAssinada(me.profissional?.foto_path).then(setFoto);
  }, [me.profissional?.foto_path]);
  const iniciais = me.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return (
    <div className="brand-divider px-4 py-3">
      <Link to="/meu-perfil" className="flex items-center gap-3 rounded-lg hover:bg-rm-blue-soft/40" title="Meu perfil">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-rm-blue/30 bg-white text-xs font-bold text-rm-blue">
          {foto ? <img src={foto} alt="" className="h-full w-full object-cover" /> : iniciais || "?"}
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-rm-ink">{me.nome}</div>
          <div className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-rm-gray">
            {me.roles.map((r) => ROLE_LABEL[r]).join(" · ")}
          </div>
        </div>
        <UserCircle className="ml-auto h-4 w-4 shrink-0 text-rm-gray" />
      </Link>
      <button
        onClick={() => void supabase.auth.signOut()}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-rm-blue/25 px-2 py-1.5 text-[11px] font-semibold text-rm-gray hover:bg-rm-blue-soft/60"
      >
        <LogOut className="h-3.5 w-3.5" /> Sair
      </button>
    </div>
  );
}

function Rodape() {
  const { data: s } = useSettings();
  return (
    <div className="brand-divider p-5 text-[11px] leading-relaxed text-rm-gray">
      {s?.endereco && <div>{s.endereco}</div>}
      {s?.telefone && <div>{s.telefone}</div>}
      <span className="mt-1 block opacity-60">Respirando Movimento © {new Date().getFullYear()}</span>
    </div>
  );
}

function AppLayout() {
  const me = useMe();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  // Links de confirmação antigos (que apontavam para a página inicial) vão para o login.
  const [veioDoEmail] = useState(() => typeof window !== "undefined" && /(^|&)type=(signup|email)/.test(window.location.hash.slice(1)));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!me.loading && !me.session) void navigate({ to: "/login" });
  }, [me.loading, me.session, navigate]);

  if (veioDoEmail) return <Navigate to="/login" search={{ confirmado: "1" } as never} replace />;

  if (me.loading || !me.session) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Carregando…</div>;
  }

  if (!me.isStaff && !me.isContabil) return <AcessoPendente />;
  if (me.soContabil && !/^\/(financeiro|meu-perfil)/.test(pathname)) {
    return <Navigate to="/financeiro" replace />;
  }

  return (
    <div className="min-h-screen lg:flex">
      <aside className="silk-surface brand-border-r sticky top-0 hidden h-screen lg:flex lg:w-72 lg:shrink-0 lg:flex-col print:!hidden">
        <Brand />
        <div className="brand-divider mt-1 flex-1 overflow-y-auto pt-3">
          <NavList />
        </div>
        <UserBlock />
        <Rodape />
      </aside>

      <header className="silk-bar brand-border-b sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 lg:hidden print:hidden">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="Respirando Movimento" className="h-11 w-11 shrink-0 object-contain" />
          <div className="leading-tight">
            <div className="font-display text-base font-extrabold">
              <span className="text-rm-blue">Respirando</span> <span className="text-rm-green-deep">Movimento</span>
            </div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-rm-gray">Fisioterapia e Pilates</div>
          </div>
        </div>
        <button onClick={() => setOpen(true)} aria-label="Abrir menu" className="rounded-lg p-2 text-rm-ink hover:bg-rm-blue-soft/60">
          <Menu className="h-6 w-6" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="silk-surface brand-border-r relative z-10 flex w-72 flex-col">
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setOpen(false)} className="mr-3 rounded-lg p-2 text-rm-ink hover:bg-rm-blue-soft/60" aria-label="Fechar menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="brand-divider flex-1 overflow-y-auto pt-3">
              <NavList onNavigate={() => setOpen(false)} />
            </div>
            <UserBlock />
            <Rodape />
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 overflow-x-clip">
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8 print:p-0">
          <Outlet />
        </div>
      </main>
      <Respira />
    </div>
  );
}

function AcessoPendente() {
  const me = useMe();
  const q = useQuery({
    queryKey: ["minha-solicitacao", me.userId],
    queryFn: async () => (await supabase.from("solicitacoes_acesso").select("*").eq("user_id", me.userId ?? "").maybeSingle()).data,
  });
  const s = q.data;
  const recusado = s?.status === "recusado";
  async function pedirDeNovo() {
    await supabase.rpc("reenviar_solicitacao_acesso", {});
    void q.refetch();
  }
  return (
    <div className="silk-surface flex min-h-screen items-center justify-center px-4">
      <div className="card-elegant max-w-sm p-8 text-center">
        <img src="/logo.png" alt="" className="mx-auto h-24 w-24 object-contain" />
        <h1 className="mt-4 font-semibold">{recusado ? "Solicitação recusada" : "Acesso aguardando aprovação"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {recusado
            ? s?.motivo_recusa
              ? `Motivo: ${s.motivo_recusa}`
              : "Um administrador recusou o pedido. Fale com a clínica se achar que foi engano."
            : "Seu pedido foi enviado. Um administrador da clínica vai aprovar em Fisioterapeutas → Solicitações de acesso."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {recusado && <button className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" onClick={() => void pedirDeNovo()}>Pedir de novo</button>}
          <button className="rounded-md border px-3 py-2 text-sm" onClick={() => { void me.refresh(); void q.refetch(); }}>Verificar novamente</button>
          <button className="rounded-md border px-3 py-2 text-sm" onClick={() => void supabase.auth.signOut()}>Sair</button>
        </div>
      </div>
    </div>
  );
}
