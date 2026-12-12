import { BookOpen } from "lucide-react";
import { Card } from "@/components/kit";

const referencias = [
  {
    titulo: "Lombalgia aguda e crônica",
    fonte: "George et al. · JOSPT · 2021",
    href: "https://doi.org/10.2519/jospt.2021.0304",
    nota: "Pontos para revisão da equipe: exercício e educação ativa, com atenção às atividades relevantes para a pessoa.",
  },
  {
    titulo: "Manguito rotador e retorno ao trabalho",
    fonte: "Lafrance et al. · JOSPT · 2022",
    href: "https://doi.org/10.2519/jospt.2022.11306",
    nota: "Pontos para revisão da equipe: demandas do trabalho, metas combinadas, adaptações e reavaliação periódica. As recomendações ocupacionais foram elaboradas no contexto do Québec.",
  },
  {
    titulo: "Tendinopatia do manguito rotador",
    fonte: "Desmeules et al. · JOSPT · 2025",
    href: "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    nota: "Leitura complementar específica para tendinopatia em adultos, com foco em avaliação, reabilitação e retorno à função.",
  },
  {
    titulo: "Lombalgia primária crônica",
    fonte: "Organização Mundial da Saúde · 2023",
    href: "https://www.who.int/publications/i/item/9789240081789",
    nota: "Leitura complementar sobre cuidado não cirúrgico de adultos na atenção primária e comunitária.",
  },
];

export function ReferenciasClinicas() {
  return (
    <Card>
      <h2 className="flex items-center gap-2 font-semibold">
        <BookOpen aria-hidden="true" className="size-4 text-primary" /> Referências para revisão clínica
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Notas de leitura em rascunho para a equipe.</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {referencias.map(({ titulo, fonte, href, nota }) => (
          <li key={href} className="space-y-1 rounded-lg border p-3">
            <a href={href} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
              {titulo}
            </a>
            <p className="text-xs text-muted-foreground">{fonte}</p>
            <p className="text-sm">{nota}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
