type Leitura = {
  id: string;
  data: string;
  rotuloData: string;
  valor: string;
  observacoes?: string;
};

export function LeiturasMedidas({ rotulo, leituras }: { rotulo: string; leituras: Leitura[] }) {
  return (
    <ul aria-label={rotulo} className="divide-y">
      {leituras.map((leitura) => (
        <li key={leitura.id} className="space-y-1 px-3 py-2 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <time dateTime={leitura.data} className="text-muted-foreground">{leitura.rotuloData}</time>
            <span className="font-medium tabular-nums">{leitura.valor}</span>
          </div>
          {leitura.observacoes && (
            <p className="whitespace-pre-wrap break-words">{leitura.observacoes}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
