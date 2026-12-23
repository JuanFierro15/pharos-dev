// Respaldo para navegadores sin la API nativa de popover (Safari 16, Firefox 115).
// Si el navegador la soporta, el módulo no toca el documento.
function iniciarRespaldoPopover(): void {
  if ('popover' in HTMLElement.prototype) {
    return;
  }

  let abierto: { boton: HTMLElement; panel: HTMLElement } | null = null;

  function cerrar(devolverFoco: boolean): void {
    if (!abierto) {
      return;
    }
    const { boton, panel } = abierto;
    panel.removeAttribute('data-abierto');
    boton.setAttribute('aria-expanded', 'false');
    abierto = null;
    if (devolverFoco) {
      boton.focus({ preventScroll: true });
    }
  }

  for (const boton of document.querySelectorAll<HTMLElement>('[popovertarget]')) {
    const id = boton.getAttribute('popovertarget');
    if (!id) {
      continue;
    }
    const panel = document.getElementById(id);
    if (!panel) {
      continue;
    }

    // Sin la capa superior del navegador, .encabezado, .escena__cel--texto y .escena__marco lo taparían o recortarían.
    document.body.append(panel);
    boton.setAttribute('aria-expanded', 'false');

    boton.addEventListener('click', () => {
      if (abierto?.panel === panel) {
        cerrar(false);
        return;
      }
      cerrar(false);
      panel.setAttribute('data-abierto', '');
      boton.setAttribute('aria-expanded', 'true');
      abierto = { boton, panel };
      panel.querySelector<HTMLAnchorElement>('a')?.focus();
    });

    panel.addEventListener('click', (evento) => {
      const objetivo = evento.target;
      if (!(objetivo instanceof Element)) {
        return;
      }
      if (objetivo.closest('a[href^="#"]')) {
        cerrar(false);
      }
    });
  }

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') {
      cerrar(true);
    }
  });

  // pointerdown llega a document en iOS Safari incluso al tocar zonas no interactivas.
  document.addEventListener('pointerdown', (evento) => {
    if (!abierto) {
      return;
    }
    const objetivo = evento.target;
    if (!(objetivo instanceof Node)) {
      return;
    }
    if (abierto.panel.contains(objetivo) || abierto.boton.contains(objetivo)) {
      return;
    }
    cerrar(false);
  });
}

iniciarRespaldoPopover();
