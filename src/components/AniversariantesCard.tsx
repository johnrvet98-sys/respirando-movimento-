import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Cake, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/queries";
import { firstName, todayISO, waLink } from "@/lib/format";
import { Card, Empty } from "@/components/kit";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

type Aniv = { id: string; nome: string; data_nascimento: string; telefone_e164: string | null; dia: number; idade: number };

/** Aniversariantes do mês, com os de hoje em destaque e o botão de parabéns no WhatsApp. */
export function AniversariantesCard() {
  const hoje = todayISO();
  const mes = hoje.slice(5, 7);
  const diaHoje = Number(hoje.slice(8, 10));
  const ano = Number(hoje.slice(0, 4));

  const q = useQuery({
    queryKey: ["aniversariantes", mes],
    queryFn: async () => {
      const rows = await unwrap(
        supabase.from("pacientes").select("id, nome, data_nascimento, telefone_e164").eq("ativo", true).not("data_nascimento", "is", null).limit(10000),
      );
      return (rows as Omit<Aniv, "dia" | "idade">[])
        .filter((p) => p.data_nascimento?.slice(5, 7) === mes)
        .map((p) => ({ ...p, dia: Number(p.data_nascimento.slice(8, 10)), idade: ano - Number(p.data_nascimento.slice(0, 4)) }))
        .sort((a, b) => a.dia - b.dia);
    },
  });

  const lista = q.data ?? [];
  const deHoje = lista.filter((p) => p.dia === diaHoje);
  const proximos = lista.filter((p) => p.dia > diaHoje);
  const passados = lista.filter((p) => p.dia < diaHoje);

  const parabens = (p: Aniv) =>
    waLink(p.telefone_e164, `Feliz aniversário, ${firstName(p.nome)}! 🎉 Toda a equipe da Respirando Movimento deseja um dia lindo, com muita saúde e movimento pra você! 💙💚`);

  const Linha = ({ p, destaque }: { p: Aniv; destaque?: boolean }) => {
    const wa = parabens(p);
    return (
      <li className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 ${destaque ? "bg-rm-green-soft" : ""}`}>
        <Link to="/pacientes/$id" params={{ id: p.id }} className="min-w-0 text-sm hover:text-primary">
          <span className="mr-2 inline-block w-7 text-xs font-semibold text-muted-foreground">{String(p.dia).padStart(2, "0")}</span>
          <span className={destaque ? "font-semibold" : ""}>{p.nome}</span>
          <span className="ml-1 text-xs text-muted-foreground">· {p.idade} anos</span>
        </Link>
        {wa && (destaque || p.dia >= diaHoje) && (
          <a href={wa} target="_blank" rel="noreferrer" title="Mandar parabéns no WhatsApp" className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#25D366] px-2 py-1 text-xs font-medium text-white">
            <MessageCircle className="h-3.5 w-3.5" /> Parabéns
          </a>
        )}
      </li>
    );
  };

  return (
    <Card className="min-w-0">
      <div className="mb-3 flex items-center gap-2">
        <Cake className="h-5 w-5 text-rm-green" />
        <h2 className="font-semibold">Aniversariantes de {MESES[Number(mes) - 1]}</h2>
        {lista.length > 0 && <span className="text-xs text-muted-foreground">{lista.length}</span>}
      </div>
      {q.isPending ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : lista.length === 0 ? (
        <Empty>Nenhum aniversariante este mês.</Empty>
      ) : (
        <div className="space-y-3">
          {deHoje.length > 0 && (
            <div className="rounded-xl border border-rm-green/40 p-2">
              <div className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-rm-green-deep">🎂 Hoje</div>
              <ul>{deHoje.map((p) => <Linha key={p.id} p={p} destaque />)}</ul>
            </div>
          )}
          {proximos.length > 0 && (
            <div>
              <div className="mb-1 px-2 text-xs font-semibold text-muted-foreground">Próximos dias</div>
              <ul>{proximos.map((p) => <Linha key={p.id} p={p} />)}</ul>
            </div>
          )}
          {passados.length > 0 && (
            <details>
              <summary className="cursor-pointer px-2 text-xs font-semibold text-muted-foreground">Já passaram ({passados.length})</summary>
              <ul className="mt-1 opacity-70">{passados.map((p) => <Linha key={p.id} p={p} />)}</ul>
            </details>
          )}
        </div>
      )}
    </Card>
  );
}

/** Quantos fazem aniversário hoje (para o selo no menu). */
export function useAniversariantesHoje() {
  const hoje = todayISO();
  return useQuery({
    queryKey: ["aniversariantes-hoje", hoje],
    staleTime: 3600_000,
    queryFn: async () => {
      const { data } = await supabase.from("pacientes").select("data_nascimento").eq("ativo", true).not("data_nascimento", "is", null).limit(10000);
      return (data ?? []).filter((p) => String(p.data_nascimento).slice(5, 10) === hoje.slice(5)).length;
    },
  });
}
