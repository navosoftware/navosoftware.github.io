// Peça 3D interativa com vista explodida (site da Navo).
// No computador é baixado quando a seção 3D chega perto da tela; no celular, só quando a pessoa toca em "Ver em 3D" ou na
// barrinha (veja o script no fim do index.html).
// O GLB traz cada peça como um nó com extras: "explodir" = [x, y, z] em metros nos eixos do Blender (Z para cima),
// "ordem" = inteiro (a menor sai primeiro; a mesma ordem sai junto) e, opcional, "nome" para a etiqueta.
// Dá para trocar de modelo (trocar(url)): o renderer, a cena e os controles são os mesmos; cada GLB só é baixado
// quando é escolhido e fica guardado para a próxima troca.
// O modelo inteiro é leve. A peça selecionada aparece na janela em alta qualidade (HD), se houver o arquivo dela em
// modelos/pecas-hd/<modelo>/ (veja "Peça em alta qualidade"); enquanto baixa, ou se falhar, fica a versão leve.
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, DirectionalLight, Mesh, PlaneGeometry, ShadowMaterial,
  Box3, Sphere, Vector2, Vector3, Raycaster, ACESFilmicToneMapping, SRGBColorSpace, PCFShadowMap,
  GLTFLoader, OrbitControls, RoomEnvironment, MeshoptDecoder,
} from './vendor/three/three.min.js';

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dedo = matchMedia('(pointer: coarse)').matches;
const doBlender = (v) => new Vector3(+v[0] || 0, +v[2] || 0, -(+v[1] || 0)); // Blender (Z para cima) -> glTF (Y para cima)
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SOBREPOE = 0.45;      // quanto cada grupo começa antes do anterior terminar
const DURACAO = 2200;       // ms para desmontar tudo de uma vez (alternar)
const SEGUE = 0.05;         // s: quanto a peça demora para alcançar a barrinha (deixa o arrasto fluido)
const DIRECAO = new Vector3(1.25, 0.62, 1.05).normalize(); // de onde a câmera olha no começo
const AMOSTRAS = 20;        // pontos da desmontagem em que a caixa da peça é medida
const LUPA_PASSO = 0.3;     // um toque na lupa: ~26% de zoom
const LUPA_VEL = 1.4;       // segurando a lupa: zoom contínuo (log da distância por segundo)
const AFASTA_MAX = 1.6;    // a lupa − e a rodinha afastam no máximo 1,6 vez o enquadramento da peça
const MINI_ZOOM = [0.3, 1.6]; // limites do zoom na janela da peça (1 = a peça inteira com folga)
// Lupa com + ou − dentro (SVG próprio)
const lupa = (mais) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.8"/><path d="m15.6 15.6 5 5"/><path d="M7.6 10.5h5.8"/>${mais ? '<path d="M10.5 7.6v5.8"/>' : ''}</svg>`;
const botoesLupa = (classe) => `<button type="button" class="${classe}" data-zoom="mais" aria-label="Aproximar">${lupa(true)}</button>`
  + `<button type="button" class="${classe}" data-zoom="menos" aria-label="Afastar">${lupa(false)}</button>`;

export async function montar(el, aoProgresso) {
  const palco = el.querySelector('.peca-3d-palco');
  const btnVer = el.querySelector('[data-ver-3d]');
  const btnFechar = el.querySelector('[data-fechar-3d]');
  const faixa = el.querySelector('[data-explosao]');
  const etiqueta = el.querySelector('.peca-3d-etiqueta');
  const dica = el.querySelector('.peca-3d-dica');

  // ---------- Renderizador, cena e luz ----------
  const canvas = document.createElement('canvas');
  canvas.className = 'peca-3d-canvas';
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }); // sem WebGL, lança erro e fica a capa
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const cena = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const camera = new PerspectiveCamera(30, 1, 0.01, 100);

  let quadro = 0, ultimo = performance.now(), visivel = true, sujo = true, desenhados = 0; // laço de desenho (veja "Laço de desenho")

  // Chão com sombra suave e luz principal (tamanho e posição acompanham o modelo, em usarKit)
  const chao = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.2 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);
  const sol = new DirectionalLight(0xffffff, 1.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.radius = 5;
  sol.shadow.bias = -0.0004;
  cena.add(sol, sol.target);

  // ---------- Modelos ----------
  // kit = um GLB pronto para usar: modelo, peças, ordem da explosão e as caixas medidas na desmontagem.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const kits = new Map(); // url -> Promise<kit>
  const baixando = new Map(); // url -> AbortController (só enquanto o GLB está baixando)
  let kit = null, modelo = null, t = 0;
  function posicionarKit(k, v) {
    for (const p of k.moveis) {
      const q = suave(limitar((v - p.userData.comeco) / k.passo));
      p.position.lerpVectors(p.userData.ini, p.userData.fim, q);
    }
    k.modelo.updateMatrixWorld(true);
  }
  const posicionar = (v) => posicionarKit(kit, v);
  const cantos = (c) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new Vector3(i & 1 ? c.max.x : c.min.x, i & 2 ? c.max.y : c.min.y, i & 4 ? c.max.z : c.min.z));
  // Baixa o GLB com fetch para poder cancelar (a pessoa trocou de peça no meio) e mostrar o progresso.
  async function baixar(url, progresso, sinal) {
    const r = await fetch(url, { signal: sinal });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    const total = +r.headers.get('Content-Length') || 0;
    if (!r.body || !total || !progresso) return r.arrayBuffer();
    const leitor = r.body.getReader(), partes = [];
    let n = 0;
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      partes.push(value); n += value.length;
      progresso(Math.min(n / total, 1)); // com gzip o total vem menor que o baixado
    }
    const tudo = new Uint8Array(n);
    let i = 0;
    for (const p of partes) { tudo.set(p, i); i += p.length; }
    return tudo.buffer;
  }
  async function carregarKit(url, progresso) {
    const ctl = new AbortController();
    baixando.set(url, ctl);
    let dados;
    try { dados = await baixar(url, progresso, ctl.signal); } finally { baixando.delete(url); }
    const gltf = await loader.parseAsync(dados, url.slice(0, url.lastIndexOf('/') + 1));
    const m = gltf.scene;
    m.updateMatrixWorld(true);
    // Peças: nós com "explodir". O deslocamento vem no espaço do mundo e vira espaço local do pai.
    const pecas = [];
    const nos = gltf.parser.json.nodes || [];
    m.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone();
        const u = o.material.userData;
        u.op0 = o.material.opacity; u.transp0 = o.material.transparent; u.dw0 = o.material.depthWrite;
      }
      const ex = o.userData.explodir;
      if (Array.isArray(ex) && ex.length === 3) pecas.push(o);
    });
    for (const p of pecas) {
      const destino = p.getWorldPosition(new Vector3()).add(doBlender(p.userData.explodir));
      p.userData.ini = p.position.clone();
      p.userData.fim = p.parent.worldToLocal(destino);
      p.userData.rotulo = String(p.userData.nome || p.userData.name || p.name || 'Peça');
      const a = gltf.parser.associations.get(p); // nome do nó como está no arquivo (o three tira pontos e espaços de p.name)
      p.userData.no = a && a.nodes !== undefined && nos[a.nodes] ? nos[a.nodes].name : p.name;
      p.userData.mats = [];
      p.traverse((x) => { if (x.isMesh) p.userData.mats.push(x.material); });
    }
    const moveis = pecas.filter((p) => p.userData.ini.distanceToSquared(p.userData.fim) > 1e-10);
    const ordens = [...new Set(moveis.map((p) => Number(p.userData.ordem) || 0))].sort((a, b) => a - b);
    const passo = 1 / (1 + (ordens.length - 1) * (1 - SOBREPOE));
    for (const p of moveis) p.userData.comeco = ordens.indexOf(Number(p.userData.ordem) || 0) * (1 - SOBREPOE) * passo;
    const k = { url, modelo: m, pecas, moveis, passo };
    // Enquadramento: a caixa real da peça é medida em AMOSTRAS pontos da desmontagem (os grupos saem em tempos
    // diferentes, então a meio caminho a caixa não é a média de montada e desmontada). A câmera recua junto.
    const caixas = [];
    for (let i = 0; i <= AMOSTRAS; i++) { posicionarKit(k, i / AMOSTRAS); caixas.push(new Box3().setFromObject(m)); }
    posicionarKit(k, 0);
    k.caixa0 = caixas[0]; k.caixa1 = caixas[AMOSTRAS];
    k.esfera0 = k.caixa0.getBoundingSphere(new Sphere()); k.esfera1 = k.caixa1.getBoundingSphere(new Sphere());
    k.raio = Math.max(k.esfera0.radius, k.esfera1.radius);
    k.cantosAmostra = caixas.map(cantos);
    k.tipos = [...new Set(pecas.map((p) => p.userData.rotulo))];
    return k;
  }
  function obterKit(url, progresso) {
    if (!kits.has(url)) {
      const pr = carregarKit(url, progresso);
      kits.set(url, pr);
      pr.catch(() => kits.delete(url)); // se falhar, a próxima escolha tenta de novo
    }
    return kits.get(url);
  }
  // a pessoa escolheu outra peça: para de baixar as que ainda estavam baixando
  function cancelarOutros(url) { for (const [u, ctl] of baixando) if (u !== url) ctl.abort(); }
  // Na seleção as outras peças ficam transparentes. Isso troca o programa de desenho do material: para a 1ª seleção
  // não travar, os programas "transparentes" são preparados antes, com cópias dos materiais, sem mexer nos de verdade.
  const aquecidos = new Set(), guardados = [];
  function aquecer(k) {
    if (aquecidos.has(k)) return;
    aquecidos.add(k);
    const temp = new Scene(), vistos = new Set();
    k.modelo.traverse((o) => {
      if (!o.isMesh || vistos.has(o.material)) return;
      vistos.add(o.material);
      const m = o.material.clone();
      m.transparent = true;
      const x = new Mesh(o.geometry, m);
      x.castShadow = x.receiveShadow = true;
      temp.add(x);
    });
    guardados.push(temp); // as cópias ficam vivas: se fossem descartadas, os programas iriam junto
    // compileAsync só com KHR_parallel_shader_compile: sem ela o three avisa no console e compila na hora do mesmo jeito
    if (renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync(temp, camera, cena).catch(() => {});
    else renderer.compile(temp, camera, cena);
  }

  const centro = (v) => new Vector3().lerpVectors(kit.esfera0.center, kit.esfera1.center, v);
  // A peça gira sozinha em volta do eixo vertical: o enquadramento vale para 16 ângulos de giro, não só o inicial.
  const vistas = [];
  for (let a = 0; a < 16; a++) {
    const giro = (a / 16) * Math.PI * 2;
    const frente = DIRECAO.clone().negate().applyAxisAngle(new Vector3(0, 1, 0), giro);
    const lado = new Vector3().crossVectors(frente, new Vector3(0, 1, 0)).normalize();
    vistas.push({ frente, lado, cima: new Vector3().crossVectors(lado, frente) });
  }
  const canto = new Vector3();
  function cantosEm(v, i, meio) { // canto i da caixa da peça no ponto v da desmontagem, relativo a meio = centro(v)
    const x = limitar(v) * AMOSTRAS, a = Math.min(Math.floor(x), AMOSTRAS - 1);
    return canto.lerpVectors(kit.cantosAmostra[a][i], kit.cantosAmostra[a + 1][i], x - a).sub(meio);
  }
  function distancia(v) {
    const tv = Math.tan(camera.fov * Math.PI / 360), th = tv * camera.aspect, meio = centro(v);
    let d = 0;
    for (let i = 0; i < 8; i++) {
      const c = cantosEm(v, i, meio);
      for (const { frente, lado, cima } of vistas) {
        const z = c.dot(frente), y = c.dot(cima);
        // a vista é deslocada 5% para cima (setViewOffset): sobra menos espaço em cima e mais embaixo
        d = Math.max(d, Math.abs(c.dot(lado)) / th - z, (y >= 0 ? y / (tv * 0.9) : -y / (tv * 1.1)) - z);
      }
    }
    return d * 1.12; // 12% de folga em volta
  }
  function raioEm(v) { // distância do centro até o canto mais longe da peça no ponto v
    const meio = centro(v);
    let r = 0;
    for (let i = 0; i < 8; i++) r = Math.max(r, cantosEm(v, i, meio).length());
    return r;
  }
  // Zoom máximo: nunca entra no meio das peças (vale montada e desmontada). perto0 muda só com o tamanho do quadro.
  let perto0 = 0;
  function limitarZoom() {
    controles.minDistance = Math.max(perto0, raioEm(t) * 1.2);
    controles.maxDistance = Math.max(distancia(t) * AFASTA_MAX, controles.minDistance); // longe: no máximo 1,6 vez o enquadramento
  }

  // ---------- Controles de giro e zoom ----------
  // O giro sozinho é nosso (não o autoRotate do OrbitControls): ele continua durante o zoom (rodinha, pinça e lupas) e
  // enquanto a pessoa arrasta, e só pausa quando uma peça está selecionada. O zoom vai na direção do ponteiro ou do
  // centro da pinça e é amortecido: os pedidos de zoom se acumulam e são aplicados aos poucos, quadro a quadro.
  const controles = new OrbitControls(camera, canvas);
  controles.enabled = false;              // só depois de "Ver em 3D"
  controles.enablePan = false;
  controles.enableDamping = !calmo;
  controles.dampingFactor = 0.08;
  controles.rotateSpeed = dedo ? 0.9 : 0.7;
  controles.maxPolarAngle = Math.PI * 0.49; // não passa por baixo do chão
  controles.autoRotate = false;
  controles.zoomToCursor = true;
  const GIRO = (Math.PI * 2 / 60) * 1.6;  // rad/s do giro sozinho
  const ZOOM_SUAVE = 0.09;                // s: amortecimento do zoom
  const DERIVA = 0.6;                     // o zoom no ponteiro tira o centro do giro do meio da peça até 60% do raio
  let velGiro = calmo ? 0 : 1, zoomLog = 0, zoomX = 0, zoomY = 0;
  const zoomOriginal = Object.getPrototypeOf(controles)._updateZoomParameters;
  controles._updateZoomParameters = (x, y) => { zoomX = x; zoomY = y; };
  const pedirZoom = (log) => {
    const d = camera.position.distanceTo(controles.target);
    zoomLog = limitar(zoomLog + log, Math.log(controles.minDistance / d), Math.log(controles.maxDistance / d));
    pedir();
  };
  controles._dollyIn = (s) => pedirZoom(Math.log(s));
  controles._dollyOut = (s) => pedirZoom(-Math.log(s));
  const eixoY = new Vector3(0, 1, 0), aux = new Vector3();
  function girarCamera(ang) {
    aux.copy(camera.position).sub(controles.target).applyAxisAngle(eixoY, ang);
    camera.position.copy(controles.target).add(aux);
  }
  // A câmera nunca entra no meio das peças e o centro do giro não se afasta demais do meio da peça.
  function guardarCamera() {
    const meio = centro(t), r = raioEm(t);
    aux.copy(controles.target).sub(meio);
    const max = r * DERIVA;
    if (aux.length() > max) { const corr = aux.clone().setLength(aux.length() - max).negate(); controles.target.add(corr); camera.position.add(corr); }
    aux.copy(camera.position).sub(meio);
    if (aux.length() < r * 1.2) camera.position.copy(meio).addScaledVector(aux.normalize(), r * 1.2);
  }

  let largura = 1, altura = 1;
  function ajustarTamanho() {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (!w || !h || !kit) return;
    largura = w; altura = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, h * 0.05, w, h); // sobe a peça um pouco para não ficar atrás do botão "Ver em 3D"
    camera.updateProjectionMatrix();
    perto0 = distancia(0) * 0.45;
    limitarZoom();
    medirJanela();
    pedir();
  }

  // Muda a explosão mantendo o ângulo, o zoom e o ponto de zoom que a pessoa escolheu
  // moverFaixa = false quando quem manda é a própria barrinha (não puxa a alça de volta no meio do arrasto)
  function definir(v, moverFaixa = true) {
    v = limitar(v);
    const rel = camera.position.clone().sub(controles.target);
    const zoom = rel.length() / distancia(t);
    const deriva = controles.target.clone().sub(centro(t));
    rel.normalize();
    t = v;
    posicionar(t);
    limitarZoom();
    controles.target.copy(centro(t)).add(deriva);
    camera.position.copy(controles.target).addScaledVector(rel, Math.max(distancia(t) * zoom, controles.minDistance));
    guardarCamera();
    el.dataset.desmonte = Math.round(t * 100); // estado real da peça (usado nos testes)
    if (moverFaixa) mostrarFaixa(Math.round(t * 100));
    pedir();
  }
  function mostrarFaixa(pct) {
    faixa.value = pct;
    faixa.style.setProperty('--pct', `${pct}%`);
    faixa.setAttribute('aria-valuetext', `${pct}% desmontada`);
  }

  // animacao = { gasto, dur, f(k) }: valor da explosão ao longo do tempo. O tempo é contado pelos quadros desenhados
  // (cada quadro conta no máximo 0,1 s), então um quadro travado não "pula" a animação.
  let animacao = null, alvo = null;
  function animarPara(para) {
    alvo = null;
    if (calmo) { animacao = null; definir(para); return; } // sem animação longa
    const de = t;
    animacao = { gasto: null, dur: DURACAO * Math.abs(para - t), f: (k) => de + (para - de) * k };
    pedir();
  }
  const alternar = () => animarPara(t > 0.5 ? 0 : 1);

  // Dica de arrasto: na primeira vez que a peça aparece, a alça anda um pouco e volta (sem isso com movimento reduzido)
  let mexeu = false;
  function dicaArrasto() {
    if (calmo || mexeu || t !== 0) return;
    animacao = { gasto: null, dur: 1500, f: (k) => 0.22 * Math.sin(Math.PI * suave(k)) };
    faixa.classList.add('peca-3d-faixa-dica');
    setTimeout(() => faixa.classList.remove('peca-3d-faixa-dica'), 1600);
    pedir();
  }

  // ---------- Lupas: + e − que funcionam com um toque (um passo) ou segurando (zoom contínuo) ----------
  function ligarLupa(btn, aplicar) {
    const sinal = btn.dataset.zoom === 'mais' ? -1 : 1; // -1 = aproximar
    let espera = 0, laco = 0, antes = 0;
    const parar = () => { clearTimeout(espera); cancelAnimationFrame(laco); espera = laco = 0; };
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch { /* sem captura, segue */ }
      parar();
      aplicar(sinal * LUPA_PASSO);
      espera = setTimeout(() => {
        antes = performance.now();
        const passo = (agora) => { aplicar(sinal * LUPA_VEL * Math.min((agora - antes) / 1000, 0.05)); antes = agora; laco = requestAnimationFrame(passo); };
        laco = requestAnimationFrame(passo);
      }, 350);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, parar);
    btn.addEventListener('click', (e) => { if (e.detail === 0) aplicar(sinal * LUPA_PASSO); }); // Enter ou Espaço
    btn.addEventListener('contextmenu', (e) => e.preventDefault()); // segurar no celular não abre o menu
  }
  const zoomPrincipal = document.createElement('div');
  zoomPrincipal.className = 'peca-3d-zoom';
  zoomPrincipal.setAttribute('role', 'group');
  zoomPrincipal.setAttribute('aria-label', 'Zoom do 3D');
  zoomPrincipal.innerHTML = botoesLupa('peca-3d-lupa');
  for (const b of zoomPrincipal.querySelectorAll('button')) {
    ligarLupa(b, (log) => { // as lupas aproximam pelo centro do quadro
      const r = canvas.getBoundingClientRect();
      zoomX = r.left + r.width / 2; zoomY = r.top + r.height / 2;
      pedirZoom(log);
    });
  }

  // ---------- Seleção: a peça escolhida brilha na cor da marca e as outras ficam transparentes ----------
  const TRANSICAO = 0.25; // s
  let selecionada = null, sobMouse = null, transicao = false;
  function pintar(p) {
    const u = p.userData, b = u.brilho || 0, f = u.esmaece || 0;
    for (const m of u.mats) {
      if (m.emissive) {
        if (b > 0) { m.emissive.setHex(0x12a594); m.emissiveIntensity = 0.24 * b; }
        else if (p === sobMouse && !selecionada) { m.emissive.setHex(0x2b59c3); m.emissiveIntensity = 0.35; }
        else m.emissive.setHex(0x000000);
      }
      const transp = f > 0 || m.userData.transp0;
      if (m.transparent !== transp) { m.transparent = transp; m.needsUpdate = true; }
      m.opacity = m.userData.op0 * (1 - 0.8 * f);
      m.depthWrite = m.userData.dw0 && f < 0.35;
    }
  }
  const aproximar = (v, a, passo) => (Math.abs(a - v) <= passo ? a : v + Math.sign(a - v) * passo);
  function andarTransicao(dt) {
    const passo = calmo ? 1 : Math.min(dt, 1 / 30) / TRANSICAO;
    let falta = false;
    for (const p of kit.pecas) {
      const u = p.userData, b0 = u.brilho || 0, e0 = u.esmaece || 0;
      const ab = p === selecionada ? 1 : 0, ae = selecionada && p !== selecionada ? 1 : 0;
      const b = aproximar(b0, ab, passo), e = aproximar(e0, ae, passo);
      if (b !== b0 || e !== e0) { u.brilho = b; u.esmaece = e; pintar(p); }
      if (b !== ab || e !== ae) falta = true;
    }
    transicao = falta;
  }

  // Janela da peça: no computador fica no canto de baixo à direita; no celular, um painel na metade de baixo do quadro.
  // A peça sozinha é desenhada pelo mesmo renderer, num recorte (scissor) do canvas, com uma câmera que só vê a
  // camada 1. O fundo da janela fica atrás do canvas; a moldura, o nome e os botões ficam na frente.
  const fundoJanela = document.createElement('div');
  fundoJanela.className = 'peca-3d-janela-fundo';
  fundoJanela.setAttribute('aria-hidden', 'true');
  const janela = document.createElement('section');
  janela.className = 'peca-3d-janela';
  janela.setAttribute('role', 'dialog');
  janela.setAttribute('aria-label', 'Peça selecionada');
  janela.innerHTML = '<div class="peca-3d-janela-vista" title="Arraste para girar; rodinha, dois dedos ou lupas para aproximar"></div>'
    + '<div class="peca-3d-janela-info"><p class="peca-3d-janela-nome" aria-live="polite"></p><p class="peca-3d-janela-medidas"></p>'
    + `<div class="peca-3d-janela-zoom" role="group" aria-label="Zoom da peça selecionada">${botoesLupa('peca-3d-lupa peca-3d-lupa-mini')}</div></div>`
    + '<button type="button" class="peca-3d-janela-fechar" aria-label="Fechar a peça selecionada"><svg aria-hidden="true" focusable="false"><use href="#i-fechar"></use></svg></button>';
  const vista = janela.querySelector('.peca-3d-janela-vista');
  const nomeJanela = janela.querySelector('.peca-3d-janela-nome');
  const medidasJanela = janela.querySelector('.peca-3d-janela-medidas');
  const btnJanela = janela.querySelector('.peca-3d-janela-fechar');
  const camMini = new PerspectiveCamera(30, 1, 0.001, 100);
  camMini.layers.set(1);
  sol.layers.enable(1); // a mesma luz nas duas vistas (o mesmo programa de sombra, sem recompilar)
  const mini = { az: 0.75, el: 0.38, arrasto: null, zoom: 1, zoomAlvo: 1 };
  const zoomMini = (z) => { mini.zoomAlvo = limitar(z, MINI_ZOOM[0], MINI_ZOOM[1]); if (calmo) mini.zoom = mini.zoomAlvo; pedir(); };
  for (const b of janela.querySelectorAll('.peca-3d-janela-zoom button')) ligarLupa(b, (log) => zoomMini(mini.zoomAlvo * Math.exp(log)));
  let recorte = null;
  function medirJanela() {
    if (!selecionada) { recorte = null; return; }
    const c = canvas.getBoundingClientRect(), v = vista.getBoundingClientRect();
    if (!v.width || !v.height) { recorte = null; return; }
    const x = v.left - c.left, y = v.top - c.top;
    recorte = { x, y: c.height - y - v.height, w: v.width, h: v.height };
    Object.assign(fundoJanela.style, { left: `${x}px`, top: `${y}px`, width: `${v.width}px`, height: `${v.height}px` });
    camMini.aspect = v.width / v.height;
  }
  const caixaMini = new Box3(), esferaMini = new Sphere();
  function desenharMini(dt) {
    if (!calmo && !mini.arrasto && !pincaMini) mini.az += 0.5 * dt;
    if (mini.zoom !== mini.zoomAlvo) {
      const dz = mini.zoomAlvo - mini.zoom;
      mini.zoom = calmo || Math.abs(dz) < 0.002 ? mini.zoomAlvo : mini.zoom + dz * (1 - Math.exp(-dt / ZOOM_SUAVE));
    }
    caixaMini.setFromObject(selecionada).getBoundingSphere(esferaMini);
    const meio = Math.tan(camMini.fov * Math.PI / 360), r = esferaMini.radius;
    const dist = Math.max(r / Math.min(meio, meio * camMini.aspect) * 1.15 * mini.zoom, r * 1.08);
    camMini.position.set(Math.sin(mini.az) * Math.cos(mini.el), Math.sin(mini.el), Math.cos(mini.az) * Math.cos(mini.el))
      .multiplyScalar(dist).add(esferaMini.center);
    camMini.near = dist / 50; camMini.far = dist + r * 3;
    camMini.updateProjectionMatrix();
    camMini.lookAt(esferaMini.center);
    if (hd) { hd.obj.matrix.copy(selecionada.matrixWorld); hd.obj.matrixWorldNeedsUpdate = true; } // HD no lugar da leve
    const mats = selecionada.userData.mats, brilho = mats.map((m) => m.emissiveIntensity);
    mats.forEach((m) => { m.emissiveIntensity = 0; }); // na janela a peça aparece com a cor de verdade
    renderer.setScissorTest(true);
    renderer.setScissor(recorte.x, recorte.y, recorte.w, recorte.h);
    renderer.setViewport(recorte.x, recorte.y, recorte.w, recorte.h);
    renderer.render(cena, camMini);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, largura, altura);
    mats.forEach((m, i) => { m.emissiveIntensity = brilho[i]; });
  }
  // medidas da caixa da peça em mm (tam no espaço do mundo: x largura, z profundidade, y altura)
  function mostrarMedidas(tam) {
    const [l, pr, a] = [tam.x, tam.z, tam.y].map(Math.round);
    medidasJanela.textContent = `${l} × ${pr} × ${a} mm`;
    medidasJanela.title = 'largura × profundidade × altura';
    medidasJanela.setAttribute('aria-label', `Largura ${l}, profundidade ${pr} e altura ${a} milímetros`);
  }
  function selecionar(p) {
    if (p === selecionada) return;
    if (selecionada) selecionada.traverse((o) => { if (o.isMesh) o.layers.disable(1); });
    selecionada = p;
    transicao = true;
    pedirHD(p);
    if (p) {
      // a escolhida fica inteira e as outras transparentes: dá para ver a peça mesmo se ela estiver por dentro
      p.traverse((o) => { if (o.isMesh) o.layers.enable(1); });
      const tam = new Box3().setFromObject(p).getSize(new Vector3()).multiplyScalar(1000);
      nomeJanela.textContent = p.userData.rotulo;
      nomeJanela.title = p.userData.rotulo;
      mostrarMedidas(tam);
      janela.setAttribute('aria-label', `Peça selecionada: ${p.userData.rotulo}`);
      // a janela começa olhando a maior face da peça (frente de gaveta de frente, tampo e prateleira de cima)
      const faces = [tam.x * tam.y, tam.z * tam.y, tam.x * tam.z];
      const maior = faces.indexOf(Math.max(...faces));
      mini.az = maior === 1 ? Math.PI / 2 - 0.45 : 0.45;
      mini.el = maior === 2 ? 0.95 : 0.3;
      mini.zoom = mini.zoomAlvo = 1;
      janela.classList.add('aberta');
      fundoJanela.classList.add('aberta');
      el.dataset.selecao = p.userData.rotulo; // usado nos testes
      etiqueta.hidden = true;
      medirJanela();
    } else {
      janela.classList.remove('aberta');
      fundoJanela.classList.remove('aberta');
      delete el.dataset.selecao;
      recorte = null;
    }
    pedir();
  }
  function fecharJanela() {
    const tinhaFoco = janela.contains(document.activeElement);
    selecionar(null);
    if (tinhaFoco) (el.dataset.estado === 'ativo' ? btnFechar : btnVer).focus({ preventScroll: true });
  }
  btnJanela.addEventListener('click', fecharJanela);
  // Dentro da janela: um dedo (ou o mouse) gira a peça; dois dedos ou a rodinha aproximam
  const dedosMini = new Map();
  let pincaMini = null;
  const doisDedos = () => { const [a, b] = [...dedosMini.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  vista.addEventListener('pointerdown', (e) => {
    try { vista.setPointerCapture(e.pointerId); } catch { /* segue sem captura */ }
    e.preventDefault();
    dedosMini.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedosMini.size === 2) { pincaMini = { d: doisDedos(), z: mini.zoomAlvo }; mini.arrasto = null; }
    else if (dedosMini.size === 1) mini.arrasto = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  vista.addEventListener('pointermove', (e) => {
    if (!dedosMini.has(e.pointerId)) return;
    dedosMini.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pincaMini && dedosMini.size >= 2) { zoomMini(pincaMini.z * pincaMini.d / doisDedos()); return; }
    const a = mini.arrasto;
    if (!a || a.id !== e.pointerId) return;
    mini.az -= (e.clientX - a.x) * 0.012;
    mini.el = limitar(mini.el + (e.clientY - a.y) * 0.01, -1.2, 1.2);
    a.x = e.clientX; a.y = e.clientY;
    pedir();
  });
  const soltarMini = (e) => {
    dedosMini.delete(e.pointerId);
    if (dedosMini.size < 2) pincaMini = null;
    if (mini.arrasto && mini.arrasto.id === e.pointerId) mini.arrasto = null;
  };
  vista.addEventListener('pointerup', soltarMini);
  vista.addEventListener('pointercancel', soltarMini);
  vista.addEventListener('wheel', (e) => { e.preventDefault(); zoomMini(mini.zoomAlvo * Math.exp(e.deltaY * 0.0012)); }, { passive: false });

  // ---------- Peça em alta qualidade (HD) na janela ----------
  // Ao selecionar, a janela baixa só aquela peça em HD. modelos/pecas-hd/<modelo>/indice.json diz o arquivo de cada nó:
  // { "pecas": { "<nome do nó>": "<arquivo>.glb" } }. O arquivo HD tem um nó com o mesmo nome e a mesma origem (pivô)
  // da peça leve; a posição dele no arquivo tanto faz. O HD fica só na camada 1 (a janela) e segue a peça leve, que
  // continua no modelo grande. Enquanto baixa, a janela mostra a leve com um aviso discreto; se falhar, fica a leve.
  // O que já veio fica guardado. Com "economia de dados" ligada no aparelho, fica só a leve.
  const economia = !!(navigator.connection && navigator.connection.saveData);
  const listasHD = new Map();   // url do modelo -> Promise<{ base, pecas } | null>
  const pecasHD = new Map();    // url do arquivo HD -> Promise<Object3D>
  const prontosHD = new Map();  // url do arquivo HD -> Object3D (já baixado e preparado)
  const baixandoHD = new Map(); // url do arquivo HD -> AbortController
  let hd = null, pedidoHD = 0;  // hd = { peca, obj } mostrado na janela agora
  const avisoHD = document.createElement('span');
  avisoHD.className = 'peca-3d-janela-hd';
  avisoHD.hidden = true;
  avisoHD.setAttribute('aria-hidden', 'true');
  avisoHD.innerHTML = '<span class="peca-3d-janela-hd-roda"></span><span class="peca-3d-janela-hd-texto">Carregando detalhes</span>';
  vista.append(avisoHD);
  function listaHD(url) {
    if (!listasHD.has(url)) {
      const pasta = url.slice(0, url.lastIndexOf('/') + 1), nome = url.slice(pasta.length).replace(/\.glb$/i, '');
      const base = `${pasta}pecas-hd/${nome}/`;
      const pr = fetch(`${base}indice.json`).then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.pecas ? { base, pecas: j.pecas } : null));
      pr.catch(() => listasHD.delete(url)); // falha de rede: tenta de novo na próxima seleção (sem lista = sem HD, fica guardado)
      listasHD.set(url, pr);
    }
    return listasHD.get(url);
  }
  async function carregarHD(url, no) {
    const ctl = new AbortController();
    baixandoHD.set(url, ctl);
    let dados;
    try { dados = await baixar(url, null, ctl.signal); } finally { baixandoHD.delete(url); }
    const gltf = await loader.parseAsync(dados, url.slice(0, url.lastIndexOf('/') + 1));
    const nos = gltf.parser.json.nodes || [];
    let obj = null;
    gltf.scene.traverse((o) => {
      const a = gltf.parser.associations.get(o);
      if (!obj && a && a.nodes !== undefined && nos[a.nodes] && nos[a.nodes].name === no) obj = o;
    });
    if (!obj) throw new Error(`${url}: falta o nó "${no}"`);
    obj.removeFromParent();
    obj.matrixAutoUpdate = false; // a matriz vem da peça leve a cada quadro (desenharMini)
    obj.traverse((o) => { if (o.isMesh) { o.layers.set(1); o.castShadow = o.receiveShadow = true; } });
    // prepara os programas de desenho antes de mostrar, para a troca não travar
    if (renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(obj, camMini, cena);
    else renderer.compile(obj, camMini, cena);
    prontosHD.set(url, obj);
    return obj;
  }
  function obterHD(url, no) {
    if (!pecasHD.has(url)) {
      const pr = carregarHD(url, no);
      pecasHD.set(url, pr);
      pr.catch(() => pecasHD.delete(url)); // erro ou cancelada: a próxima seleção tenta de novo
    }
    return pecasHD.get(url);
  }
  function estadoHD(e) { // usado nos testes: carregando, pronto, erro ou sem (a peça não tem HD)
    if (e) el.dataset.hd = e; else delete el.dataset.hd;
    avisoHD.hidden = e !== 'carregando';
  }
  function mostrarHD(p, obj) {
    hd = { peca: p, obj };
    p.traverse((o) => { if (o.isMesh) o.layers.disable(1); }); // na janela some a leve e fica a HD
    cena.add(obj);
    // as medidas passam a ser as da HD, que é o que a janela mostra (roscas e porcas a mais podem somar alguns mm)
    obj.matrix.copy(p.matrixWorld); obj.matrixWorldNeedsUpdate = true; obj.updateMatrixWorld(true);
    mostrarMedidas(new Box3().setFromObject(obj).getSize(new Vector3()).multiplyScalar(1000));
    estadoHD('pronto');
    pedir();
  }
  async function pedirHD(p) {
    const pedido = ++pedidoHD;
    if (hd) { cena.remove(hd.obj); hd = null; }
    let url = null;
    if (p && !economia) {
      try {
        const lista = await listaHD(kit.url);
        const arq = lista && lista.pecas[p.userData.no];
        if (arq) url = lista.base + arq;
      } catch { /* sem a lista: fica a leve */ }
      if (pedido !== pedidoHD) return;
    }
    for (const [u, ctl] of baixandoHD) if (u !== url) ctl.abort(); // trocou de peça ou fechou: para de baixar a anterior
    if (!url) { estadoHD(p && !economia ? 'sem' : null); return; }
    if (prontosHD.has(url)) { mostrarHD(p, prontosHD.get(url)); return; }
    estadoHD('carregando');
    try {
      const obj = await obterHD(url, p.userData.no);
      if (pedido === pedidoHD) mostrarHD(p, obj);
    } catch {
      if (pedido === pedidoHD) estadoHD('erro'); // fica a leve
    }
  }

  // ---------- Laço de desenho: só roda quando algo muda e a peça está na tela ----------
  // (variáveis do laço declaradas no começo de montar)
  function pedir() { sujo = true; if (!quadro && visivel) quadro = requestAnimationFrame(desenhar); }
  function desenhar(agora) {
    quadro = 0;
    const dt = Math.min((agora - ultimo) / 1000, 0.1); ultimo = agora;
    if (!kit) return;
    let seguir = false;
    if (animacao) {
      animacao.gasto = animacao.gasto === null ? 0 : animacao.gasto + dt * 1000; // o 1º quadro conta zero
      const k = animacao.dur ? limitar(animacao.gasto / animacao.dur) : 1;
      definir(animacao.f(k));
      if (k >= 1) animacao = null; else seguir = true;
    }
    if (alvo !== null) { // a peça persegue a barrinha: fluido mesmo com passos de 1%
      const passo = 1 - Math.exp(-Math.min(dt, 1 / 30) / SEGUE);
      const novo = Math.abs(alvo - t) < 0.002 ? alvo : t + (alvo - t) * passo;
      definir(novo, false);
      if (novo === alvo) alvo = null; else seguir = true;
    }
    // giro sozinho: acelera e freia suave; pausa só com uma peça selecionada
    const giroAlvo = !calmo && !selecionada ? 1 : 0;
    velGiro = Math.abs(giroAlvo - velGiro) < 0.002 ? giroAlvo : velGiro + (giroAlvo - velGiro) * (1 - Math.exp(-dt / 0.3));
    if (velGiro > 0) { girarCamera(-GIRO * velGiro * dt); seguir = true; }
    // zoom amortecido, na direção do ponteiro ou do centro da pinça
    if (zoomLog !== 0) {
      const parte = calmo || Math.abs(zoomLog) < 0.002 ? zoomLog : zoomLog * (1 - Math.exp(-dt / ZOOM_SUAVE));
      zoomLog -= parte;
      if (parte < 0) zoomOriginal.call(controles, zoomX, zoomY); // aproxima na direção do ponteiro; afasta a partir do centro
      controles._scale *= Math.exp(parte);
      if (parte > 0) { // ao afastar, o centro do giro volta aos poucos para o meio da peça
        const volta = aux.copy(centro(t)).sub(controles.target).multiplyScalar(Math.min(1, parte * 2.5));
        controles.target.add(volta); camera.position.add(volta);
      }
      seguir = true;
    }
    if (controles.update(dt)) seguir = true;
    guardarCamera();
    if (transicao) { andarTransicao(dt); seguir = true; }
    if (selecionada && recorte && (!calmo || mini.zoom !== mini.zoomAlvo)) seguir = true; // a peça gira devagar na janela
    if (seguir || sujo) {
      renderer.render(cena, camera);
      if (selecionada && recorte) desenharMini(dt);
      sujo = false; desenhados++;
    }
    // Um só pedido de quadro por vez: o evento "change" dos controles pode já ter pedido um (sem isso os laços se multiplicam)
    if (seguir && visivel && !quadro) quadro = requestAnimationFrame(desenhar);
  }
  controles.addEventListener('change', pedir);
  controles.addEventListener('start', () => esconderDica());
  // a dica some no primeiro toque ou clique no 3D (quadro, lupas, janela) ou na barrinha
  palco.addEventListener('pointerdown', esconderDica, true);
  faixa.addEventListener('pointerdown', esconderDica, true);

  new IntersectionObserver((itens) => {
    for (const i of itens) {
      visivel = i.isIntersecting;
      if (visivel) { ultimo = performance.now(); pedir(); }
      else if (el.dataset.estado === 'ativo') fechar(false); // saiu da tela: devolve o toque para a página
    }
  }).observe(el);

  // ---------- Peça sob o mouse (nome e cursor de mão) e seleção por clique ou toque ----------
  const raio3d = new Raycaster(), ponto = new Vector2();
  function pecaEm(x, y) {
    const r = canvas.getBoundingClientRect();
    ponto.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raio3d.setFromCamera(ponto, camera);
    const hit = raio3d.intersectObject(modelo, true)[0]; // a peça da frente, mesmo transparente: tocar nela troca a seleção
    for (let o = hit && hit.object; o; o = o.parent) if (kit.pecas.includes(o)) return o;
    return null;
  }
  function destacar(p, x, y) {
    if (p !== sobMouse) {
      const antes = sobMouse;
      sobMouse = p;
      if (antes) pintar(antes);
      if (p) pintar(p);
      canvas.style.cursor = p ? 'pointer' : '';
      pedir();
    }
    if (!p || p === selecionada) { etiqueta.hidden = true; return; } // o nome da selecionada já está na janela
    const r = palco.getBoundingClientRect();
    etiqueta.textContent = p.userData.rotulo;
    etiqueta.hidden = false;
    // nomes longos quebram a linha; a etiqueta inteira fica dentro do quadro
    const meia = etiqueta.offsetWidth / 2 + 6;
    etiqueta.style.left = `${limitar(x - r.left, meia, Math.max(meia, r.width - meia))}px`;
    etiqueta.style.top = `${Math.max(y - r.top - 14, etiqueta.offsetHeight + 8)}px`;
  }
  let pendente = null;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || !kit) return;
    if (!pendente) requestAnimationFrame(() => { const p = pendente; pendente = null; destacar(pecaEm(p.x, p.y), p.x, p.y); });
    pendente = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') destacar(null); });
  // Clique ou toque = apertar e soltar quase sem mexer, rápido e com um dedo só. Arrastar (girar) ou pinçar não seleciona.
  const dedosNaTela = new Map();
  let gesto = null;
  canvas.addEventListener('pointerdown', (e) => {
    dedosNaTela.set(e.pointerId, true);
    if (dedosNaTela.size === 1) gesto = { x: e.clientX, y: e.clientY, t: e.timeStamp, mexeu: false, varios: false, tol: e.pointerType === 'mouse' ? 5 : 10 };
    else if (gesto) gesto.varios = true;
    if (e.pointerType === 'mouse') destacar(null);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (gesto && dedosNaTela.has(e.pointerId) && Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) > gesto.tol) gesto.mexeu = true;
  });
  const soltar = (e) => {
    const g = gesto;
    dedosNaTela.delete(e.pointerId);
    if (!dedosNaTela.size) gesto = null;
    if (e.type !== 'pointerup' || !g || g.varios || g.mexeu || dedosNaTela.size || !kit) return;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > g.tol || e.timeStamp - g.t > 700) return; // timeStamp: hora do toque, não de quando o aparelho conseguiu tratar
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = pecaEm(e.clientX, e.clientY);
    if (el.dataset.estado !== 'ativo') { if (!p || el.dataset.estado !== 'pronto') return; ativar(); } // no computador, clicar numa peça já abre o 3D
    selecionar(p); // tocar fora das peças fecha a janela; tocar em outra troca
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);

  // ---------- Modo ativo: o 3D captura o toque; "Fechar" devolve a rolagem ----------
  let timerDica = 0;
  function esconderDica() { clearTimeout(timerDica); dica.hidden = true; }
  function ativar() {
    el.dataset.estado = 'ativo';
    controles.enabled = true;
    btnVer.hidden = true;
    btnFechar.hidden = false;
    btnFechar.focus({ preventScroll: true });
    // curta para caber em 1 ou 2 linhas no celular; fica embaixo do quadro, longe do Fechar
    dica.textContent = dedo ? 'Arraste para girar · pinça para zoom · toque numa peça' : 'Arraste para girar · rodinha para zoom · clique numa peça';
    dica.hidden = false;
    clearTimeout(timerDica);
    timerDica = setTimeout(esconderDica, 3500);
    pedir();
  }
  function fechar(focar = true) {
    el.dataset.estado = 'pronto';
    controles.enabled = false;
    destacar(null);
    selecionar(null);
    esconderDica();
    btnFechar.hidden = true;
    btnVer.hidden = false;
    if (focar) btnVer.focus({ preventScroll: true });
  }
  btnFechar.addEventListener('click', () => fechar());
  // Esc no documento (depois de clicar no canvas o foco vai para a página): primeiro fecha a janela da peça, depois o 3D
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (selecionada) fecharJanela();
    else if (el.dataset.estado === 'ativo') fechar();
  });

  // Barrinha: controla a explosão em tempo real enquanto arrasta (toque fica só nela: touch-action none no CSS)
  faixa.addEventListener('input', () => {
    if (!kit) return;
    mexeu = true;
    animacao = null;
    faixa.classList.remove('peca-3d-faixa-dica');
    const v = faixa.value / 100;
    mostrarFaixa(+faixa.value);
    if (calmo) { alvo = null; definir(v, false); } else { alvo = v; pedir(); }
  });
  faixa.addEventListener('pointerdown', () => { mexeu = true; }, { passive: true });

  // ---------- Usar um modelo: põe na cena, ajusta luz, chão e câmera, zera a barrinha e a seleção ----------
  function usarKit(k) {
    selecionar(null);
    destacar(null);
    animacao = null; alvo = null; zoomLog = 0;
    if (kit) {
      for (const p of kit.pecas) { p.userData.brilho = 0; p.userData.esmaece = 0; pintar(p); }
      posicionar(0);
      cena.remove(kit.modelo);
    }
    kit = k; modelo = k.modelo; t = 0;
    cena.add(modelo);
    posicionar(0);
    const r = k.raio;
    camera.near = r / 50; camera.far = r * 60;
    chao.scale.set(r * 12, r * 12, 1);
    chao.position.y = k.caixa0.min.y;
    sol.position.copy(k.esfera1.center).add(new Vector3(r * 1.2, r * 3, r * 1.6));
    sol.target.position.copy(k.esfera1.center);
    Object.assign(sol.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: r * 0.5, far: r * 8 });
    sol.shadow.camera.updateProjectionMatrix();
    sol.shadow.normalBias = r * 0.004;
    controles.target.copy(centro(0));
    if (controles._sphericalDelta) controles._sphericalDelta.set(0, 0, 0); // sem resto de inércia do modelo anterior
    camera.position.copy(controles.target).addScaledVector(DIRECAO, 10);
    ajustarTamanho();
    camera.position.copy(controles.target).addScaledVector(DIRECAO, distancia(0));
    camera.lookAt(controles.target);
    definir(0);
    el.dataset.glb = k.url;
    canvas.setAttribute('aria-label', `Modelo 3D com ${k.pecas.length} peças: ${k.tipos.slice(0, 8).join(', ')}${k.tipos.length > 8 ? ' e outras' : ''}. Clique ou toque numa peça para ver o nome e as medidas.`);
    pedir();
  }
  // Troca de modelo: só baixa o escolhido (na 1ª vez); some com o 3D, mostra a capa da peça nova e volta suave.
  let versao = 0;
  async function trocar(url) {
    const v = ++versao;
    cancelarOutros(url);
    if (kit && kit.url === url && el.dataset.estado !== 'carregando' && el.dataset.estado !== 'trocando') return;
    if (el.dataset.estado === 'ativo') fechar(false);
    selecionar(null);
    const novo = !kits.has(url);
    el.dataset.estado = novo ? 'carregando' : 'trocando';
    faixa.disabled = true;
    if (novo && aoProgresso) aoProgresso(0);
    let k;
    try {
      [k] = await Promise.all([obterKit(url, aoProgresso), esperar(calmo || novo ? 0 : 300)]);
    } catch (e) {
      if (v === versao) { el.dataset.estado = kit ? 'pronto' : 'sem-3d'; faixa.disabled = !kit; }
      throw e;
    }
    if (v !== versao) return; // a pessoa já escolheu outra
    usarKit(k);
    faixa.disabled = false;
    el.dataset.estado = 'pronto';
    setTimeout(() => aquecer(k), 600);
  }

  // ---------- Começo ----------
  canvas.setAttribute('role', 'img');
  palco.prepend(canvas);
  palco.prepend(fundoJanela); // atrás do canvas
  palco.append(zoomPrincipal, janela);
  // O seletor (script do index.html) muda data-glb e avisa com o evento "peca-3d-escolher". Durante a 1ª carga a peça
  // anterior é cancelada e a escolhida entra no lugar; depois, vira uma troca normal.
  let k0 = null;
  el.addEventListener('peca-3d-escolher', () => { if (k0) trocar(el.dataset.glb).catch(() => {}); else cancelarOutros(el.dataset.glb); });
  while (!k0) {
    const url = el.dataset.glb;
    try { const k = await obterKit(url, aoProgresso); if (url === el.dataset.glb) k0 = k; } catch (e) { if (e.name !== 'AbortError') throw e; }
  }
  const pedido = +faixa.value; // no celular dá para mexer na barrinha antes do 3D chegar: a peça vai até onde a pessoa deixou
  usarKit(k0);
  if (pedido > 0) { mexeu = true; animarPara(pedido / 100); }
  new ResizeObserver(ajustarTamanho).observe(palco);
  faixa.disabled = false;
  // a dica roda uma vez, quando a peça estiver bem à vista e os primeiros quadros (os pesados, que montam
  // sombras e materiais) já tiverem sido desenhados; assim ela não trava no meio
  const depoisDosPrimeirosQuadros = (fn) => (desenhados >= 3 ? fn() : setTimeout(() => depoisDosPrimeirosQuadros(fn), 100));
  if (!calmo && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((itens) => {
      if (itens.some((i) => i.intersectionRatio >= 0.6)) { io.disconnect(); depoisDosPrimeirosQuadros(() => setTimeout(dicaArrasto, 400)); }
    }, { threshold: 0.6 });
    io.observe(palco);
  }
  depoisDosPrimeirosQuadros(() => setTimeout(() => aquecer(k0), 1500));
  renderer.compile(cena, camera);
  el.dataset.estado = 'pronto';
  return { ativar, fechar, alternar, definir, selecionar, trocar, renderer, pecas: () => kit.pecas.map((p) => p.userData.rotulo) };
}
