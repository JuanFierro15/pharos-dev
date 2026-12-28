// Abre cada idea de diseño en su ventana. El navegador se encarga del foco
// (entra a la ventana y vuelve al botón) y de cerrar con Esc. En uno sin
// <dialog> los botones no hacen nada y la idea se queda en su miniatura.
const botones =
  typeof HTMLDialogElement === 'function'
    ? document.querySelectorAll<HTMLButtonElement>('[data-abre-idea]')
    : [];

for (const boton of botones) {
  const ventana = document.getElementById(boton.dataset.abreIdea ?? '');
  if (!(ventana instanceof HTMLDialogElement)) continue;

  boton.addEventListener('click', () => {
    if (ventana.open) return;
    ventana.showModal();
    const lienzo = ventana.querySelector('.visor__lienzo');
    if (lienzo) lienzo.scrollTop = 0;
  });

  ventana.querySelector('[data-cierra-idea]')?.addEventListener('click', () => ventana.close());

  // La ventana no tiene relleno: un clic que le llega a ella misma cayó en el fondo.
  ventana.addEventListener('click', (evento) => {
    if (evento.target === ventana) ventana.close();
  });
}
