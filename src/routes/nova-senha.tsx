import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/nova-senha")({ ssr: false, component: NovaSenha });

function NovaSenha() {
  const [senha, setSenha] = useState("");
  const navigate = useNavigate();
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) return void toast.error(error.message);
    toast.success("Senha alterada.");
    void navigate({ to: "/" });
  }
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={salvar} className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-8 shadow-card">
        <h1 className="text-lg font-semibold">Definir nova senha</h1>
        <Input type="password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Nova senha (mín. 8)" required />
        <Button type="submit" className="w-full">Salvar</Button>
      </form>
    </div>
  );
}
