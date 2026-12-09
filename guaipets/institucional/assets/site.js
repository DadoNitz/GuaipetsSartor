/* Guaipets — comportamento compartilhado: menu, cabeçalho, animações (GSAP + Lenis) */
(function () {
  const ano = document.getElementById('ano'); if (ano) ano.textContent = new Date().getFullYear();
  const topo = document.getElementById('topo');
  const onScroll = () => topo && topo.classList.toggle('solido', scrollY > 40 || !document.querySelector('.hero'));
  onScroll(); addEventListener('scroll', onScroll, { passive: true });

  const menu = document.querySelector('.menu-btn');
  if (menu) {
    menu.addEventListener('click', () => { const aberto = document.body.classList.toggle('menu-aberto'); menu.setAttribute('aria-expanded', aberto); });
    document.querySelectorAll('.nav ul a').forEach(a => a.addEventListener('click', () => { document.body.classList.remove('menu-aberto'); menu.setAttribute('aria-expanded', false); }));
  }

  function animar() {
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger); if (window.SplitText) gsap.registerPlugin(SplitText);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.Lenis) {
      const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
      document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const el = document.querySelector(a.getAttribute('href')); if (!el) return; e.preventDefault(); lenis.scrollTo(el, { offset: -70, duration: 1.5 }); }));
      if (location.hash) { let el = null; try { el = document.querySelector(location.hash); } catch (e) {} if (el) setTimeout(() => lenis.scrollTo(el, { offset: -70, immediate: true }), 50); }
    }
    const tituloPrincipal = document.querySelector('.hero h1, .pagina-topo h1');
    if (tituloPrincipal && window.SplitText) { const st = new SplitText(tituloPrincipal, { type: 'lines,words', linesClass: 'linha' }); gsap.from(st.words, { yPercent: 110, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .06, delay: .1 }); }
    const apoio = document.querySelectorAll('.hero-txt .eyebrow, .hero p, .hero-ctas, .pagina-topo .eyebrow, .pagina-topo .trilha, .pagina-topo p');
    if (apoio.length) gsap.from(apoio, { y: 24, opacity: 0, duration: 1, ease: 'power3.out', stagger: .1, delay: .4 });
    if (document.querySelector('.hero-img img')) {
      gsap.from('.hero-img img', { scale: 1.15, duration: 1.8, ease: 'power3.out' });
      gsap.to('.hero-img img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    }
    document.querySelectorAll('section h2:not(.sx-titulo)').forEach(h => {
      if (!window.SplitText) { gsap.from(h, { y: 40, opacity: 0, duration: 1, scrollTrigger: { trigger: h, start: 'top 88%' } }); return; }
      const st = new SplitText(h, { type: 'lines,words', linesClass: 'linha' });
      gsap.from(st.words, { yPercent: 105, duration: .9, ease: 'power4.out', stagger: .04, scrollTrigger: { trigger: h, start: 'top 88%' } });
    });
    ScrollTrigger.batch('.revela', { start: 'top 88%', onEnter: b => gsap.from(b, { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: .12, overwrite: true }), once: true });
    document.querySelectorAll('.historia-fotos img,.nolah-img img,.galeria-grid img,.chamada-monte img').forEach(img => gsap.fromTo(img, { yPercent: -5, scale: 1.1 }, { yPercent: 5, scale: 1.1, ease: 'none', scrollTrigger: { trigger: img, start: 'top bottom', end: 'bottom top', scrub: true } }));
    if (document.querySelector('.manifesto>video')) gsap.fromTo('.manifesto>video', { yPercent: -12, scale: 1.2 }, { yPercent: 12, scale: 1.2, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'bottom top', scrub: true } });
    if (document.querySelector('.beneficios')) gsap.from('.beneficio', { y: 30, opacity: 0, duration: .8, stagger: .08, ease: 'power2.out', scrollTrigger: { trigger: '.beneficios', start: 'top 80%' } });
    if (matchMedia('(hover: hover)').matches) document.querySelectorAll('.btn').forEach(b => {
      const x = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' }), y = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
      b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .3); y((e.clientY - r.top - r.height / 2) * .4); });
      b.addEventListener('mouseleave', () => { x(0); y(0); });
    });
    addEventListener('load', () => ScrollTrigger.refresh());
  }
  animar();
})();
