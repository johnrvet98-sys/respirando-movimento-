import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePacientesLista } from "@/lib/queries";
import { errMsg, formatPhone, normalizePhoneBR } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Sel = { id: string; nome: string };

/** Busca paciente por nome/telefone ou cadastra um novo rapidamente. */
export function PacientePicker({ value, onChange, permitirCadastro = true, buscaInicial = "" }: { value: Sel | null; onChange: (p: Sel | null) => void; permitirCadastro?: boolean; buscaInicial?: string }) {
  const [busca, setBusca] = useState(buscaInicial);
  const [novo, setNovo] = useState(false);
  const [nome, setNome] = useState("");
  const [tel, setTel] = useState("");
  const qc = useQueryClient();
  const { data = [] } = usePacientesLista(busca);

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
        <span className="font-medium">{value.nome}</span>
        <button type="button" className="text-xs text-primary hover:underline" onClick={() => onChange(null)}>
          Trocar
        </button>
      </div>
    );
  }

  if (novo && permitirCadastro) {
    return (
      <div className="space-y-2 rounded-md border p-3">
        <Input placeholder="Nome completo" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Input placeholder="Celular / WhatsApp" value={tel} onChange={(e) => setTel(e.target.value)} />
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            onClick={async () => {
              if (!nome.trim()) return void toast.error("Informe o nome");
              const { data: p, error } = await supabase
                .from("pacientes")
                .insert({ nome: nome.trim(), telefone: tel || null, telefone_e164: normalizePhoneBR(tel) })
                .select("id, nome")
                .single();
              if (error || !p) return void toast.error(errMsg(error));
              void qc.invalidateQueries({ queryKey: ["pacientes"] });
              onChange(p);
            }}
          >
            Cadastrar
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setNovo(false)}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <Input aria-label="Buscar paciente" placeholder="Buscar paciente por nome ou telefone…" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <div className="max-h-44 overflow-y-auto rounded-md border">
        {data.slice(0, 30).map((p) => (
          <button
            key={p.id}
            type="button"
            className="flex w-full items-center justify-between px-3 py-1.5 text-left text-sm hover:bg-muted"
            onClick={() => onChange({ id: p.id, nome: p.nome })}
          >
            <span>{p.nome}{p.apelido && <span className="ml-1 text-muted-foreground">({p.apelido})</span>}</span>
            <span className="text-xs text-muted-foreground">{formatPhone(p.telefone_e164 ?? p.telefone)}</span>
          </button>
        ))}
        {data.length === 0 && <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum paciente encontrado.</div>}
      </div>
      {permitirCadastro && <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => { setNovo(true); setNome(busca); }}>
        + Cadastrar novo paciente
      </button>}
    </div>
  );
}
