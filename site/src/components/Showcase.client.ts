const root = document.querySelector<HTMLElement>('[data-showcase]');

if (root) {
  // lightbox: click a screenshot to view it, click the backdrop or the X to close
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightboxImg') as HTMLImageElement | null;
  const lbX = document.getElementById('lightboxClose');
  if (lb && lbImg) {
    // use the largest srcset candidate so the lightbox is not pixelated
    const fullSrc = (img: HTMLImageElement) => {
      const ss = img.getAttribute('srcset');
      if (!ss) return img.currentSrc || img.src;
      let best = ss.split(',')[0].trim().split(/\s+/);
      for (const part of ss.split(',')) {
        const p = part.trim().split(/\s+/);
        if (parseInt(p[1] ?? '0', 10) > parseInt(best[1] ?? '0', 10)) best = p;
      }
      return new URL(best[0], location.href).href;
    };
    let closeTimer: number | undefined;
    const open = (img: HTMLImageElement) => {
      window.clearTimeout(closeTimer);
      lbImg.src = fullSrc(img);
      lbImg.alt = img.alt;
      lb.classList.remove('closing');
      lb.hidden = false;
      document.body.style.overflow = 'hidden';
      // animate in on the next frame
      requestAnimationFrame(() => lb.classList.add('open'));
      lbX?.focus();
    };
    const close = () => {
      if (lb.hidden) return;
      lb.classList.remove('open');
      lb.classList.add('closing');
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(() => {
        lb.hidden = true;
        lb.classList.remove('closing');
        document.body.style.overflow = '';
      }, 180);
    };
    const panes = Array.from(root.querySelectorAll<HTMLImageElement>('img.shots-pane'));
    panes.forEach((img) => {
      img.addEventListener('click', () => open(img));
    });
    lb.addEventListener('click', (e) => {
      if (e.target === lb || e.target === lbImg) close();
    });
    lbX?.addEventListener('click', close);
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !lb.hidden) close();
    });

    const preloaded = new Map<string, HTMLImageElement>();
    const preload = () => {
      for (const img of panes) {
        const src = fullSrc(img);
        if (preloaded.has(src)) continue;
        const pre = new Image();
        pre.decoding = 'async';
        pre.fetchPriority = 'low';
        pre.src = src;
        preloaded.set(src, pre);
        pre.decode().catch(() => {});
      }
    };
    const schedule = () => {
      if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 3000 });
      else setTimeout(preload, 200);
    };
    if (document.readyState === 'complete') schedule();
    else addEventListener('load', schedule, { once: true });
  }
}
