import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Route as LoginRoute } from "@/routes/login";
import { Route as SenhaRoute } from "@/routes/nova-senha";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<typeof import("@tanstack/react-router")>(),
  useNavigate: () => mocks.navigate,
  Link: ({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) => (
    <a href={to} className={className}>{children}</a>
  ),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: mocks } }));
vi.mock("@/lib/session", () => ({ useMe: () => ({ loading: false, session: null }) }));

const Login = LoginRoute.options.component!;
const NovaSenha = SenhaRoute.options.component!;

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("aceita a senha de um cadastro antigo e impede dois pedidos de login simultâneos", async () => {
  let responder!: (resultado: unknown) => void;
  mocks.signInWithPassword.mockReturnValue(new Promise((resolve) => { responder = resolve; }));
  render(<Login />);
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "teste@example.com" } });
  const senha = screen.getByLabelText("Senha");
  expect(senha).not.toHaveAttribute("minlength");
  fireEvent.change(senha, { target: { value: "antiga" } });
  fireEvent.click(screen.getByRole("button", { name: "Mostrar senha" }));
  expect(senha).toHaveAttribute("type", "text");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar senha" }));
  expect(senha).toHaveAttribute("type", "password");

  const form = screen.getByRole("button", { name: "Entrar" }).closest("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(mocks.signInWithPassword).toHaveBeenCalledExactlyOnceWith({ email: "teste@example.com", password: "antiga" });
  expect(screen.getByRole("button", { name: "Esqueci a senha" })).toBeDisabled();
  await act(async () => responder({ error: { code: "invalid_credentials" } }));
  expect(screen.getByRole("alert")).toHaveTextContent("E-mail ou senha incorretos.");
  expect(screen.queryByRole("button", { name: "Reenviar confirmação" })).not.toBeInTheDocument();
});

it("mantém a confirmação de recuperação visível e limpa a senha anterior do campo", async () => {
  mocks.resetPasswordForEmail.mockResolvedValue({ error: null });
  render(<Login />);
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "teste@example.com" } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "senha de teste" } });
  fireEvent.click(screen.getByRole("button", { name: "Esqueci a senha" }));
  fireEvent.click(screen.getByRole("button", { name: "Enviar link" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Enviamos um link");
  expect(screen.getByLabelText("Senha")).toHaveValue("");
});

it("explica como recuperar o acesso quando o link de redefinição perdeu a sessão", async () => {
  mocks.updateUser.mockResolvedValue({ error: { name: "AuthSessionMissingError" } });
  render(<NovaSenha />);
  fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "senha-de-teste" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Volte ao login para pedir outro link.");
  expect(screen.getByRole("link", { name: "Voltar para o login" })).toHaveAttribute("href", "/login");
  expect(mocks.navigate).not.toHaveBeenCalled();
});
