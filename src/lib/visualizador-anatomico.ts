import {
  ACESFilmicToneMapping, AnimationMixer, DirectionalLight, Group, HemisphereLight,
  LoadingManager, LoopOnce, Mesh, PerspectiveCamera, Scene, SRGBColorSpace,
  Texture, Vector3, WebGLRenderer,
  type AnimationAction, type Material, type Object3D,
} from "three";
import { enquadrarPonto } from "@/lib/enquadramento-anatomico";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const caminhoModelo = "/modelos/corpo-texturizado-v1.glb";
const centroModelo = { x: 0, y: 0.84 };
const limiteModelo = 14 * 1024 * 1024;
const quantidadePontos = 32;

type Projecao = { x: number; y: number; profundidade: number };
type Vista = { angulo: number; zoom: number; alvo: number | null };

export type VisualizadorAnatomico = {
  desenhar: (vista: Vista) => void;
  projetarPonto: (indice: number) => Projecao | null;
  descartar: () => void;
};

type Opcoes = {
  signal: AbortSignal;
  aoDesenhar?: () => void;
  aoPerderContexto?: () => void;
};

function liberarModelo(modelo: Object3D) {
  const materiais = new Set<Material>();
  const texturas = new Set<Texture>();
  modelo.traverse((item) => {
    if (!(item instanceof Mesh)) return;

    item.geometry.dispose();
    for (const material of Array.isArray(item.material) ? item.material : [item.material]) {
      materiais.add(material);
      for (const valor of Object.values(material)) {
        if (valor instanceof Texture) texturas.add(valor);
      }
    }
  });
  for (const textura of texturas) {
    const origem = textura.image;
    if (typeof ImageBitmap !== "undefined" && origem instanceof ImageBitmap) origem.close();
    textura.dispose();
  }
  for (const material of materiais) material.dispose();
}

export async function carregarVisualizadorAnatomico(
  canvas: HTMLCanvasElement,
  { signal, aoDesenhar, aoPerderContexto }: Opcoes,
): Promise<VisualizadorAnatomico> {
  signal.throwIfAborted();
  const contexto = canvas.getContext("webgl2", {
    alpha: true, antialias: true, depth: true, stencil: false, powerPreference: "default",
  });
  if (!contexto) throw new Error("WebGL 2 indisponível");
  const gl = contexto;
  const render = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  render.outputColorSpace = SRGBColorSpace;
  render.toneMapping = ACESFilmicToneMapping;
  render.toneMappingExposure = 1.12;
  render.setClearColor(0x000000, 0);
  const gerenciador = new LoadingManager();
  gerenciador.setURLModifier((url) => {
    if (url.startsWith("blob:") || url.startsWith("data:")) return url;
    throw new Error("O modelo deve conter seus próprios recursos");
  });

  const gltf = await (async () => {
    try {
      const resposta = await fetch(caminhoModelo, { signal });
      if (!resposta.ok || Number(resposta.headers.get("content-length")) > limiteModelo) {
        throw new Error("Modelo 3D indisponível");
      }
      const bytes = await resposta.arrayBuffer();
      if (bytes.byteLength > limiteModelo) throw new Error("Modelo 3D acima do tamanho suportado");
      signal.throwIfAborted();
      const resultado = await new GLTFLoader(gerenciador).parseAsync(bytes, "");
      if (signal.aborted) {
        liberarModelo(resultado.scene);
        signal.throwIfAborted();
      }
      if (gl.isContextLost()) {
        liberarModelo(resultado.scene);
        throw new Error("Contexto WebGL indisponível");
      }
      return resultado;
    } catch (error) {
      render.dispose();
      if (!gl.isContextLost()) render.forceContextLoss();
      throw error;
    }
  })();

  const cena = new Scene();
  const personagem = new Group();
  personagem.add(gltf.scene);
  cena.add(personagem);
  cena.add(new HemisphereLight(0xeef7ff, 0x9eabb0, 1.73));
  const luzPrincipal = new DirectionalLight(0xfff3e6, 2.45);
  luzPrincipal.position.set(-2.8, 3.7, 3.2);
  cena.add(luzPrincipal);
  const preenchimento = new DirectionalLight(0xe5f3ff, 0.88);
  preenchimento.position.set(2.8, 1.8, 1.65);
  cena.add(preenchimento);
  const contorno = new DirectionalLight(0xf0f7ff, 0.75);
  contorno.position.set(1.2, 2.2, -2.3);
  cena.add(contorno);

  const camera = new PerspectiveCamera(34, 360 / 470, 0.05, 20);
  const mixer = new AnimationMixer(gltf.scene);
  const clips = new Map(gltf.animations.map((clip) => [clip.name, clip]));
  const pontos = Array.from({ length: quantidadePontos }, (_, i) => gltf.scene.getObjectByName(`ponto_${i}`));
  const ponto = new Vector3();
  const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
  let ativa: AnimationAction | undefined;
  let ultimoAlvo: number | null | undefined;
  let vistaAtual: Vista = { angulo: 0, zoom: 1, alvo: null };
  let ultimoQuadro = 0;
  let quadro = 0;
  let parado = false;

  function projetar(posicao: Vector3): Projecao | null {
    posicao.project(camera);
    if (![posicao.x, posicao.y, posicao.z].every(Number.isFinite) || Math.abs(posicao.z) > 1) return null;
    return { x: (posicao.x + 1) / 2, y: (1 - posicao.y) / 2, profundidade: -posicao.z };
  }

  function posar(alvo: number | null) {
    if (ultimoAlvo === alvo) return;
    ultimoAlvo = alvo;
    ativa?.stop();
    const clip = (alvo === null ? undefined : clips.get(`regiao:${alvo}`)) ?? clips.get("repouso");
    if (!clip) {
      ativa = undefined;
      return;
    }
    ativa = mixer.clipAction(clip).reset().setLoop(LoopOnce, 1);
    ativa.clampWhenFinished = true;
    ativa.play();
    if (reduzido.matches) {
      ativa.time = clip.duration;
      mixer.update(0);
      ativa.paused = true;
    }
  }

  function renderizar(agora: number) {
    quadro = 0;
    if (parado) return;
    const delta = ultimoQuadro > 0 ? Math.min(0.05, (agora - ultimoQuadro) / 1000) : 0;
    ultimoQuadro = agora;
    const { angulo, zoom, alvo } = vistaAtual;
    personagem.rotation.y = angulo;
    mixer.update(delta);
    personagem.updateMatrixWorld(true);
    const marcador = alvo === null ? undefined : pontos[alvo];
    const foco = enquadrarPonto(zoom, centroModelo, marcador?.getWorldPosition(ponto));
    camera.zoom = zoom;
    camera.position.set(foco.x, foco.y, 3.1);
    camera.lookAt(foco.x, foco.y, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    render.render(cena, camera);
    aoDesenhar?.();
    if (ativa?.isRunning()) agendarQuadro();
  }

  function agendarQuadro() {
    if (!quadro && !parado) quadro = requestAnimationFrame(renderizar);
  }

  function redimensionar() {
    const largura = Math.max(1, canvas.clientWidth || 360);
    const altura = Math.max(1, canvas.clientHeight || 470);
    camera.aspect = largura / altura;
    render.setSize(largura, altura, false);
    agendarQuadro();
  }

  function perderContexto(event: Event) {
    event.preventDefault();
    descartar();
    aoPerderContexto?.();
  }

  function descartar() {
    if (parado) return;
    parado = true;
    cancelAnimationFrame(quadro);
    observador?.disconnect();
    window.removeEventListener("resize", redimensionar);
    signal.removeEventListener("abort", descartar);
    canvas.removeEventListener("webglcontextlost", perderContexto);
    mixer.stopAllAction();
    mixer.uncacheRoot(gltf.scene);
    liberarModelo(gltf.scene);
    render.dispose();
    if (!gl.isContextLost()) render.forceContextLoss();
  }

  const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(redimensionar);
  observador?.observe(canvas);
  if (!observador) window.addEventListener("resize", redimensionar);
  canvas.addEventListener("webglcontextlost", perderContexto);
  signal.addEventListener("abort", descartar, { once: true });
  try {
    redimensionar();
    cancelAnimationFrame(quadro);
    renderizar(performance.now());
  } catch (error) {
    descartar();
    throw error;
  }

  return {
    desenhar(vista) {
      if (parado) return;
      vistaAtual = vista;
      posar(vista.alvo);
      agendarQuadro();
    },
    projetarPonto(indice) {
      const marcador = pontos[indice];
      return marcador ? projetar(marcador.getWorldPosition(ponto)) : null;
    },
    descartar,
  };
}
