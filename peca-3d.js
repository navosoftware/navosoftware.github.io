// Peça 3D interativa com vista explodida (site da Navo).
// Só é baixado quando a seção 3D entra na tela ou quando a pessoa toca em "Ver em 3D" (veja o script no fim do index.html).
// O GLB traz cada peça como um nó com extras: "explodir" = [x, y, z] em metros nos eixos do Blender (Z para cima),
// "ordem" = inteiro (a menor sai primeiro; a mesma ordem sai junto) e, opcional, "nome" para a etiqueta.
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
const SOBREPOE = 0.45;      // quanto cada grupo começa antes do anterior terminar
const DURACAO = 2200;       // ms para desmontar tudo de uma vez (alternar)
const SEGUE = 0.05;         // s: quanto a peça demora para alcançar a barrinha (deixa o arrasto fluido)
const DIRECAO = new Vector3(1.25, 0.62, 1.05).normalize(); // de onde a câmera olha no começo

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

  // ---------- Modelo ----------
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(el.dataset.glb, (ev) => { if (ev.lengthComputable && aoProgresso) aoProgresso(ev.loaded / ev.total); });
  const modelo = gltf.scene;
  cena.add(modelo);
  modelo.updateMatrixWorld(true);

  // Peças: nós com "explodir". O deslocamento vem no espaço do mundo e vira espaço local do pai.
  const pecas = [];
  modelo.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone();
      // todas transparentes desde o começo (com opacidade 1 ficam iguais): esmaecer na seleção não recompila nada
      o.material.userData.op0 = o.material.opacity; o.material.transparent = true;
    }
    const ex = o.userData.explodir;
    if (Array.isArray(ex) && ex.length === 3) pecas.push(o);
  });
  for (const p of pecas) {
    const destino = p.getWorldPosition(new Vector3()).add(doBlender(p.userData.explodir));
    p.userData.ini = p.position.clone();
    p.userData.fim = p.parent.worldToLocal(destino);
    p.userData.rotulo = String(p.userData.nome || p.userData.name || p.name || 'Peça');
    p.userData.mats = [];
    p.traverse((m) => { if (m.isMesh) p.userData.mats.push(m.material); });
  }
  const moveis = pecas.filter((p) => p.userData.ini.distanceToSquared(p.userData.fim) > 1e-10);
  const ordens = [...new Set(moveis.map((p) => Number(p.userData.ordem) || 0))].sort((a, b) => a - b);
  const passo = 1 / (1 + (ordens.length - 1) * (1 - SOBREPOE));
  for (const p of moveis) p.userData.comeco = ordens.indexOf(Number(p.userData.ordem) || 0) * (1 - SOBREPOE) * passo;

  let t = 0;
  function posicionar(v) {
    for (const p of moveis) {
      const k = suave(limitar((v - p.userData.comeco) / passo));
      p.position.lerpVectors(p.userData.ini, p.userData.fim, k);
    }
    modelo.updateMatrixWorld(true);
  }

  // Enquadramento: a caixa real da peça é medida em AMOSTRAS pontos da desmontagem (os grupos saem em tempos
  // diferentes, então a meio caminho a caixa não é a média de montada e desmontada). A câmera recua junto.
  const AMOSTRAS = 20;
  const cantos = (c) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new Vector3(i & 1 ? c.max.x : c.min.x, i & 2 ? c.max.y : c.min.y, i & 4 ? c.max.z : c.min.z));
  const caixas = [];
  for (let i = 0; i <= AMOSTRAS; i++) { posicionar(i / AMOSTRAS); caixas.push(new Box3().setFromObject(modelo)); }
  posicionar(0);
  const caixa0 = caixas[0], caixa1 = caixas[AMOSTRAS];
  const esfera0 = caixa0.getBoundingSphere(new Sphere()), esfera1 = caixa1.getBoundingSphere(new Sphere());
  const raio = Math.max(esfera0.radius, esfera1.radius);
  camera.near = raio / 50; camera.far = raio * 60; camera.updateProjectionMatrix();
  const centro = (v) => new Vector3().lerpVectors(esfera0.center, esfera1.center, v);
  const cantosAmostra = caixas.map(cantos);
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
    return canto.lerpVectors(cantosAmostra[a][i], cantosAmostra[a + 1][i], x - a).sub(meio);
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
  function limitarZoom() { controles.minDistance = Math.max(perto0, raioEm(t) * 1.2); }

  // Chão com sombra suave e luz principal
  const chao = new Mesh(new PlaneGeometry(raio * 12, raio * 12), new ShadowMaterial({ opacity: 0.2 }));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = caixa0.min.y;
  chao.receiveShadow = true;
  cena.add(chao);
  const sol = new DirectionalLight(0xffffff, 1.6);
  sol.position.copy(esfera1.center).add(new Vector3(raio * 1.2, raio * 3, raio * 1.6));
  sol.target.position.copy(esfera1.center);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -raio * 1.6, right: raio * 1.6, top: raio * 1.6, bottom: -raio * 1.6, near: raio * 0.5, far: raio * 8 });
  sol.shadow.camera.updateProjectionMatrix();
  sol.shadow.radius = 5;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = raio * 0.004;
  cena.add(sol, sol.target);

  // ---------- Controles de giro e zoom ----------
  // O giro sozinho é nosso (não o autoRotate do OrbitControls): ele continua durante o zoom (rodinha e pinça) e enquanto
  // a pessoa arrasta, e só pausa quando uma peça está selecionada. O zoom vai na direção do ponteiro ou do centro da
  // pinça e é amortecido: os pedidos de zoom se acumulam e são aplicados aos poucos, quadro a quadro.
  const controles = new OrbitControls(camera, canvas);
  controles.enabled = false;              // só depois de "Ver em 3D"
  controles.enablePan = false;
  controles.enableDamping = !calmo;
  controles.dampingFactor = 0.08;
  controles.rotateSpeed = dedo ? 0.9 : 0.7;
  controles.maxPolarAngle = Math.PI * 0.49; // não passa por baixo do chão
  controles.autoRotate = false;
  controles.zoomToCursor = true;
  controles.target.copy(centro(0));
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
    if (!w || !h) return;
    largura = w; altura = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, h * 0.05, w, h); // sobe a peça um pouco para não ficar atrás do botão "Ver em 3D"
    camera.updateProjectionMatrix();
    perto0 = distancia(0) * 0.45;
    limitarZoom();
    controles.maxDistance = distancia(1) * 1.6;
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
      m.opacity = m.userData.op0 * (1 - 0.8 * f);
      m.depthWrite = f < 0.35;
    }
  }
  const aproximar = (v, a, passo) => (Math.abs(a - v) <= passo ? a : v + Math.sign(a - v) * passo);
  function andarTransicao(dt) {
    const passo = calmo ? 1 : Math.min(dt, 1 / 30) / TRANSICAO;
    let falta = false;
    for (const p of pecas) {
      const u = p.userData, b0 = u.brilho || 0, e0 = u.esmaece || 0;
      const ab = p === selecionada ? 1 : 0, ae = selecionada && p !== selecionada ? 1 : 0;
      const b = aproximar(b0, ab, passo), e = aproximar(e0, ae, passo);
      if (b !== b0 || e !== e0) { u.brilho = b; u.esmaece = e; pintar(p); }
      if (b !== ab || e !== ae) falta = true;
    }
    transicao = falta;
  }

  // Janela da peça: fica no canto (no celular, uma faixa embaixo do quadro). A peça sozinha é desenhada pelo mesmo
  // renderer, num recorte (scissor) do canvas, com uma câmera que só vê a camada 1. O fundo da janela fica atrás do
  // canvas; a moldura, o nome e o botão ficam na frente.
  const fundoJanela = document.createElement('div');
  fundoJanela.className = 'peca-3d-janela-fundo';
  fundoJanela.setAttribute('aria-hidden', 'true');
  const janela = document.createElement('section');
  janela.className = 'peca-3d-janela';
  janela.setAttribute('role', 'dialog');
  janela.setAttribute('aria-label', 'Peça selecionada');
  janela.innerHTML = '<div class="peca-3d-janela-vista" title="Arraste para girar a peça"></div>'
    + '<div class="peca-3d-janela-info"><p class="peca-3d-janela-nome" aria-live="polite"></p><p class="peca-3d-janela-medidas"></p></div>'
    + '<button type="button" class="peca-3d-janela-fechar" aria-label="Fechar a peça selecionada"><svg aria-hidden="true" focusable="false"><use href="#i-fechar"></use></svg></button>';
  const vista = janela.querySelector('.peca-3d-janela-vista');
  const nomeJanela = janela.querySelector('.peca-3d-janela-nome');
  const medidasJanela = janela.querySelector('.peca-3d-janela-medidas');
  const btnJanela = janela.querySelector('.peca-3d-janela-fechar');
  palco.append(janela);
  const camMini = new PerspectiveCamera(30, 1, 0.001, 100);
  camMini.layers.set(1);
  sol.layers.enable(1); // a mesma luz nas duas vistas (o mesmo programa de sombra, sem recompilar)
  const mini = { az: 0.75, el: 0.38, arrasto: null };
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
    if (!calmo && !mini.arrasto) mini.az += 0.5 * dt;
    caixaMini.setFromObject(selecionada).getBoundingSphere(esferaMini);
    const meio = Math.tan(camMini.fov * Math.PI / 360), dist = esferaMini.radius / Math.min(meio, meio * camMini.aspect) * 1.15;
    camMini.position.set(Math.sin(mini.az) * Math.cos(mini.el), Math.sin(mini.el), Math.cos(mini.az) * Math.cos(mini.el))
      .multiplyScalar(dist).add(esferaMini.center);
    camMini.near = dist / 50; camMini.far = dist * 4;
    camMini.updateProjectionMatrix();
    camMini.lookAt(esferaMini.center);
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
  function selecionar(p) {
    if (p === selecionada) return;
    if (selecionada) selecionada.traverse((o) => { if (o.isMesh) o.layers.disable(1); });
    selecionada = p;
    transicao = true;
    if (p) {
      // a escolhida fica inteira e as outras transparentes: dá para ver a peça mesmo se ela estiver por dentro
      p.traverse((o) => { if (o.isMesh) o.layers.enable(1); });
      const tam = new Box3().setFromObject(p).getSize(new Vector3()).multiplyScalar(1000);
      nomeJanela.textContent = p.userData.rotulo;
      nomeJanela.title = p.userData.rotulo;
      const [l, pr, a] = [tam.x, tam.z, tam.y].map(Math.round);
      medidasJanela.textContent = `${l} × ${pr} × ${a} mm`;
      medidasJanela.title = "largura × profundidade × altura";
      medidasJanela.setAttribute("aria-label", `Largura ${l}, profundidade ${pr} e altura ${a} milímetros`);
      janela.setAttribute('aria-label', `Peça selecionada: ${p.userData.rotulo}`);
      // a janela começa olhando a maior face da peça (frente de gaveta de frente, tampo e prateleira de cima)
      const faces = [tam.x * tam.y, tam.z * tam.y, tam.x * tam.z];
      const maior = faces.indexOf(Math.max(...faces));
      mini.az = maior === 1 ? Math.PI / 2 - 0.45 : 0.45;
      mini.el = maior === 2 ? 0.95 : 0.3;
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
  // girar a peça dentro da janela
  vista.addEventListener('pointerdown', (e) => {
    vista.setPointerCapture(e.pointerId);
    mini.arrasto = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.preventDefault();
  });
  vista.addEventListener('pointermove', (e) => {
    const a = mini.arrasto;
    if (!a || a.id !== e.pointerId) return;
    mini.az -= (e.clientX - a.x) * 0.012;
    mini.el = limitar(mini.el + (e.clientY - a.y) * 0.01, -1.2, 1.2);
    a.x = e.clientX; a.y = e.clientY;
    pedir();
  });
  const soltarMini = (e) => { if (mini.arrasto && mini.arrasto.id === e.pointerId) mini.arrasto = null; };
  vista.addEventListener('pointerup', soltarMini);
  vista.addEventListener('pointercancel', soltarMini);

  // ---------- Laço de desenho: só roda quando algo muda e a peça está na tela ----------
  // (variáveis do laço declaradas no começo de montar)
  function pedir() { sujo = true; if (!quadro && visivel) quadro = requestAnimationFrame(desenhar); }
  function desenhar(agora) {
    quadro = 0;
    const dt = Math.min((agora - ultimo) / 1000, 0.1); ultimo = agora;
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
    if (selecionada && recorte && !calmo) seguir = true; // a peça gira devagar na janela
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
    for (let o = hit && hit.object; o; o = o.parent) if (pecas.includes(o)) return o;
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
    if (e.pointerType !== 'mouse' || e.buttons) return;
    if (!pendente) requestAnimationFrame(() => { const p = pendente; pendente = null; destacar(pecaEm(p.x, p.y), p.x, p.y); });
    pendente = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') destacar(null); });
  // Clique ou toque = apertar e soltar quase sem mexer, rápido e com um dedo só. Arrastar (girar) ou pinçar não seleciona.
  const dedosNaTela = new Map();
  let gesto = null;
  canvas.addEventListener('pointerdown', (e) => {
    dedosNaTela.set(e.pointerId, true);
    if (dedosNaTela.size === 1) gesto = { x: e.clientX, y: e.clientY, t: performance.now(), mexeu: false, varios: false, tol: e.pointerType === 'mouse' ? 5 : 10 };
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
    if (e.type !== 'pointerup' || !g || g.varios || g.mexeu || dedosNaTela.size) return;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > g.tol || performance.now() - g.t > 700) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = pecaEm(e.clientX, e.clientY);
    if (el.dataset.estado !== 'ativo') { if (!p) return; ativar(); } // no computador, clicar numa peça já abre o 3D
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
    dica.textContent = dedo ? 'Arraste para girar, use dois dedos para aproximar e toque numa peça para ver.' : 'Arraste para girar, use a rodinha para aproximar e clique numa peça para ver.';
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
    mexeu = true;
    animacao = null;
    faixa.classList.remove('peca-3d-faixa-dica');
    const v = faixa.value / 100;
    mostrarFaixa(+faixa.value);
    if (calmo) { alvo = null; definir(v, false); } else { alvo = v; pedir(); }
  });
  faixa.addEventListener('pointerdown', () => { mexeu = true; }, { passive: true });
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

  camera.position.copy(controles.target).addScaledVector(DIRECAO, 10);
  new ResizeObserver(ajustarTamanho).observe(palco);
  ajustarTamanho();
  camera.position.copy(controles.target).addScaledVector(DIRECAO, distancia(0));

  canvas.setAttribute('role', 'img');
  const tipos = [...new Set(pecas.map((p) => p.userData.rotulo))];
  canvas.setAttribute('aria-label', `Modelo 3D com ${pecas.length} peças: ${tipos.slice(0, 8).join(', ')}${tipos.length > 8 ? ' e outras' : ''}. Clique ou toque numa peça para ver o nome e as medidas.`);
  palco.prepend(canvas);
  palco.prepend(fundoJanela); // atrás do canvas
  definir(0);
  renderer.compile(cena, camera);
  el.dataset.estado = 'pronto';
  return { ativar, fechar, alternar, definir, selecionar, renderer, pecas: () => pecas.map((p) => p.userData.rotulo) };
}
