import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole, ProfissionalRow } from "@/integrations/supabase/types";

export type Me = {
  loading: boolean;
  session: Session | null;
  userId: string | null;
  email: string | null;
  nome: string;
  roles: AppRole[];
  isAdmin: boolean;
  isStaff: boolean;
  isClinico: boolean;
  /** Contabilidade: só Financeiro e dados cadastrais básicos dos pacientes. */
  isContabil: boolean;
  /** Admin ou contabilidade: acesso completo ao Financeiro. */
  isFinanceiro: boolean;
  /** Só contabilidade (sem nenhum outro nível). */
  soContabil: boolean;
  profissional: ProfissionalRow | null;
  refresh: () => Promise<void>;
};

const Ctx = createContext<Me | null>(null);

const perfilInicial = {
  roles: [] as AppRole[],
  nome: "",
  profissional: null as ProfissionalRow | null,
};

type EstadoSessao = typeof perfilInicial & { session: Session | null; loading: boolean };
type ConsultaPerfil = { session: Session; numero: number };

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [estado, setEstado] = useState<EstadoSessao>({
    ...perfilInicial,
    session: null,
    loading: true,
  });
  const usuarioAtual = useRef<string | null>(null);
  const papeisAtuais = useRef<AppRole[]>([]);
  const mudancasDeConta = useRef(0);
  const ultimaConsulta = useRef(0);

  const prepararSessao = useCallback(
    (session: Session | null, atualizarPerfil: boolean): ConsultaPerfil | null => {
      const uid = session?.user.id ?? null;
      const mudouDeConta = usuarioAtual.current !== uid;
      if (mudouDeConta) {
        usuarioAtual.current = uid;
        papeisAtuais.current = [];
        mudancasDeConta.current++;
        queryClient.clear();
      }

      setEstado((anterior) => {
        if (!session || mudouDeConta) return { ...perfilInicial, session, loading: !!session };
        return { ...anterior, session };
      });

      if (!session) {
        ultimaConsulta.current++;
        return null;
      }
      if (!mudouDeConta && !atualizarPerfil) return null;
      return { session, numero: ++ultimaConsulta.current };
    },
    [queryClient],
  );

  const carregarPerfil = useCallback(
    async ({ session, numero }: ConsultaPerfil) => {
      if (numero !== ultimaConsulta.current) return;
      const uid = session.user.id;
      const perfil = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", uid),
        supabase.from("profiles").select("nome").eq("id", uid).maybeSingle(),
        supabase.from("profissionais").select("*").eq("user_id", uid).maybeSingle(),
      ]).then(
        ([papeis, pessoa, profissional]) => ({
          roles: (papeis.data ?? []).map((x) => x.role),
          nome: pessoa.data?.nome || session.user.email || "",
          profissional: profissional.data ?? null,
        }),
        () => perfilInicial,
      );

      if (numero !== ultimaConsulta.current || usuarioAtual.current !== uid) return;
      if (papeisAtuais.current.some((papel) => !perfil.roles.includes(papel))) queryClient.clear();
      papeisAtuais.current = perfil.roles;
      setEstado((atual) =>
        atual.session?.user.id === uid ? { ...atual, ...perfil, loading: false } : atual,
      );
    },
    [queryClient],
  );

  useEffect(() => {
    let ativo = true;
    let recebeuEvento = false;
    const consultas = ultimaConsulta;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!ativo) return;
      recebeuEvento = true;
      const consulta = prepararSessao(
        session,
        event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "USER_UPDATED",
      );
      // As consultas ao Supabase começam depois do retorno do callback de autenticação.
      if (consulta)
        setTimeout(() => {
          if (ativo) void carregarPerfil(consulta);
        }, 0);
    });
    void supabase.auth.getSession().then(({ data: sessaoInicial }) => {
      if (!ativo || recebeuEvento) return;
      const consulta = prepararSessao(sessaoInicial.session, true);
      if (consulta) void carregarPerfil(consulta);
    });
    return () => {
      ativo = false;
      consultas.current++;
      data.subscription.unsubscribe();
    };
  }, [carregarPerfil, prepararSessao]);

  const refresh = useCallback(async () => {
    const identidade = mudancasDeConta.current;
    const { data } = await supabase.auth.getSession();
    if (identidade !== mudancasDeConta.current) return;
    const consulta = prepararSessao(data.session, true);
    if (consulta) await carregarPerfil(consulta);
  }, [carregarPerfil, prepararSessao]);

  const { session, loading, roles, nome, profissional } = estado;
  const value: Me = {
    loading,
    session,
    userId: session?.user.id ?? null,
    email: session?.user.email ?? null,
    nome,
    roles,
    isAdmin: roles.includes("admin"),
    isStaff: roles.some((r) => r !== "contabilidade"),
    isContabil: roles.includes("contabilidade"),
    isFinanceiro: roles.includes("admin") || roles.includes("contabilidade"),
    soContabil: roles.includes("contabilidade") && !roles.some((r) => r !== "contabilidade"),
    isClinico: roles.includes("admin") || roles.includes("profissional"),
    profissional,
    refresh,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMe(): Me {
  const v = useContext(Ctx);
  if (!v) throw new Error("useMe fora do SessionProvider");
  return v;
}

export const ROLE_LABEL: Record<AppRole, string> = {
  admin: "Administrador",
  profissional: "Profissional",
  recepcao: "Recepção",
  contabilidade: "Contabilidade",
};
