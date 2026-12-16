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
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); }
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
  const controles = new OrbitControls(camera, canvas);
  controles.enabled = false;              // só depois de "Ver em 3D"
  controles.enablePan = false;
  controles.enableDamping = !calmo;
  controles.dampingFactor = 0.08;
  controles.rotateSpeed = dedo ? 0.9 : 0.7;
  controles.maxPolarAngle = Math.PI * 0.49; // não passa por baixo do chão
  controles.autoRotate = !calmo;
  controles.autoRotateSpeed = 1.6;
  controles.target.copy(centro(0));

  function ajustarTamanho() {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, h * 0.05, w, h); // sobe a peça um pouco para não ficar atrás do botão "Ver em 3D"
    camera.updateProjectionMatrix();
    perto0 = distancia(0) * 0.45;
    limitarZoom();
    controles.maxDistance = distancia(1) * 1.6;
    pedir();
  }
  camera.position.copy(controles.target).addScaledVector(DIRECAO, 10);
  new ResizeObserver(ajustarTamanho).observe(palco);
  ajustarTamanho();
  camera.position.copy(controles.target).addScaledVector(DIRECAO, distancia(0));

  // Muda a explosão mantendo o ângulo e o zoom que a pessoa escolheu
  // moverFaixa = false quando quem manda é a própria barrinha (não puxa a alça de volta no meio do arrasto)
  function definir(v, moverFaixa = true) {
    v = limitar(v);
    const rel = camera.position.clone().sub(controles.target);
    const zoom = rel.length() / distancia(t);
    rel.normalize();
    t = v;
    posicionar(t);
    limitarZoom();
    controles.target.copy(centro(t));
    camera.position.copy(controles.target).addScaledVector(rel, Math.max(distancia(t) * zoom, controles.minDistance));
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
    if (controles.update(dt)) seguir = true;
    if (controles.autoRotate) seguir = true;
    if (seguir || sujo) { renderer.render(cena, camera); sujo = false; desenhados++; }
    // Um só pedido de quadro por vez: o evento "change" dos controles pode já ter pedido um (sem isso os laços se multiplicam)
    if (seguir && visivel && !quadro) quadro = requestAnimationFrame(desenhar);
  }
  controles.addEventListener('change', pedir);
  controles.addEventListener('start', () => { controles.autoRotate = false; esconderDica(); });

  new IntersectionObserver((itens) => {
    for (const i of itens) {
      visivel = i.isIntersecting;
      if (visivel) { ultimo = performance.now(); pedir(); }
      else if (el.dataset.estado === 'ativo') fechar(false); // saiu da tela: devolve o toque para a página
    }
  }).observe(el);

  // ---------- Nome da peça ao passar o mouse ou tocar ----------
  const raio3d = new Raycaster(), ponto = new Vector2();
  let destacada = null, timerEtiqueta = 0;
  function pecaEm(x, y) {
    const r = canvas.getBoundingClientRect();
    ponto.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raio3d.setFromCamera(ponto, camera);
    const hit = raio3d.intersectObject(modelo, true)[0];
    for (let o = hit && hit.object; o; o = o.parent) if (pecas.includes(o)) return o;
    return null;
  }
  function destacar(p, x, y) {
    if (p !== destacada) {
      if (destacada) destacada.userData.mats.forEach((m) => m.emissive && m.emissive.setHex(0x000000));
      if (p) p.userData.mats.forEach((m) => { if (m.emissive) { m.emissive.setHex(0x2b59c3); m.emissiveIntensity = 0.35; } });
      destacada = p;
      pedir();
    }
    if (!p) { etiqueta.hidden = true; return; }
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
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') destacar(null); }); // no toque, o pointerleave vem logo após o pointerup
  let toque = null;
  canvas.addEventListener('pointerdown', (e) => { toque = { x: e.clientX, y: e.clientY }; if (e.pointerType === 'mouse') destacar(null); });
  canvas.addEventListener('pointerup', (e) => {
    if (!toque || Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 6) return;
    destacar(pecaEm(e.clientX, e.clientY), e.clientX, e.clientY);
    clearTimeout(timerEtiqueta);
    if (e.pointerType !== 'mouse') timerEtiqueta = setTimeout(() => destacar(null), 2500);
  });

  // ---------- Modo ativo: o 3D captura o toque; "Fechar" devolve a rolagem ----------
  let timerDica = 0;
  function esconderDica() { clearTimeout(timerDica); dica.hidden = true; }
  function ativar() {
    el.dataset.estado = 'ativo';
    controles.enabled = true;
    controles.autoRotate = false;
    btnVer.hidden = true;
    btnFechar.hidden = false;
    btnFechar.focus({ preventScroll: true });
    dica.textContent = dedo ? 'Arraste para girar. Use dois dedos para aproximar.' : 'Arraste para girar. Use a rodinha do mouse para aproximar.';
    dica.hidden = false;
    clearTimeout(timerDica);
    timerDica = setTimeout(esconderDica, 3500);
    pedir();
  }
  function fechar(focar = true) {
    el.dataset.estado = 'pronto';
    controles.enabled = false;
    destacar(null);
    esconderDica();
    btnFechar.hidden = true;
    btnVer.hidden = false;
    if (focar) btnVer.focus({ preventScroll: true });
  }
  btnFechar.addEventListener('click', () => fechar());
  // Esc no documento: depois de clicar no canvas o foco vai para a página, não para a figura
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.dataset.estado === 'ativo') fechar(); });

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

  canvas.setAttribute('role', 'img');
  const tipos = [...new Set(pecas.map((p) => p.userData.rotulo))];
  canvas.setAttribute('aria-label', `Modelo 3D com ${pecas.length} peças: ${tipos.slice(0, 8).join(', ')}${tipos.length > 8 ? ' e outras' : ''}.`);
  palco.prepend(canvas);
  definir(0);
  renderer.compile(cena, camera);
  el.dataset.estado = 'pronto';
  return { ativar, fechar, alternar, definir, renderer, pecas: () => pecas.map((p) => p.userData.rotulo) };
}
