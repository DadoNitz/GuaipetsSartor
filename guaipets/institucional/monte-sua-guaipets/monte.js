/* Monte sua Guaipets — configurador: modelo, material, cor, borda e tamanho, com prévia 3D ao vivo.
   A combinação fica na URL (?modelo=ret&material=tingido&cor=laranja...) para ser compartilhada,
   e o pedido sai pronto no WhatsApp. */
import { criarVisualizador } from '../viewer3d.js';

const WHATS = '5551991341212';
const TEX = new URL('../tex/', import.meta.url).href;
const CDN = 'https://d2ol7oe51mr4n9.cloudfront.net/user_3Fl1LEZFXzzsah8SKDLWeAM5ZmC/';

const MODELOS = [
  { id: 'ret', nome: 'Retangular', desc: 'Laterais baixas para apoiar a cabeça. Para quem dorme esticado.',
    icone: '<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="58" height="34" rx="9"/><rect x="13" y="13" width="38" height="18" rx="4"/></svg>' },
  { id: 'red', nome: 'Redonda (ninho)', desc: 'Laterais altas para o pet se enrolar e se sentir protegido.',
    icone: '<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="1.5"><ellipse cx="32" cy="22" rx="27" ry="19"/><ellipse cx="32" cy="22" rx="15" ry="10"/></svg>' },
];

/* pele: textura do viewer3d; tinta: recolore a pele-base (tingimento sob medida); amostra: imagem da bolinha */
const MATERIAIS = [
  { id: 'natural', nome: 'Couro com pelo natural', desc: 'As cores da própria pele. Cada peça é única.',
    cores: [
      { id: 'malhada', nome: 'Malhada', pele: 'malhada', rep: 3.5, amostra: TEX + 'malhada.jpg' },
      { id: 'cinza', nome: 'Cinza mesclado', pele: 'cinza', rep: 4.5, amostra: TEX + 'cinza.jpg' },
      { id: 'preto', nome: 'Preto', pele: 'cinza', rep: 4.5, tinta: '#3a3330' },
    ] },
  { id: 'tingido', nome: 'Pelo tingido', desc: 'Tingimento especial, em cores para combinar com o ambiente.',
    cores: [
      { id: 'laranja', nome: 'Laranja', pele: 'laranja', rep: 4.5, amostra: TEX + 'laranja.jpg' },
      { id: 'verde', nome: 'Verde profundo', pele: 'verde', rep: 4.5, amostra: TEX + 'verde.jpg' },
      { id: 'mostarda', nome: 'Mostarda', pele: 'cinza', rep: 4.5, tinta: '#d9a21a' },
      { id: 'caramelo', nome: 'Caramelo', pele: 'cinza', rep: 4.5, tinta: '#b9783f' },
      { id: 'marinho', nome: 'Azul-marinho', pele: 'cinza', rep: 4.5, tinta: '#34466f' },
      { id: 'vinho', nome: 'Vinho', pele: 'cinza', rep: 4.5, tinta: '#7a2a36' },
    ] },
  { id: 'patchwork', nome: 'Couro trabalhado (patchwork)', desc: 'Recortes de couro com pelo costurados à mão.',
    cores: [
      { id: 'malhado-chevron', nome: 'Malhado em chevron', pele: 'patchwork', rep: 5, amostra: TEX + 'patchwork.jpg' },
      { id: 'preto-branco', nome: 'Preto e branco', pele: 'chevron', rep: 4, amostra: TEX + 'chevron.jpg' },
    ] },
];

const BORDAS = [
  { id: 'preto', nome: 'Preto', cor: 0x161414 },
  { id: 'cafe', nome: 'Café', cor: 0x4e2e27 },
  { id: 'caramelo', nome: 'Caramelo', cor: 0x9a6234 },
  { id: 'marinho', nome: 'Marinho', cor: 0x1c2a48 },
];

const TAMANHOS = [
  { id: 'p', nome: 'P', desc: 'Porte pequeno', escala: 0.8 },
  { id: 'm', nome: 'M', desc: 'Porte médio', escala: 1 },
  { id: 'g', nome: 'G', desc: 'Porte grande', escala: 1.16 },
];

const $ = (s) => document.querySelector(s);
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/* estado inicial: o que vier na URL, senão a combinação padrão */
const q = new URLSearchParams(location.search);
const achar = (lista, id) => lista.find(x => x.id === id);
const estado = {
  modelo: achar(MODELOS, q.get('modelo')) || MODELOS[0],
  material: achar(MATERIAIS, q.get('material')) || MATERIAIS[0],
  borda: achar(BORDAS, q.get('borda')) || BORDAS[0],
  tamanho: achar(TAMANHOS, q.get('tamanho')) || TAMANHOS[1],
};
estado.cor = achar(estado.material.cores, q.get('cor')) || estado.material.cores[0];

/* ---- 3D ---- */
const palco = $('#palco'), poster = $('#poster');
let v = null;
try { v = criarVisualizador(palco); poster.hidden = true; } catch (e) { console.warn('3D indisponível', e); $('#dica').hidden = true; }

/* ---- montagem dos controles ---- */
function radio(el, selecionado) {
  el.setAttribute('role', 'radio');
  el.setAttribute('aria-checked', selecionado);
  el.type = 'button';
  return el;
}
function grupo(container, itens, chave, desenhar) {
  container.setAttribute('role', 'radiogroup');
  container.innerHTML = '';
  itens.forEach(item => {
    const b = radio(document.createElement('button'), estado[chave] === item);
    desenhar(b, item);
    b.addEventListener('click', () => { escolher(chave, item); });
    container.appendChild(b);
  });
  /* setas do teclado entre as opções do grupo */
  container.onkeydown = (e) => {
    const bs = [...container.querySelectorAll('[role=radio]')], i = bs.indexOf(document.activeElement);
    if (i < 0) return;
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault(); const n = bs[(i + d + bs.length) % bs.length]; n.focus(); n.click();
  };
}
function fundoAmostra(b, cor) {
  if (cor.tinta) { b.style.backgroundImage = `url(${TEX}cinza.jpg)`; b.style.backgroundColor = cor.tinta; b.style.backgroundBlendMode = 'multiply'; b.style.filter = 'saturate(1.3) brightness(1.25)'; }
  else b.style.backgroundImage = `url(${cor.amostra})`;
}

function desenharControles() {
  grupo($('#opModelo'), MODELOS, 'modelo', (b, m) => {
    b.className = 'op modelo-op'; b.innerHTML = `${m.icone}<span><b>${m.nome}</b><small>${m.desc}</small></span>`;
  });
  grupo($('#opMaterial'), MATERIAIS, 'material', (b, m) => {
    b.className = 'op';
    const amostra = m.cores[0];
    b.innerHTML = `<span class="amostra" aria-hidden="true" style="pointer-events:none;width:42px;height:42px;flex:none"></span><span><b>${m.nome}</b><small>${m.desc}</small></span>`;
    fundoAmostra(b.firstChild, amostra);
  });
  grupo($('#opCor'), estado.material.cores, 'cor', (b, c) => {
    b.className = 'amostra'; b.title = c.nome; b.setAttribute('aria-label', c.nome); fundoAmostra(b, c);
  });
  grupo($('#opBorda'), BORDAS, 'borda', (b, c) => {
    b.className = 'amostra'; b.title = c.nome; b.setAttribute('aria-label', 'Borda ' + c.nome); b.style.background = hex(c.cor);
  });
  grupo($('#opTamanho'), TAMANHOS, 'tamanho', (b, t) => {
    b.className = 'op tam'; b.innerHTML = `<b>${t.nome}</b><small>${t.desc}</small>`;
  });
}

function escolher(chave, item) {
  if (estado[chave] === item) return;
  estado[chave] = item;
  if (chave === 'material') estado.cor = item.cores[0];
  desenharControles(); atualizar();
  const sel = document.querySelector(`[data-passo=${chave}] [aria-checked=true]`); if (sel) sel.focus({ preventScroll: true });
}

function linkAtual() {
  const p = new URLSearchParams({ modelo: estado.modelo.id, material: estado.material.id, cor: estado.cor.id, borda: estado.borda.id, tamanho: estado.tamanho.id });
  return location.origin + location.pathname + '?' + p;
}

function atualizar() {
  const { modelo, material, cor, borda, tamanho } = estado;
  $('#vModelo').textContent = modelo.nome;
  $('#vMaterial').textContent = material.nome;
  $('#vCor').textContent = cor.nome;
  $('#vBorda').textContent = borda.nome;
  $('#vTamanho').textContent = `${tamanho.nome} · ${tamanho.desc.toLowerCase()}`;
  $('#nomeConfig').textContent = `${modelo.nome.replace(' (ninho)', '')} ${cor.nome}`;

  $('#resumo').innerHTML = [
    ['Modelo', modelo.nome], ['Material', material.nome], ['Cor', cor.nome], ['Borda', borda.nome], ['Tamanho', `${tamanho.nome} (${tamanho.desc.toLowerCase()})`],
  ].map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('');

  const link = linkAtual();
  history.replaceState(null, '', link);
  const msg = `Olá! Montei a minha Guaipets no site:\n\n• Modelo: ${modelo.nome}\n• Material: ${material.nome}\n• Cor: ${cor.nome}\n• Borda: ${borda.nome}\n• Tamanho: ${tamanho.nome} (${tamanho.desc.toLowerCase()})\n\nPode me passar o valor e o prazo?\n${link}`;
  $('#pedir').href = `https://wa.me/${WHATS}?text=${encodeURIComponent(msg)}`;

  if (v) v.mostrar({ forma: modelo.id, pele: cor.pele, rep: cor.rep, tinta: cor.tinta, debrum: borda.cor, escala: tamanho.escala });
  else { poster.hidden = false; }
}

$('#copiar').addEventListener('click', async (e) => {
  const b = e.currentTarget, antes = b.textContent;
  try { await navigator.clipboard.writeText(linkAtual()); b.textContent = 'Link copiado'; }
  catch (err) { prompt('Copie o link da sua Guaipets:', linkAtual()); }
  setTimeout(() => b.textContent = antes, 2200);
});

desenharControles(); atualizar();
