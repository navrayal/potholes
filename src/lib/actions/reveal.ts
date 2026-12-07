// Scroll-in reveal: the element stays hidden until it enters the viewport,
// then a CSS animation (see app.css) eases it up into place.
// Purely decorative, so reduced-motion users just see the element directly.

export interface RevealOptions {
  delay?: number;
  onVisible?: () => void;
}

export function reveal(node: HTMLElement, options: RevealOptions = {}) {
  node.classList.add('reveal');
  if (options.delay) node.style.setProperty('--reveal-delay', `${options.delay}ms`);

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          node.classList.add('reveal-in');
          options.onVisible?.();
          observer.disconnect();
        }
      }
    },
    { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
  );
  observer.observe(node);

  return {
    destroy() {
      observer.disconnect();
    }
  };
}
