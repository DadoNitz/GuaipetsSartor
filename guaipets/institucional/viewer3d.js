/* Guaipets — visualizador das caminhas: dados, imagem parada e carga sob demanda do 3D.
   Este arquivo é leve e não importa o Three.js. A cena (cena3d.js, malha e texturas) só é baixada quando o palco
   está perto de aparecer. Até ela ficar pronta, e sempre que não houver WebGL 2 ou a pessoa preferir menos movimento,
   fica a imagem parada (img/3d/), feita com a mesma cena, a mesma câmera e o mesmo enquadramento.
   Os caminhos locais são resolvidos a partir deste arquivo, então funciona em qualquer página. */
const BASE = new URL('./', import.meta.url).href;
const local = (p) => BASE + p;
const CDN = 'https://d2ol7oe51mr4n9.cloudfront.net/user_3Fl1LEZFXzzsah8SKDLWeAM5ZmC/';
export const MODELOS = [
  { id: 'patchwork', forma: 'ret', pele: 'patchwork', debrum: 0x2a211d, linha: 'Linha Trabalhada', nome: 'Retangular Patchwork', thumb: CDN + 'd2a086c9-93b6-4956-a2c3-3afb039def7b.jpg', desc: 'Recortes de couro malhado em chevron, borda debruada e almofada central em tecido preto.', specs: [['Formato', 'Retangular'], ['Acabamento', 'Patchwork'], ['Pele', 'Malhada natural']] },
  { id: 'redonda', forma: 'red', pele: 'chevron', debrum: 0x161414, semVivo: true, linha: 'Linha Trabalhada', nome: 'Redonda Chevron', thumb: CDN + 'c7b735d1-df32-4304-be35-6da092be9d0d.jpg', desc: 'Formato ninho, laterais altas em patchwork chevron preto e branco para o pet se enrolar.', specs: [['Formato', 'Redonda'], ['Acabamento', 'Patchwork chevron'], ['Pele', 'Preto e branco']] },
  { id: 'laranja', forma: 'ret', pele: 'laranja', debrum: 0x1c2a48, linha: 'Linha Tingida', nome: 'Retangular Laranja', thumb: CDN + '842faed1-dffc-4981-835a-6e4b980607f0.jpg', desc: 'Pelo longo com tingimento laranja intenso e debrum em couro marinho.', specs: [['Formato', 'Retangular'], ['Acabamento', 'Liso'], ['Pele', 'Tingimento especial']] },
  { id: 'malhada', forma: 'ret', pele: 'malhada', debrum: 0x161414, linha: 'Linha Exclusiva', nome: 'Retangular Malhada', thumb: local('img/pele-malhada.jpg'), desc: 'Pele malhada marrom e branca, única em cada peça, com debrum em couro preto.', specs: [['Formato', 'Retangular'], ['Acabamento', 'Liso'], ['Pele', 'Exclusiva']] },
  { id: 'cinza', forma: 'ret', pele: 'cinza', debrum: 0x161414, linha: 'Linha Lisa', nome: 'Retangular Cinza', thumb: local('img/pele-cinza.jpg'), desc: 'Pelo curto cinza mesclado, discreta e fácil de combinar.', specs: [['Formato', 'Retangular'], ['Acabamento', 'Liso'], ['Pele', 'Cinza natural']] },
  { id: 'verde', forma: 'ret', pele: 'verde', debrum: 0x14110f, linha: 'Linha Tingida', nome: 'Retangular Verde', thumb: local('img/pele-verde.jpg'), desc: 'Pelo longo tingido em verde profundo com debrum em couro escuro.', specs: [['Formato', 'Retangular'], ['Acabamento', 'Liso'], ['Pele', 'Tingimento especial']] },
];

const NOMES = { malhada: 'pele malhada marrom e branca', cinza: 'pelo curto cinza mesclado', laranja: 'pelo longo tingido de laranja', verde: 'pelo longo tingido de verde profundo', patchwork: 'patchwork de couro malhado em chevron', chevron: 'patchwork preto e branco em chevron' };
const descrever = (m) => `Caminha ${m.forma === 'red' ? 'redonda, em formato de ninho' : 'retangular'}, em ${m.descricao || NOMES[m.pele]}${m.semVivo ? '' : ', com cordão de couro na borda'} e almofada de tecido preto`;
const rotulo = (m) => `${descrever(m)}. Visualização em 3D: use as setas para girar, mais e menos para aproximar e afastar, Home para voltar ao início.`;

const temWebGL = () => { try { const c = document.createElement('canvas').getContext('webgl2'); if (!c) return false; c.getExtension('WEBGL_lose_context')?.loseContext(); return true; } catch (e) { return false; } };
const semPressa = (f) => { const ir = () => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 200)); document.readyState === 'complete' ? ir() : addEventListener('load', ir, { once: true }); };

export function criarVisualizador(palco) {
  const poster = palco.querySelector('.poster'), base = poster.querySelector('img'), menor = poster.querySelector('source'), selo = palco.querySelector('.selo-3d'), dica = palco.querySelector('.dica');
  const vivo = new Image(); vivo.alt = ''; vivo.className = 'poster-vivo'; vivo.setAttribute('aria-hidden', 'true'); poster.append(vivo);
  let cena = null, modelo = null, pedida = false, fora = false;
  poster.hidden = false; palco.dataset.modo = 'imagem';

  function pintar(m) {
    const forma = m.forma, src = local(`img/3d/${forma}-${m.pele}${m.tinta ? '-' + m.tinta.slice(1) : ''}${m.semVivo ? '-sem-vivo' : ''}.webp`);
    const pequena = src.replace('.webp', '-m.webp'); // versão do celular, pedida pelo <source> da página
    if (new URL(menor.srcset, location.href).href !== pequena) menor.srcset = pequena;
    if (base.src !== src) base.src = src;
    base.alt = descrever(m) + '.';
    const cor = { 0x4e2e27: 'cafe', 0x9a6234: 'caramelo', 0x1c2a48: 'marinho' }[m.debrum]; // o preto já está na imagem de base
    vivo.hidden = !cor || !!m.semVivo; if (!vivo.hidden) vivo.src = local(`img/3d/vivo-${forma}-${cor}${matchMedia(menor.media).matches ? '-m' : ''}.webp`);
    poster.style.setProperty('--tam', m.escala || 1);
  }
  function soImagem() {
    fora = true; cena = null; palco.dataset.modo = 'imagem'; poster.hidden = false; poster.style.opacity = '';
    if (selo) selo.textContent = 'Imagem ilustrativa'; if (dica) dica.hidden = true; if (modelo) pintar(modelo);
  }
  async function carregar() {
    if (pedida || fora) return; pedida = true;
    if (!temWebGL()) { soImagem(); return; }
    try {
      const { criarCena } = await import('./cena3d.js'); if (fora) return;
      const c = criarCena(palco, { rotulo, falhou: soImagem });
      cena = c; let m; do { m = modelo; await c.mostrar(m); } while (m !== modelo); // a escolha pode mudar durante a carga
      if (fora) return; palco.dataset.modo = '3d';
      // a imagem parada some por cima da cena já desenhada no mesmo enquadramento
      const some = poster.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' });
      await some.finished; poster.hidden = !fora; some.cancel();
    } catch (e) { console.warn('3D indisponível', e); if (cena) cena.encerrar(); soImagem(); }
  }

  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  if (calmo.matches || !window.WebGL2RenderingContext) soImagem();
  else { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); semPressa(carregar); } }, { rootMargin: '300px 0px' }); io.observe(palco); }
  calmo.addEventListener?.('change', () => { if (calmo.matches && !fora) { cena?.encerrar(); soImagem(); } });

  return {
    mostrar(m) {
      modelo = m;
      if (palco.dataset.modo === '3d') cena.mostrar(m).catch((e) => { console.warn('3D indisponível', e); cena?.encerrar(); soImagem(); });
      else pintar(m);
    },
  };
}
