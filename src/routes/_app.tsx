import { createFileRoute, Link, Navigate, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Calendar,
  ClipboardCheck,
  ClipboardList,
  Filter,
  FileCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  Stethoscope,
  UserCircle,
  Users,
  Wallet,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Respira } from "@/components/Respira";
import { useAniversariantesHoje } from "@/components/AniversariantesCard";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useMe, ROLE_LABEL } from "@/lib/session";
import { useSettings } from "@/lib/queries";
import { urlAssinada } from "@/lib/storage";

export const Route = createFileRoute("/_app")({ ssr: false, component: AppLayout });

const NAV = [
  { to: "/", label: "Início", icon: LayoutDashboard },
  { to: "/agenda", label: "Agenda", icon: Calendar },
  { to: "/solicitacoes", label: "Aguardando aprovação", icon: ClipboardCheck },
  { to: "/pacientes", label: "Pacientes", icon: Users },
  { to: "/comprovante", label: "Comprovante", icon: FileCheck },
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
      <img src="/logo.png" alt="" className="h-16 w-16 shrink-0 object-contain" />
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
  const aniversarios = useAniversariantesHoje();
  const pendentes = useQuery({
    queryKey: ["nav-pendentes"],
    enabled: me.isStaff,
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
    <nav aria-label="Navegação principal" className="flex flex-col gap-1 px-3">
      {itens.map((item) => {
        const active = pathname === item.to || (item.to !== "/" && pathname.startsWith(`${item.to}/`));
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? "nav-link-active" : "nav-link"}`}
          >
            <Icon aria-hidden="true" className="size-[18px] shrink-0" />
            <span className="flex-1">{item.label}</span>
            {item.to === "/solicitacoes" && (pendentes.data ?? 0) > 0 && (
              <span className="rounded-full bg-rm-green px-1.5 text-[11px] font-bold text-white">{pendentes.data}</span>
            )}
            {item.to === "/" && (aniversarios.data ?? 0) > 0 && (
              <span className="rounded-full bg-rm-green-soft px-1.5 text-[11px] font-bold text-rm-green-deep" title="Aniversariantes hoje">🎂 {aniversarios.data}</span>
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

function UserBlock({ onNavigate }: { onNavigate?: () => void }) {
  const me = useMe();
  const caminhoFoto = me.profissional?.foto_path;
  const [fotoComErro, setFotoComErro] = useState<string | null>(null);
  const { data: foto } = useQuery({
    queryKey: ["nav-foto", me.userId, caminhoFoto],
    queryFn: () => urlAssinada(caminhoFoto),
    enabled: Boolean(caminhoFoto),
    staleTime: 4 * 60_000,
    refetchInterval: 8 * 60_000,
  });
  const iniciais = me.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return (
    <div className="brand-divider px-4 py-3">
      <Link to="/meu-perfil" onClick={onNavigate} className="flex items-center gap-3 rounded-lg hover:bg-rm-blue-soft/40" title="Meu perfil">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-rm-blue/30 bg-white text-xs font-bold text-rm-blue">
          {foto && foto !== fotoComErro ? (
            <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setFotoComErro(foto)} className="h-full w-full object-cover" />
          ) : iniciais || "?"}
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

function MenuMovel() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const fecharNoDesktop = () => { if (desktop.matches) setOpen(false); };
    fecharNoDesktop();
    desktop.addEventListener("change", fecharNoDesktop);
    return () => desktop.removeEventListener("change", fecharNoDesktop);
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <header className="silk-bar brand-border-b sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 lg:hidden print:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <img src="/logo.png" alt="" className="size-11 shrink-0 object-contain" />
          <div className="leading-tight">
            <div className="font-display text-sm font-extrabold sm:text-base">
              <span className="text-rm-blue">Respirando</span> <span className="text-rm-green-deep">Movimento</span>
            </div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-rm-gray">Fisioterapia e Pilates</div>
          </div>
        </div>
        <SheetTrigger asChild>
          <button type="button" aria-label="Abrir menu" className="inline-grid size-11 shrink-0 place-items-center rounded-lg text-rm-ink hover:bg-rm-blue-soft/60">
            <Menu aria-hidden="true" className="size-6" />
          </button>
        </SheetTrigger>
      </header>

      <SheetContent
        side="left"
        aria-describedby={undefined}
        overlayClassName="z-[64] bg-black/45"
        className="silk-surface brand-border-r z-[65] flex w-[min(100vw,20rem)] flex-col gap-0 p-0"
      >
        <SheetTitle className="sr-only">Menu do aplicativo</SheetTitle>
        <div className="mr-9 shrink-0"><Brand /></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          <div className="flex min-h-full flex-col">
            <div className="brand-divider flex-1 py-3">
              <NavList onNavigate={() => setOpen(false)} />
            </div>
            <UserBlock onNavigate={() => setOpen(false)} />
            <Rodape />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function AppLayout() {
  const me = useMe();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  // Links de confirmação antigos (que apontavam para a página inicial) vão para o login.
  const [veioDoEmail] = useState(() => typeof window !== "undefined" && /(^|&)type=(signup|email)/.test(window.location.hash.slice(1)));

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
    <div className="isolate min-h-screen lg:flex">
      <a href="#conteudo-principal" className="sr-only z-[70] rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Ir para o conteúdo
      </a>
      <aside className="silk-surface brand-border-r sticky top-0 hidden h-screen lg:flex lg:w-72 lg:shrink-0 lg:flex-col print:!hidden">
        <Brand />
        <div className="brand-divider mt-1 flex-1 overflow-y-auto pt-3">
          <NavList />
        </div>
        <UserBlock />
        <Rodape />
      </aside>

      <MenuMovel />

      <main id="conteudo-principal" tabIndex={-1} className="min-w-0 flex-1 overflow-x-clip">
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
