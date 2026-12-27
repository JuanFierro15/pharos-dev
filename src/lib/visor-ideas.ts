// Abre cada idea de diseño en su ventana. El navegador se encarga del foco
// (entra a la ventana y vuelve al botón) y de cerrar con Esc.
for (const boton of document.querySelectorAll<HTMLButtonElement>('[data-abre-idea]')) {
  const ventana = document.getElementById(boton.dataset.abreIdea ?? '');
  if (!(ventana instanceof HTMLDialogElement)) continue;

  boton.addEventListener('click', () => {
    if (ventana.open) return;
    ventana.showModal();
    ventana.querySelector('.visor__lienzo')?.scrollTo({ top: 0, behavior: 'instant' });
  });

  ventana.querySelector('[data-cierra-idea]')?.addEventListener('click', () => ventana.close());

  // La ventana no tiene relleno: un clic que le llega a ella misma cayó en el fondo.
  ventana.addEventListener('click', (evento) => {
    if (evento.target === ventana) ventana.close();
  });
}
