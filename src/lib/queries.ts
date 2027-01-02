import { useQuery } from "@tanstack/react-query";
import type { PostgrestSingleResponse } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

async function unwrap<T>(p: PromiseLike<PostgrestSingleResponse<T>>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}

export { unwrap };

export function useProfissionais(apenasAtivos = true) {
  return useQuery({
    queryKey: ["profissionais", apenasAtivos],
    queryFn: () => {
      let q = supabase.from("profissionais").select("*").order("nome");
      if (apenasAtivos) q = q.eq("ativo", true);
      return unwrap(q);
    },
  });
}

export function useServicos() {
  return useQuery({
    queryKey: ["servicos"],
    queryFn: () => unwrap(supabase.from("servicos").select("*").order("nome")),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () => unwrap(supabase.from("clinic_settings").select("*").eq("id", 1).single()),
  });
}

export function useEtapas() {
  return useQuery({
    queryKey: ["crm_etapas"],
    queryFn: () => unwrap(supabase.from("crm_etapas").select("*").order("ordem")),
  });
}

export function useModelos(apenasAtivos = true) {
  return useQuery({
    queryKey: ["modelos", apenasAtivos],
    queryFn: () => {
      let q = supabase.from("avaliacao_modelos").select("*").order("nome");
      if (apenasAtivos) q = q.eq("ativo", true);
      return unwrap(q);
    },
  });
}

export function usePacientesLista(busca: string) {
  return useQuery({
    queryKey: ["pacientes", busca],
    queryFn: () => {
      let q = supabase.from("pacientes").select("*").eq("ativo", true).order("nome").limit(200);
      const b = busca.trim();
      if (b) {
        const safe = b.replace(/[%,()]/g, " ");
        q = q.or(`nome.ilike.%${safe}%,apelido.ilike.%${safe}%,telefone.ilike.%${safe}%,cpf.ilike.%${safe}%`);
      }
      return unwrap(q);
    },
  });
}
