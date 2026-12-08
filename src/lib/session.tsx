import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [nome, setNome] = useState("");
  const [profissional, setProfissional] = useState<ProfissionalRow | null>(null);

  async function load(s: Session | null) {
    setSession(s);
    if (!s) {
      setRoles([]);
      setProfissional(null);
      setNome("");
      setLoading(false);
      return;
    }
    const uid = s.user.id;
    const [r, p, prof] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("profiles").select("nome").eq("id", uid).maybeSingle(),
      supabase.from("profissionais").select("*").eq("user_id", uid).maybeSingle(),
    ]);
    setRoles((r.data ?? []).map((x) => x.role));
    setNome(p.data?.nome || s.user.email || "");
    setProfissional(prof.data ?? null);
    setLoading(false);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => void load(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void load(s);
      else setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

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
    refresh: async () => {
      const { data } = await supabase.auth.getSession();
      await load(data.session);
    },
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
