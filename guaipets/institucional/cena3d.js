/* Guaipets — cena 3D das caminhas. Só é baixada quando o palco está perto de aparecer (ver viewer3d.js).
   Malha: models/*.glb, com corpo, vivo (cordão da borda), almofada e base separados.
   Pele: tex/3d/*.webp, montadas a partir das fotos reais, com camadas finas de pelo (shell fur).
   A cama fica parada e a câmera gira em volta; por isso a oclusão (cor R) e a sombra da luz principal (cor G)
   já vêm assadas nos vértices, e não há sombra calculada a cada quadro. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const local = (p) => new URL(p, import.meta.url).href;

/* rep: quantas vezes a textura dá a volta na cama; asp: altura/largura da textura;
   pelo: comprimento; brilho: reflexo ao longo do fio; estica: alonga o fio; onda: quanto o sentido varia; deita: quanto o fio se inclina; dir: sentido do fio (x acompanha a borda, y desce);
   fio: fios por volta do mapa; ganho: ajuste de exposição medido contra a foto */
const PELES = {
  malhada: { rep: { ret: 4, red: 4 }, asp: .5, pelo: .015, deita: 2.3, dir: [.1, 1], fio: 42, ganho: 1.0 },
  cinza: { rep: { ret: 7, red: 7 }, asp: 1, pelo: .0085, deita: 3.2, dir: [.62, 1], fio: 50, estica: .34, onda: .4, ganho: .93, brilho: 1.5, media: .186 },
  laranja: { rep: { ret: 3, red: 3 }, asp: .5, pelo: .062, deita: 1.9, dir: [-.6, 1], fio: 25, ganho: 1.0, brilho: .8 },
  verde: { rep: { ret: 6, red: 6 }, asp: 1, pelo: .05, deita: 2.1, dir: [.12, 1], fio: 26, ganho: .92, brilho: 1.7 },
  patchwork: { rep: { ret: 5, red: 3 }, asp: 1.125, pelo: .0045, deita: 1.6, dir: [.5, 1], fio: 44, ganho: 1.0 },
  chevron: { rep: { ret: 2, red: 2 }, asp: .5, pelo: .0045, deita: 1.6, dir: [.3, 1], fio: 44, ganho: 1.0, arquivo: { ret: 'chevron-ret', red: 'chevron-red' } },
};
/* o preto da amostra puxa para o marrom; na foto real (cama-preta.jpg) a pele é preta */
const NA_FOTO = { '#3a3330': '#211f1f' };
const FORMAS = { ret: 'retangular', red: 'redonda' };

const LUZ = /* glsl */`
  const vec3 LP = vec3(.5181, .7939, .3176);              // luz principal (a mesma direção usada para assar a sombra)
  const vec3 COR_LP = vec3(1.0, .982, .96);
  vec3 ambiente(vec3 n) {
    vec3 c = mix(vec3(.385, .37, .355), vec3(.71, .712, .715), n.y * .5 + .5);
    return c + vec3(.17, .165, .155) * max(0., dot(n, normalize(vec3(-.75, .25, .6)))) + vec3(.13, .115, .10) * max(0., dot(n, normalize(vec3(-.3, .3, -.9))));
  }
  float suave(float x, float w) { return max(0., (x + w) / (1. + w)); }
  vec3 fechar(vec3 c) { // só comprime os brancos, sem mexer no tom
    float p = max(c.r, max(c.g, c.b)); if (p < .76) return c;
    float d = .24, np = 1. - d * d / (p + d - .76); return mix(vec3(np), c * np / p, 1. / (.12 * (p - np) + 1.));
  }`;

const VERT = /* glsl */`
  attribute vec3 color; attribute vec4 tangent;
  uniform float uPer, uPelo, uN, uCam; uniform vec4 uUv;
  varying vec2 vUvm; varying vec3 vN, vT, vB, vP; varying vec2 vLuz; varying float vH;
  void main() {
    vUvm = uv * uUv.xy + uUv.zw; vLuz = color.rg; vec3 p = position; vH = 0.;
    #ifdef PELO
      vH = uCam > .5 ? (float(gl_InstanceID) + 1.) / uN : 0.;
      float comp = uPelo * mix(.3, 1., smoothstep(0., .07, abs(vUvm.y)));   // aparado junto do cordão
      p += normal * comp * vH; p.y = max(.001, p.y - comp * .35 * vH * vH);
      vB = normalize(tangent.xyz); vT = cross(vB, normal) * tangent.w;
    #endif
    vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = normalize(normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG_PELO = /* glsl */`
  uniform sampler2D uMapa, uFios; uniform vec2 uRep, uDir; uniform vec3 uTinta; uniform float uTem, uMedia, uGanho, uPelo, uDeita, uFio, uPer, uN, uBri, uEst, uOnda;
  varying vec2 vUvm; varying vec3 vN, vT, vB, vP; varying vec2 vLuz; varying float vH;
  ${LUZ}
  void main() {
    // desloca cada pixel uma fração de camada, para os degraus entre camadas não aparecerem de perto
    float nivel = vH > 0. ? clamp(vH + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / uN, .001, 1.) : 0.;
    float volta = vUvm.x / uPer * 6.28318;
    vec2 dir = normalize(uDir + uOnda * vec2(.30 * sin(volta * 5. + 2.5 * sin(vUvm.y * 6.)) + .16 * sin(volta * 13. + vUvm.y * 11.), 0.));
    float comp = uPelo * mix(.3, 1., smoothstep(0., .07, abs(vUvm.y)));
    vec2 raiz = vUvm - dir * comp * uDeita * pow(nivel, 1.35);
    vec2 q = vec2(raiz.x - raiz.y * uDir.x / uDir.y, raiz.y * uEst) * uFio / uPer;
    vec4 f = texture2D(uFios, q);
    float tufo = texture2D(uFios, vec2(raiz.x / uPer * 5., raiz.y * .5)).a;
    float altura = f.r * mix(.72, 1.12, tufo);
    float a = 1.;
    if (vH > 0.) { float e = fwidth(altura) * .7 + .03; a = smoothstep(nivel - e, nivel + e, altura); if (a < .12) discard; }
    vec3 cor = texture2D(uMapa, raiz * uRep).rgb;
    if (uTem > .5) { float l = dot(cor, vec3(.2126, .7152, .0722)) / uMedia; cor = uTinta * pow(l, .62); }
    cor *= uGanho * mix(.80, 1.20, f.g * vH + .5 * (1. - vH));
    cor *= mix(.46, 1.16, pow(nivel, .8));                    // raiz mais escura que a ponta
    vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
    vec3 T = normalize(vB * dir.y + vT * dir.x + N * .35);  // sentido do fio
    float ao = mix(vLuz.r * vLuz.r, vLuz.r, .45), tl = dot(T, LP), d = mix(suave(dot(N, LP), .35), sqrt(max(0., 1. - tl * tl)) * suave(dot(N, LP), .55), .45);
    vec3 c = cor * (ambiente(N) * ao + COR_LP * d * vLuz.g * .92);
    float th = dot(T, normalize(LP + V)), br = pow(sqrt(max(0., 1. - th * th)), 26.) * vLuz.g * suave(dot(N, LP), .2);
    // o pelo curto e assentado tem um segundo reflexo, largo e fraco, que acompanha a curva da cama
    br += max(0., uBri - 1.) * .10 * pow(max(0., dot(N, normalize(LP + V))), 5.) * vLuz.g;
    float borda = pow(1. - max(0., dot(N, V)), 3.);
    c += (cor * .5 + .014) * br * vH * uBri * (.45 + 1.1 * f.g) + cor * borda * vH * ao * .28;
    gl_FragColor = vec4(fechar(c), a);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
  }`;

const FRAG_COURO = /* glsl */`
  uniform sampler2D uFios; uniform vec3 uCor; uniform float uGrao, uRelevo, uBrilho, uAsp;
  varying vec2 vUvm; varying vec3 vN, vP; varying vec2 vLuz;
  ${LUZ}
  void main() {
    vec2 q = vUvm * uGrao; vec4 g = texture2D(uFios, q); float h = g.b * .8 + texture2D(uFios, q * 2.7).b * .2;
    vec3 N = normalize(vN), dx = dFdx(vP), dy = dFdy(vP), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
    float some = 1. - smoothstep(.12, .5, length(fwidth(q)) * 32.);
    N = normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * uRelevo * some);
    vec3 V = normalize(cameraPosition - vP), H = normalize(LP + V); float ao = vLuz.r * vLuz.r;
    vec3 c = uCor * mix(.82, 1.1, h) * (ambiente(N) * ao + COR_LP * suave(dot(N, LP), .12) * vLuz.g * .92);
    float fr = .04 + .96 * pow(1. - max(0., dot(N, V)), 5.);
    vec3 R = reflect(-V, N);
    c += uBrilho * (vec3(1., .97, .93) * pow(max(0., dot(N, H)), uAsp) * vLuz.g * .30 + ambiente(R) * smoothstep(-.1, .8, R.y) * fr * ao * .9);
    gl_FragColor = vec4(fechar(c), 1.);
    #include <colorspace_fragment>
  }`;

/* almofada: tecido preto fosco. Trama simples (fio por cima, fio por baixo) que só aparece de perto; de longe ficam a irregularidade
   leve dos fios e a luz macia, sem reflexo de couro. */
const FRAG_TECIDO = /* glsl */`
  uniform sampler2D uFios; uniform vec3 uCor; uniform float uGrao, uRelevo;
  varying vec2 vUvm; varying vec3 vN, vP; varying vec2 vLuz;
  ${LUZ}
  void main() {
    vec2 p = vUvm * uGrao, c = floor(p), f = fract(p) - .5; float px = max(length(dFdx(p)), length(dFdy(p))), some = 1. - smoothstep(.22, .6, px);
    float cima = mod(c.x + c.y, 2.);                       // qual dos dois fios passa por cima neste ponto
    vec2 d = mix(f.xy, f.yx, cima);                        // d.x atravessa o fio, d.y corre ao longo dele
    float alt = sqrt(max(0., 1. - 3.4 * d.x * d.x)) * (1. - 1.5 * d.y * d.y);
    vec2 inc = vec2(-3.4 * d.x, -2.2 * d.y); inc = mix(inc, inc.yx, cima);
    float fioA = texture2D(uFios, vUvm * vec2(1.9, 1.3)).g, fioB = texture2D(uFios, vUvm.yx * vec2(1.9, 1.3) + .37).g;
    vec3 N = normalize(normalize(vN) * vec3(2.1, 1., 2.1)), V = normalize(cameraPosition - vP), X = normalize(vec3(1., 0., 0.) - N * N.x), Z = normalize(cross(X, N));
    vec3 Nf = normalize(N - (X * inc.x + Z * inc.y) * uRelevo * some);
    float ao = vLuz.r * vLuz.r, tom = mix(.89, 1.11, .5 * (fioA + fioB)) * mix(1., mix(.66, 1.16, alt), some);
    vec3 l = uCor * tom * (ambiente(Nf) * ao + COR_LP * suave(dot(Nf, LP), .04) * vLuz.g * .92);
    l += uCor * pow(1. - max(0., dot(N, V)), 3.) * ao * .35;  // penugem do tecido contra a luz
    l += vec3(.017, .0166, .016) * pow(max(0., dot(Nf, normalize(LP + V))), 5.) * vLuz.g * tom;  // luz larga e fraca, só para o volume e as dobras aparecerem
    gl_FragColor = vec4(fechar(l), 1.);
    #include <colorspace_fragment>
  }`;

/* mapa de fios, gerado uma vez, em fatias curtas para não travar a página: R altura do fio, G variação por fio, B grão do couro, A tufos */
async function mapaFios(n = 512) {
  const d = new Uint8Array(n * n * 4); let s = 7;
  const al = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
  const cel = (cx, cy) => ({ cx, cy, p: Float32Array.from({ length: cx * cy * 4 }, al) });
  const fios = cel(72, 13), grao = cel(34, 34), tufo = Float32Array.from({ length: 256 }, al);
  const passo = (t) => t * t * (3 - 2 * t);
  let t0 = performance.now();
  for (let y = 0; y < n; y++) {
    if (performance.now() - t0 > 7) { await new Promise(r => setTimeout(r)); t0 = performance.now(); }
    for (let x = 0; x < n; x++) {
    let alt = 0, id = 0; const fx = x / n * fios.cx, fy = y / n * fios.cy, ix = fx | 0, iy = fy | 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (((iy + j + fios.cy) % fios.cy) * fios.cx + (ix + i + fios.cx) % fios.cx) * 4;
      const dx = (ix + i + .15 + .7 * fios.p[k] - fx) / .74, dy = (iy + j + .1 + .8 * fios.p[k + 1] - fy) / .92, h = (.55 + .45 * fios.p[k + 2]) * (1 - (dx * dx + dy * dy));
      if (h > alt) { alt = h; id = fios.p[k + 3]; }
    }
    let f1 = 9, f2 = 9; const gx = x / n * grao.cx, gy = y / n * grao.cy, ax = gx | 0, ay = gy | 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (((ay + j + grao.cy) % grao.cy) * grao.cx + (ax + i + grao.cx) % grao.cx) * 4, e = Math.hypot(ax + i + grao.p[k] - gx, ay + j + grao.p[k + 1] - gy);
      if (e < f1) { f2 = f1; f1 = e; } else if (e < f2) f2 = e;
    }
    const tx = x / n * 16, ty = y / n * 16, t = (a, b) => tufo[(b & 15) * 16 + (a & 15)], u = passo(tx % 1), v = passo(ty % 1), a = tx | 0, b = ty | 0;
    const tu = (t(a, b) * (1 - u) + t(a + 1, b) * u) * (1 - v) + (t(a, b + 1) * (1 - u) + t(a + 1, b + 1) * u) * v, o = (y * n + x) * 4;
    d[o] = alt * 255; d[o + 1] = id * 255; d[o + 2] = Math.min(1, (f2 - f1) * 2.2) * 255; d[o + 3] = tu * 255;
    }
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const TOQUE = matchMedia('(pointer: coarse)').matches;
/* do mais bonito ao mais leve; desce sozinho se o aparelho não acompanhar */
const NIVEIS = [{ dpr: 2, camadas: 22 }, { dpr: 1.5, camadas: 16 }, { dpr: 1.25, camadas: 12 }, { dpr: 1, camadas: 9 }, { dpr: .8, camadas: 6 }];
const FOV = 26, ALVO = new THREE.Vector3(0, .17, 0), INICIO = new THREE.Vector3(2.75, 2.3, 4.42);

export function criarCena(palco, { rotulo = () => '', falhou = () => {}, nivel = TOQUE ? 1 : 0, girar = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const tela = renderer.domElement; tela.className = 'cena3d'; tela.tabIndex = 0; tela.setAttribute('role', 'application');
  palco.prepend(tela);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .1, 30); camera.position.copy(INICIO);
  const grupo = new THREE.Group(); scene.add(grupo);

  /* ---- controles: arrastar gira; no toque, o gesto vertical continua rolando a página ---- */
  const controls = new OrbitControls(camera, tela);
  tela.style.touchAction = 'pan-y';
  Object.assign(controls, { enableDamping: true, dampingFactor: .07, enablePan: false, enableZoom: false, minPolarAngle: .12, maxPolarAngle: Math.PI / 2 - .04, rotateSpeed: .8, autoRotateSpeed: .7, zoomSpeed: .8 });
  controls.target.copy(ALVO); const D0 = INICIO.distanceTo(ALVO); controls.minDistance = D0 * .32; controls.maxDistance = D0 * 1.25;
  let volta, solto = false;
  const parar = () => { controls.autoRotate = false; clearTimeout(volta); };
  const retomar = () => { clearTimeout(volta); volta = setTimeout(() => { controls.autoRotate = girar; }, 6000); };
  controls.addEventListener('start', parar); controls.addEventListener('end', retomar);
  /* a roda só aproxima depois de clicar na caminha; antes disso, a página rola normalmente */
  const rodaLivre = (sim) => { solto = sim; controls.enableZoom = sim || TOQUE; tela.toggleAttribute('data-lenis-prevent-wheel', sim); };
  rodaLivre(false);
  tela.addEventListener('pointerdown', () => rodaLivre(true)); tela.addEventListener('pointerleave', () => rodaLivre(false));
  tela.addEventListener('blur', () => rodaLivre(false));
  const esf = new THREE.Spherical(), des = new THREE.Vector3(); let meta = null;
  tela.addEventListener('keydown', (e) => {
    const p = { ArrowLeft: [-.3, 0, 1], ArrowRight: [.3, 0, 1], ArrowUp: [0, -.16, 1], ArrowDown: [0, .16, 1], '+': [0, 0, .85], '=': [0, 0, .85], '-': [0, 0, 1.18], Home: 0 }[e.key];
    if (p === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); parar(); retomar(); esf.setFromVector3(des.subVectors(camera.position, ALVO));
    if (!meta) meta = { t: esf.theta, p: esf.phi, r: esf.radius };
    if (p === 0) { const i = new THREE.Spherical().setFromVector3(INICIO.clone().sub(ALVO)); meta = { t: i.theta + Math.round((esf.theta - i.theta) / (2 * Math.PI)) * 2 * Math.PI, p: i.phi, r: i.radius }; }
    else { meta.t += p[0]; meta.p = Math.min(controls.maxPolarAngle, Math.max(controls.minPolarAngle, meta.p + p[1])); meta.r = Math.min(controls.maxDistance, Math.max(controls.minDistance, meta.r * p[2])); }
  });
  controls.addEventListener('start', () => { meta = null; });
  function teclado(dt) {
    if (!meta) return; esf.setFromVector3(des.subVectors(camera.position, ALVO)); const k = 1 - Math.exp(-dt * 11);
    let dt_ = meta.t - esf.theta; dt_ -= Math.round(dt_ / (2 * Math.PI)) * 2 * Math.PI;
    esf.theta += dt_ * k; esf.phi += (meta.p - esf.phi) * k; esf.radius += (meta.r - esf.radius) * k; camera.position.setFromSpherical(esf).add(ALVO);
    if (Math.abs(dt_) + Math.abs(meta.p - esf.phi) + Math.abs(meta.r - esf.radius) < .002) meta = null;
  }

  /* ---- materiais ---- */
  const comum = { uFios: { value: null } }, fiosProntos = mapaFios().then(t => { comum.uFios.value = t; });
  const uP = { ...comum, uMapa: { value: null }, uRep: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(0, 1) }, uTinta: { value: new THREE.Color() }, uTem: { value: 0 }, uMedia: { value: .18 }, uGanho: { value: 1 }, uPelo: { value: .02 }, uDeita: { value: 2 }, uFio: { value: 20 }, uPer: { value: 5 }, uN: { value: 16 }, uBri: { value: .5 }, uEst: { value: 1 }, uOnda: { value: 1 }, uUv: { value: new THREE.Vector4(5, 2, 0, -1) } };
  const furo = { vertexShader: VERT, fragmentShader: FRAG_PELO, defines: { PELO: '' } };
  const corpoMat = new THREE.ShaderMaterial({ ...furo, uniforms: { ...uP, uCam: { value: 0 } } });
  const peloMat = new THREE.ShaderMaterial({ ...furo, uniforms: { ...uP, uCam: { value: 1 } }, transparent: true, depthWrite: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const couro = (cor, grao, relevo, brilho, asp, uvm, frag = FRAG_COURO) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: { ...comum, uCor: { value: new THREE.Color(cor) }, uGrao: { value: grao }, uRelevo: { value: relevo }, uBrilho: { value: brilho }, uAsp: { value: asp }, uUv: { value: new THREE.Vector4(...uvm) }, uPer: { value: 1 }, uPelo: { value: 0 }, uN: { value: 1 }, uCam: { value: 0 } } });
  const mats = { corpo: corpoMat, vivo: couro(0x161414, 4.2, .0016, .8, 26, [8, 2, 0, -1]), almofada: couro(0x191818, 190, .3, 0, 1, [2, 2, -1, -1], FRAG_TECIDO), base: couro(0x0d0c0c, 2, 0, 0, 8, [2, 2, -1, -1]) };
  const chaoMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uS: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D uS;varying vec2 v;void main(){float s=texture2D(uS,v).r;vec2 b=smoothstep(vec2(0.),vec2(.16),v)*smoothstep(vec2(0.),vec2(.16),1.-v);s=max(0.,s-.03);gl_FragColor=vec4(.17,.11,.08,s*.78*b.x*b.y);}' });
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), chaoMat); chao.renderOrder = -1; grupo.add(chao);

  /* ---- carga ---- */
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), formas = {}, texturas = new Map(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  async function textura(url, srgb) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
    const t = new THREE.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }));
    t.flipY = false; t.wrapS = t.wrapT = srgb ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = srgb ? aniso : 1; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); return t;
  }
  function memo(mapa, k, fazer) { if (!mapa[k]) mapa[k] = fazer().catch(e => { delete mapa[k]; throw e; }); return mapa[k]; }
  function pele(arq) { // guarda só as últimas, para não encher a memória do celular
    let p = texturas.get(arq); texturas.delete(arq);
    if (!p) { p = textura(local(`tex/3d/${arq}.webp`), true); p.catch(() => texturas.delete(arq)); }
    texturas.set(arq, p);
    if (texturas.size > 5) { const [k, v] = texturas.entries().next().value; texturas.delete(k); v.then(t => { if (uP.uMapa.value !== t) t.dispose(); }, () => {}); }
    return p;
  }
  const forma = (f) => memo(formas, f, async () => {
    const [g, s] = await Promise.all([gltf.loadAsync(local(`models/${FORMAS[f]}.glb`)), textura(local(`models/sombra-${FORMAS[f]}.webp`), false)]);
    const o = new THREE.Group(), nos = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse(m => { if (m.isMesh) nos[m.name] = m; });
    const pecas = [];
    for (const [nome, mat] of Object.entries(mats)) { const m = new THREE.Mesh(nos[nome].geometry, mat); nos[nome].matrixWorld.decompose(m.position, m.quaternion, m.scale); m.name = nome; o.add(m); pecas.push(m); }
    // a malha vem quantizada: aplica a escala nos vértices, para o pelo ser calculado na medida certa
    for (const m of pecas) { m.updateMatrix(); const p = m.geometry.attributes.position, n = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); n.set([v.x, v.y, v.z], i * 3); } m.geometry.setAttribute('position', new THREE.BufferAttribute(n, 3)); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.frustumCulled = false; }
    const c = o.getObjectByName('corpo').geometry, ig = new THREE.InstancedBufferGeometry(); ig.setIndex(c.index); for (const k in c.attributes) ig.setAttribute(k, c.attributes[k]);
    const p = new THREE.Mesh(ig, peloMat); p.name = 'pelo'; p.frustumCulled = false; p.renderOrder = 2; o.add(p);
    return { o, sombra: s, per: g.scene.userData.perimetro || g.parser.json.scenes[0].extras.perimetro };
  });

  /* ---- quadros ---- */
  let n = nivel, atual = null, ativo = true, vivo = true, pedido = 0, escala = null, sujo = true, ultimo = 0, lentos = 0, contados = 0, soma = 0, medirApos = 0;
  function camadas() { const c = NIVEIS[n].camadas; uP.uN.value = c; for (const k in formas) formas[k].then(f => { f.o.getObjectByName('pelo').geometry.instanceCount = c; }, () => {}); if (atual) atual.o.getObjectByName('pelo').geometry.instanceCount = c; }
  function ajustar() {
    const w = palco.clientWidth, h = palco.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, NIVEIS[n].dpr)); renderer.setSize(w, h, false);
    // quadro de referência quadrado, igual ao da imagem parada (.poster img no site.css)
    const s = Math.min(w, h * 1.3); camera.aspect = w / h; camera.fov = 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * h / s) * 180 / Math.PI; camera.updateProjectionMatrix(); sujo = true; if (atual) desenhar();
  }
  const desenhar = () => { renderer.render(scene, camera); sujo = false; };
  const sair = (t) => 1 - Math.pow(1 - t, 3);
  function quadro(t) {
    if (!ativo || document.hidden || !atual) { ultimo = 0; return; }
    const bruto = ultimo ? t - ultimo : 16, dt = Math.min(.05, bruto / 1000); ultimo = t;
    // mede o ritmo real e baixa a qualidade se faltar fôlego
    if (t > medirApos && bruto < 4000) {
      soma += bruto; contados++;
      if (soma > 800 && contados > 1) {
        const m = soma / contados; soma = contados = 0;
        if (m > 24) {
          if (n === NIVEIS.length - 1) { if (m > 110 && ++lentos >= 2) { encerrar(); falhou(); return; } } // sem fôlego nem no mínimo: fica a imagem
          else if (m > 60 || ++lentos >= 2) { n = Math.min(NIVEIS.length - 1, n + (m > 60 ? 2 : 1)); lentos = 0; medirApos = t + 300; camadas(); ajustar(); }
        } else lentos = 0;
      }
    }
    if (escala) { const k = Math.min(1, (t - escala.t0) / 260), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; grupo.scale.setScalar(escala.de + (escala.para - escala.de) * e); if (k === 1) escala = null; sujo = true; }
    teclado(dt); if (controls.update(dt) || sujo) desenhar();
  }
  /* troca de pele ou de forma: a imagem anterior some por cima da nova, sem piscar */
  function esmaecer() {
    const c = document.createElement('canvas'); c.width = tela.width; c.height = tela.height; desenhar(); c.getContext('2d').drawImage(tela, 0, 0); c.className = 'cena3d-troca'; c.setAttribute('aria-hidden', 'true'); palco.querySelectorAll('.cena3d-troca').forEach(x => x.remove()); tela.after(c);
    c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' }).finished.then(() => c.remove(), () => c.remove());
  }
  async function mostrar(m) {
    const meu = ++pedido, p = PELES[m.pele], arq = p.arquivo ? p.arquivo[m.forma] : m.pele;
    const [f, t] = await Promise.all([forma(m.forma), pele(arq), fiosProntos]);
    if (meu !== pedido || !vivo) return false;
    const chave = [m.forma, m.pele, m.tinta, m.debrum, m.semVivo].join(), esc = m.escala || 1, primeira = !atual;
    if (!primeira && chave !== mostrar.chave) esmaecer(); mostrar.chave = chave;
    if (atual !== f) { if (atual) grupo.remove(atual.o); grupo.add(f.o); atual = f; chaoMat.uniforms.uS.value = f.sombra; }
    f.o.getObjectByName('vivo').visible = !m.semVivo; mats.vivo.uniforms.uCor.value.set(m.debrum);
    const rep = p.rep[m.forma];
    uP.uMapa.value = t; uP.uPer.value = f.per; uP.uUv.value.set(f.per, 2, 0, -1); uP.uRep.value.set(rep / f.per, rep / f.per / p.asp); uP.uDir.value.set(...p.dir);
    uP.uPelo.value = p.pelo; uP.uDeita.value = p.deita; uP.uFio.value = p.fio; uP.uGanho.value = p.ganho; uP.uBri.value = p.brilho || .5; uP.uEst.value = p.estica || 1; uP.uOnda.value = p.onda || 1;
    uP.uTem.value = m.tinta ? 1 : 0; if (m.tinta) { uP.uTinta.value.set(NA_FOTO[m.tinta] || m.tinta); uP.uMedia.value = p.media; uP.uGanho.value = .64; uP.uBri.value = 2.6; }
    tela.setAttribute('aria-label', rotulo(m)); camadas();
    if (primeira) { grupo.scale.setScalar(esc); await renderer.compileAsync(scene, camera); if (!vivo) return false; ajustar(); desenhar(); controls.autoRotate = false; if (girar) { clearTimeout(volta); volta = setTimeout(() => { controls.autoRotate = true; }, 1200); } renderer.setAnimationLoop(quadro); }
    else if (Math.abs(grupo.scale.x - esc) > .001) escala = { de: grupo.scale.x, para: esc, t0: performance.now() };
    sujo = true; medirApos = performance.now() + 700; soma = contados = 0; return meu === pedido;
  }

  const ro = new ResizeObserver(ajustar), io = new IntersectionObserver(es => { ativo = es[es.length - 1].isIntersecting; ultimo = 0; }); ro.observe(palco); io.observe(palco); ajustar();
  function encerrar() { if (!vivo) return; vivo = false; clearTimeout(volta); renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect(); controls.dispose(); renderer.dispose(); tela.remove(); }
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); encerrar(); falhou(); });
  return { mostrar, encerrar, camera, controls, desenhar, renderer, scene, ajustar, ALVO, uP, mats, estado: () => ({ nivel: n, ...NIVEIS[n] }) };
}
