import type { Page } from '@playwright/test';
import sharp from 'sharp';

/**
 * Compara cada renglón de texto de esas zonas con el píxel menos favorable de lo
 * que tiene detrás. Devuelve cuántos renglones midió y los que no llegan a su
 * mínimo (4.5:1, o 3:1 en letra grande). Las imágenes ya deben estar cargadas.
 * Con `soloPantalla` captura lo visible: la página completa cambia el tamaño de la
 * ventana, y con eso la portada realista vuelve a la pintada.
 */
export async function medirContraste(page: Page, selectores: string[], soloPantalla = false) {
  // Se anota dónde va cada renglón y su color, se esconde el texto y se
  // compara con cada píxel que queda detrás.
  const renglones = await page.evaluate((zonas) => {
    scrollTo({ top: 0, behavior: 'instant' });
    const lista: { texto: string; caja: number[]; color: number[]; minimo: number }[] = [];
    for (const zona of zonas) {
      const paso = document.createTreeWalker(document.querySelector(zona)!, NodeFilter.SHOW_TEXT);
      while (paso.nextNode()) {
        const nodo = paso.currentNode;
        const padre = nodo.parentElement!;
        if (!nodo.textContent!.trim()) continue;
        if (padre.closest('.escenario, dialog, [popover], .idea__abrir, .boton, select, .solo-lectores')) continue;
        const rango = document.createRange();
        rango.selectNodeContents(nodo);
        const estilo = getComputedStyle(padre);
        if (estilo.visibility === 'hidden') continue;
        for (const r of rango.getClientRects()) {
          if (r.width < 4) continue;
          lista.push({
            texto: nodo.textContent!.trim().slice(0, 40),
            caja: [r.x + scrollX, r.y + scrollY, r.width, r.height],
            color: estilo.color.match(/[\d.]+/g)!.slice(0, 3).map(Number),
            minimo: parseFloat(estilo.fontSize) >= 24 ? 3 : 4.5,
          });
        }
      }
    }
    for (const nodo of document.querySelectorAll<HTMLElement>(zonas.map((z) => `${z} *`).join())) {
      nodo.style.setProperty('color', 'transparent', 'important');
    }
    return lista;
  }, selectores);

  const { data, info } = await sharp(await page.screenshot({ fullPage: !soloPantalla }))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const luz = (r: number, g: number, b: number) => {
    const [x, y, z] = [r, g, b].map((v) =>
      v <= 10.31 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const flojos: string[] = [];
  for (const { texto, caja, color, minimo } of renglones) {
    const [x0, y0, w, h] = caja.map(Math.floor);
    const tinta = luz(color[0], color[1], color[2]);
    let peor = 21;
    for (let y = y0; y < Math.min(y0 + h, info.height); y++) {
      for (let x = Math.max(x0, 0); x < Math.min(x0 + w, info.width); x++) {
        const i = (y * info.width + x) * 3;
        const fondo = luz(data[i], data[i + 1], data[i + 2]);
        peor = Math.min(peor, (Math.max(tinta, fondo) + 0.05) / (Math.min(tinta, fondo) + 0.05));
      }
    }
    if (peor < minimo) flojos.push(`${texto}: ${peor.toFixed(2)}`);
  }
  return { renglones: renglones.length, flojos };
}
