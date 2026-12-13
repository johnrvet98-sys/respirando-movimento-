import { useCallback, useId, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Crosshair, RotateCcw, Scan } from "lucide-react";
import { toast } from "sonner";
import { Card, Empty, Field, NativeSelect } from "@/components/kit";
import { PersonagemCorporal } from "@/components/PersonagemCorporal";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { zoomMaximoAnatomico } from "@/lib/enquadramento-anatomico";
import { fmtDateTime } from "@/lib/format";
import { pontosCorporais, pontosVisiveis, type PontoCorporal, type VistaCorporal } from "@/lib/mapa-corporal";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";

const vistas3d = [
  { rotulo: "Anterior", graus: 0 },
  { rotulo: "3/4 direita", graus: 45 },
  { rotulo: "Lateral direita", graus: 90 },
  { rotulo: "Posterior", graus: 180 },
  { rotulo: "3/4 esquerda", graus: 315 },
  { rotulo: "Lateral esquerda", graus: 270 },
];
const tituloMapa = "Mapa corporal de sintomas";
const porPagina = 5;

export function MapaCorporal({ pacienteId }: { pacienteId: string }) {
  const me = useMe();
  const qc = useQueryClient();
  const descricaoId = useId();
  const [modo, setModo] = useState<"3d" | "2d">("3d");
  const [vista, setVista] = useState<VistaCorporal>("Anterior");
  const [angulo, setAngulo] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [falhou, setFalhou] = useState(false);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [dor, setDor] = useState("");
  const [sintomas, setSintomas] = useState("");
  const [busy, setBusy] = useState(false);
  const [consultar, setConsultar] = useState(false);
  const [pagina, setPagina] = useState(0);
  const historico = useQuery({
    queryKey: ["assistente-registros", pacienteId, "mapa-corporal", pagina],
    enabled: me.isClinico && consultar,
    queryFn: () => unwrap(supabase.from("assistente_registros")
      .select("id, dados, created_at")
      .eq("paciente_id", pacienteId)
      .eq("categoria", "Mapa anatômico")
      .eq("titulo", tituloMapa)
      .order("created_at", { ascending: false })
      .order("id")
      .range(pagina * porPagina, (pagina + 1) * porPagina)),
  });

  const indisponivel = useCallback(() => {
    setFalhou(true);
    setModo("2d");
  }, []);
  const selecionaveis = modo === "3d"
    ? pontosVisiveis(angulo * Math.PI / 180)
    : pontosCorporais.filter((ponto) => ponto.vista === vista);
  const ultimaRegiao = selecionados.at(-1);
  const alvo = selecionaveis.find((ponto) => ponto.nome === ultimaRegiao);
  const registros = historico.data?.slice(0, porPagina) ?? [];

  function alternar(nome: string) {
    if (busy) return;
    setSelecionados((locais) => locais.includes(nome)
      ? locais.filter((local) => local !== nome)
      : [...locais, nome]);
    if (selecionados.includes(nome) || selecionaveis.some((ponto) => ponto.nome === nome)) return;
    const ponto = pontosCorporais.find((item) => item.nome === nome);
    if (!ponto) return;
    if (modo === "3d") setAngulo(ponto.vista === "Anterior" ? 0 : 180);
    else setVista(ponto.vista);
  }

  function enquadrarRegiao() {
    const ponto = pontosCorporais.find(({ nome }) => nome === ultimaRegiao);
    if (!ponto) return;
    if (!alvo) setAngulo(ponto.vista === "Anterior" ? 0 : 180);
    setZoom(zoomMaximoAnatomico);
  }

  function trocarModo(proximo: "2d" | "3d") {
    setModo(proximo);
    if (proximo === modo) return;
    if (proximo === "2d") setVista(Math.cos(angulo * Math.PI / 180) < -0.05 ? "Posterior" : "Anterior");
    else setAngulo(vista === "Posterior" ? 180 : 0);
  }

  async function salvar() {
    if (busy || !me.isClinico || selecionados.length === 0 || dor === "" || !sintomas.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("assistente_registros").insert({
        paciente_id: pacienteId,
        categoria: "Mapa anatômico",
        titulo: tituloMapa,
        dados: {
          Locais: selecionados.join("\n"),
          "Intensidade global (0–10)": dor,
          Sintomas: sintomas.trim(),
        },
      });
      if (error) throw error;
      setSelecionados([]);
      setDor("");
      setSintomas("");
      setPagina(0);
      await qc.invalidateQueries({ queryKey: ["assistente-registros", pacienteId] });
      toast.success("Mapa registrado.");
    } catch {
      toast.error("Não foi possível salvar o mapa.");
    } finally {
      setBusy(false);
    }
  }

  if (!me.isClinico) return null;

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <Crosshair aria-hidden="true" className="size-4 text-primary" /> Mapa corporal interativo
        </h2>
        <p id={descricaoId} className="mt-2 text-sm text-muted-foreground">
          Localize os sintomas na figura. A lateralidade se refere ao paciente.
        </p>
      </div>

      <div role="group" aria-label="Tipo de visualização" className="flex flex-wrap gap-2">
        {!falhou && (
          <Button type="button" variant={modo === "3d" ? "default" : "outline"} aria-pressed={modo === "3d"} onClick={() => trocarModo("3d")}>
            <Box aria-hidden="true" /> Figura 3D
          </Button>
        )}
        <Button type="button" variant={modo === "2d" ? "default" : "outline"} aria-pressed={modo === "2d"} onClick={() => trocarModo("2d")}>
          Mapa 2D
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3" aria-describedby={descricaoId}>
          {modo === "3d" ? (
            <>
              <div role="group" aria-label="Vistas da figura 3D" className="mx-auto grid max-w-sm grid-cols-2 gap-2 min-[420px]:grid-cols-3">
                {vistas3d.map(({ rotulo, graus }) => (
                  <Button type="button" key={graus} variant={angulo === graus ? "default" : "outline"} size="sm" aria-pressed={angulo === graus} onClick={() => setAngulo(graus)}>
                    {rotulo}
                  </Button>
                ))}
              </div>
              <PersonagemCorporal
                angulo={angulo}
                zoom={zoom}
                alvo={alvo}
                selecionados={selecionados}
                desabilitado={busy}
                onSelecionar={alternar}
                onIndisponivel={indisponivel}
                onGirar={setAngulo}
              />
              <div className="mx-auto grid max-w-sm grid-cols-2 gap-x-4 gap-y-3">
                <Field label={`Rotação · ${angulo}°`}>
                  <input type="range" min="0" max="359" value={angulo} onChange={(event) => setAngulo(Number(event.target.value))} className="block w-full accent-primary" />
                </Field>
                <Field label={`Zoom · ${Math.round(zoom * 100)}%`}>
                  <input type="range" min="0.8" max={zoomMaximoAnatomico} step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="block w-full accent-primary" />
                </Field>
                <div className="col-span-2 flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => {
                    setAngulo(0);
                    setZoom(1);
                  }}>
                    <RotateCcw aria-hidden="true" /> Repor vista
                  </Button>
                  {ultimaRegiao && (
                    <Button type="button" size="sm" variant="outline" disabled={Boolean(alvo) && zoom === zoomMaximoAnatomico} onClick={enquadrarRegiao}>
                      <Scan aria-hidden="true" /> Enquadrar região
                    </Button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div role="group" aria-label="Vistas do mapa 2D" className="flex gap-2">
                {(["Anterior", "Posterior"] as const).map((opcao) => (
                  <Button type="button" key={opcao} size="sm" variant={vista === opcao ? "default" : "outline"} aria-pressed={vista === opcao} onClick={() => setVista(opcao)}>
                    {opcao}
                  </Button>
                ))}
              </div>
              <MapaPlano vista={vista} pontos={selecionaveis} selecionados={selecionados} busy={busy} alternar={alternar} />
            </>
          )}
        </div>

        <div className="space-y-4 rounded-xl border bg-muted/25 p-4">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Regiões selecionadas</h3>
            <p className="text-xs text-muted-foreground" role="status">
              {selecionados.length === 0 ? "Selecione um ou mais pontos na figura ou na lista." : `${selecionados.length} ${selecionados.length === 1 ? "região selecionada" : "regiões selecionadas"}`}
            </p>
            {selecionados.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {selecionados.map((nome) => (
                  <li key={nome}>
                    <Button type="button" disabled={busy} size="sm" variant="outline" className="h-auto whitespace-normal" aria-label={`Remover ${nome}`} onClick={() => alternar(nome)}>
                      {nome} <span aria-hidden="true">×</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <details className="rounded-lg border bg-background p-3">
              <summary className="cursor-pointer text-sm font-medium">Selecionar por lista</summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(["Anterior", "Posterior"] as const).map((lado) => (
                  <fieldset key={lado} className="space-y-2 border-none px-0">
                    <legend className="text-xs font-semibold text-muted-foreground">{lado}</legend>
                    {pontosCorporais.filter((ponto) => ponto.vista === lado).map((ponto) => (
                      <label key={ponto.nome} className="flex items-start gap-2 text-sm">
                        <input type="checkbox" className="mt-1 accent-primary" disabled={busy} checked={selecionados.includes(ponto.nome)} onChange={() => alternar(ponto.nome)} />
                        {ponto.regiao} · {ponto.lateralidade}
                      </label>
                    ))}
                  </fieldset>
                ))}
              </div>
            </details>
          </div>

          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
            <Field label="Intensidade global da dor (0–10)">
              <NativeSelect required disabled={busy} value={dor} onChange={(event) => setDor(event.target.value)}>
                <option value="">Selecione</option>
                {Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>{i}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Características, localização detalhada e observações">
              <Textarea required disabled={busy} value={sintomas} onChange={(event) => setSintomas(event.target.value)} />
            </Field>
            <Button type="submit" disabled={busy || !selecionados.length || dor === "" || !sintomas.trim()}>
              {busy ? "Salvando…" : "Salvar mapa no prontuário"}
            </Button>
          </form>
        </div>
      </div>
      <details className="rounded-lg border p-3" onToggle={(event) => setConsultar(event.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-semibold">Histórico do mapa corporal</summary>
        {consultar && (
          <div className="mt-3 space-y-3">
            {historico.isPending ? <p role="status" className="text-sm text-muted-foreground">Carregando mapas…</p>
              : historico.isError ? <Empty>Não foi possível carregar os mapas.</Empty>
              : !registros.length ? <Empty>Nenhum mapa registrado nesta página.</Empty>
              : registros.map((registro) => (
                <article key={registro.id} className="rounded-lg bg-muted/50 p-3 text-sm">
                  <p className="font-semibold"><time dateTime={registro.created_at}>{fmtDateTime(registro.created_at)}</time></p>
                  <dl className="mt-2 space-y-2">
                    {Object.entries((registro.dados ?? {}) as Record<string, string>).map(([campo, valor]) => (
                      <div key={campo}>
                        <dt className="text-xs text-muted-foreground">{campo}</dt>
                        <dd className="whitespace-pre-wrap">{String(valor)}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            {(pagina > 0 || (historico.data?.length ?? 0) > porPagina) && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={pagina === 0 || historico.isFetching} onClick={() => setPagina((atual) => atual - 1)}>Anterior</Button>
                <Button type="button" variant="outline" size="sm" disabled={(historico.data?.length ?? 0) <= porPagina || historico.isFetching} onClick={() => setPagina((atual) => atual + 1)}>Próxima</Button>
              </div>
            )}
          </div>
        )}
      </details>
    </Card>
  );
}

function MapaPlano({
  vista, pontos, selecionados, busy, alternar,
}: {
  vista: VistaCorporal;
  pontos: PontoCorporal[];
  selecionados: string[];
  busy: boolean;
  alternar: (nome: string) => void;
}) {
  return (
    <svg viewBox="0 0 200 355" className="mx-auto w-full max-w-56 text-rm-gray" aria-label={`Vista ${vista}`}>
      <g fill="currentColor" opacity=".18" stroke="currentColor" strokeWidth="2">
        <ellipse cx="100" cy="29" rx="22" ry="25" />
        <path d="M89 52 H111 L115 70 Q145 70 151 91 L174 186 L158 191 L133 115 L129 178 L132 220 L140 331 L115 331 L100 224 L85 331 L60 331 L68 220 L71 178 L67 115 L42 191 L26 186 L49 91 Q55 70 85 70 Z" />
      </g>
      {pontos.map((ponto) => (
        <circle
          key={ponto.nome}
          cx={ponto.x}
          cy={ponto.y}
          r="9"
          fill={selecionados.includes(ponto.nome) ? "var(--destructive)" : "var(--primary)"}
          stroke="white"
          strokeWidth="2"
          role="button"
          aria-label={ponto.nome}
          aria-pressed={selecionados.includes(ponto.nome)}
          aria-disabled={busy}
          tabIndex={busy ? -1 : 0}
          onClick={() => alternar(ponto.nome)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              alternar(ponto.nome);
            }
          }}
          className="cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
        />
      ))}
    </svg>
  );
}
