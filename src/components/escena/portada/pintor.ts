// Dibuja la costa en el canvas con WebGL. La imagen es una malla flexible: cada
// punto sabe dónde está en la foto de día y dónde en la de noche, y la cámara
// avanza llevándolos de un lugar al otro. Así el faro, la roca y el horizonte
// llegan cada uno a su sitio y nunca se ven dobles.
import type { Indice } from './paquete';

const VERTICES = `#version 300 es
in vec2 dia;
in vec2 noche;
uniform float camara;
uniform vec4 caja; // dónde cae la imagen en el canvas, en fracciones: x, y, ancho, alto
out vec2 enDia;
out vec2 enNoche;
out vec2 lugar;
void main() {
  enDia = dia;
  enNoche = noche;
  lugar = mix(dia, noche, camara);
  vec2 p = caja.xy + lugar * caja.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;

const COLORES = `#version 300 es
precision highp float;
in vec2 enDia;
in vec2 enNoche;
in vec2 lugar;
uniform sampler2D fotoDia;
uniform sampler2D fotoNoche;
uniform sampler2D mar;
uniform sampler2D aguaUno;
uniform sampler2D aguaDos;
uniform float mezcla;
uniform float franja;
uniform float oscuridad;
uniform float luz;
uniform vec2 linterna;
uniform vec2 rumbo;
uniform float proporcion;
uniform float alcance; // de la linterna al borde izquierdo, en altos de la imagen
uniform float apertura;
out vec4 color;

const vec3 CALIDO = vec3(1.0, 0.82, 0.55);

void main() {
  // El agua viene como variación: 128 de 255 es "igual que la foto".
  vec2 enAgua = vec2(enDia.x, clamp((enDia.y - franja) / (1.0 - franja), 0.0, 1.0));
  vec3 ola = mix(texture(aguaUno, enAgua).rgb, texture(aguaDos, enAgua).rgb, mezcla) * (255.0 / 128.0);
  float marDia = texture(mar, enDia).r;
  float marNoche = texture(mar, enNoche).g;
  vec3 dia = texture(fotoDia, enDia).rgb * mix(vec3(1.0), ola, marDia);
  vec3 noche = texture(fotoNoche, enNoche).rgb * mix(vec3(1.0), ola, marNoche);

  // Primero el día se apaga hacia el azul y después entra la noche.
  vec3 ocaso = dia * mix(vec3(1.0), vec3(0.40, 0.47, 0.66), smoothstep(0.0, 0.8, oscuridad));
  vec3 c = mix(ocaso, noche, smoothstep(0.2, 1.0, oscuridad));

  // El haz: un cono de luz que sale de la linterna y se pierde a lo lejos.
  vec2 v = (lugar - linterna) * vec2(proporcion, 1.0);
  float largo = dot(v, rumbo);
  float lado = abs(dot(v, vec2(-rumbo.y, rumbo.x)));
  float lejos = max(largo, 0.0) / alcance;
  float ancho = 0.012 + max(largo, 0.0) * apertura;
  float haz = smoothstep(-0.01, 0.03, largo) * exp(-2.4 * (lado * lado) / (ancho * ancho))
    * exp(-2.3 * lejos) * (1.0 - smoothstep(0.55, 1.1, lejos));
  float halo = exp(-length(v) * 17.0) * 0.55;
  // Sobre el mar, la luz se queda en la cresta de las olas.
  float cresta = mix(1.0, clamp((ola.g - 0.72) * 1.9, 0.0, 1.8), marNoche);
  vec3 brillo = CALIDO * clamp((haz * 0.78 * cresta + halo) * luz, 0.0, 1.0);
  c += brillo * (1.0 - 0.6 * c);

  // Un grano mínimo, para que el cielo no quede en franjas.
  float grano = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  color = vec4(c + grano / 255.0, 1.0);
}`;

/** El cuadro siguiente; con la pestaña oculta no hay, y sirve un momento. */
export const unCuadro = () =>
  new Promise<void>((listo) => {
    const espera = setTimeout(listo, 100);
    requestAnimationFrame(() => {
      clearTimeout(espera);
      listo();
    });
  });

export interface Fotos {
  dia: ImageBitmap;
  noche: ImageBitmap;
  mascara: ImageBitmap;
}

export interface Toma {
  /** Dónde cae la imagen en el canvas, en fracciones del canvas. */
  caja: { x: number; y: number; ancho: number; alto: number };
  /** De 0 (la foto de día) a 1 (la de noche): el lugar de la cámara. */
  camara: number;
  oscuridad: number;
  luz: number;
  /** Hacia dónde apunta el haz, en grados: 180 es a la izquierda. */
  rumbo: number;
  /** Cuánto del segundo cuadro del agua. */
  mezcla: number;
}

/** Filas de más arriba de la foto: ahí se refleja el cielo, que es liso. */
const SOBRA = 0.6;

export class Pintor {
  private readonly gl: WebGL2RenderingContext;
  private readonly programa: WebGLProgram;
  private readonly lugares = new Map<string, WebGLUniformLocation | null>();
  private puntas = 0;

  constructor(
    readonly lienzo: HTMLCanvasElement,
    private readonly indice: Indice,
  ) {
    const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('Sin WebGL');
    this.gl = gl;
    this.programa = this.compilar();
  }

  /**
   * Alista la gráfica. Cada paso va en un cuadro distinto, para que la página no
   * se trabe si la persona la está moviendo.
   */
  async preparar(fotos: Fotos, signal: AbortSignal): Promise<void> {
    const { gl, programa, indice } = this;
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < Math.max(fotos.dia.width, fotos.dia.height)) throw new Error('Foto muy grande');
    // Preguntar antes de que termine de compilar detendría la página.
    const paralelo = gl.getExtension('KHR_parallel_shader_compile');
    while (paralelo && !signal.aborted && !gl.isContextLost() && !gl.getProgramParameter(programa, paralelo.COMPLETION_STATUS_KHR)) {
      await unCuadro();
    }
    if (signal.aborted) return;
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error(`WebGL: ${gl.getProgramInfoLog(programa)}`);
    gl.useProgram(programa);
    const pasos = [
      () => this.textura(0, 'fotoDia', fotos.dia),
      () => this.textura(1, 'fotoNoche', fotos.noche),
      () => {
        this.textura(2, 'mar', fotos.mascara);
        this.textura(3, 'aguaUno');
        this.textura(4, 'aguaDos');
        this.puntas = this.malla();
        const proporcion = indice.ancho / indice.alto;
        gl.uniform1f(this.lugar('franja'), indice.franja / indice.alto);
        gl.uniform1f(this.lugar('proporcion'), proporcion);
        gl.uniform1f(this.lugar('alcance'), indice.linterna.noche[0] * proporcion);
        // En vertical el haz tiene menos camino: se abre más pronto.
        gl.uniform1f(this.lugar('apertura'), proporcion > 1 ? 0.115 : 0.24);
      },
    ];
    for (const paso of pasos) {
      await unCuadro();
      if (signal.aborted) return;
      paso();
    }
    await unCuadro();
  }

  private lugar(nombre: string): WebGLUniformLocation | null {
    if (!this.lugares.has(nombre)) this.lugares.set(nombre, this.gl.getUniformLocation(this.programa, nombre));
    return this.lugares.get(nombre)!;
  }

  private compilar(): WebGLProgram {
    const { gl } = this;
    const programa = gl.createProgram();
    for (const [tipo, fuente] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, COLORES]] as const) {
      const parte = gl.createShader(tipo)!;
      gl.shaderSource(parte, fuente);
      gl.compileShader(parte);
      gl.attachShader(programa, parte);
      gl.deleteShader(parte);
    }
    gl.bindAttribLocation(programa, 0, 'dia');
    gl.bindAttribLocation(programa, 1, 'noche');
    gl.linkProgram(programa);
    return programa;
  }

  private textura(unidad: number, nombre: string, imagen?: ImageBitmap): void {
    const { gl } = this;
    const textura = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unidad);
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.uniform1i(this.lugar(nombre), unidad);
    const grande = nombre.startsWith('foto');
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, grande ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, grande ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, grande ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (imagen) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imagen);
      if (grande) gl.generateMipmap(gl.TEXTURE_2D);
    } else {
      // Mientras no hay agua, "igual que la foto".
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128]));
    }
  }

  private malla(): number {
    const { gl } = this;
    const { columnas, filas, puntos } = this.indice.malla;
    const ancho = columnas + 1;
    const datos: number[] = [];
    // La fila de más sigue la inclinación de las dos primeras.
    for (let i = 0; i < ancho; i++) {
      const [x, y] = [puntos[i * 2]!, puntos[i * 2 + 1]!];
      const [x2, y2] = [puntos[(ancho + i) * 2]!, puntos[(ancho + i) * 2 + 1]!];
      datos.push(i / columnas, -SOBRA, x - (x2 - x) * SOBRA * filas, y - (y2 - y) * SOBRA * filas);
    }
    for (let j = 0; j <= filas; j++) {
      for (let i = 0; i < ancho; i++) datos.push(i / columnas, j / filas, puntos[(j * ancho + i) * 2]!, puntos[(j * ancho + i) * 2 + 1]!);
    }
    const orden: number[] = [];
    for (let j = 0; j <= filas; j++) {
      for (let i = 0; i < columnas; i++) {
        const a = j * ancho + i;
        orden.push(a, a + 1, a + ancho, a + 1, a + ancho + 1, a + ancho);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(datos), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(orden), gl.STATIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 16, i * 8);
    }
    return orden.length;
  }

  /** Cambia uno de los dos cuadros del agua que están a la vista. */
  agua(cual: 0 | 1, cuadro: ImageBitmap): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE3 + cual);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cuadro);
  }

  dibujar({ caja, camara, oscuridad, luz, rumbo, mezcla }: Toma): void {
    const { gl, lienzo } = this;
    const { dia, noche } = this.indice.linterna;
    const angulo = (rumbo * Math.PI) / 180;
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.uniform4f(this.lugar('caja'), caja.x, caja.y, caja.ancho, caja.alto);
    gl.uniform1f(this.lugar('camara'), camara);
    gl.uniform1f(this.lugar('oscuridad'), oscuridad);
    gl.uniform1f(this.lugar('luz'), luz);
    gl.uniform1f(this.lugar('mezcla'), mezcla);
    gl.uniform2f(this.lugar('linterna'), dia[0] + (noche[0] - dia[0]) * camara, dia[1] + (noche[1] - dia[1]) * camara);
    gl.uniform2f(this.lugar('rumbo'), Math.cos(angulo), Math.sin(angulo));
    gl.drawElements(gl.TRIANGLES, this.puntas, gl.UNSIGNED_SHORT, 0);
  }

  /** Milisegundos que tarda un dibujo completo, hasta que está en la pantalla. */
  medir(toma: Toma): number {
    const { gl } = this;
    const pixel = new Uint8Array(4);
    const tiempos: number[] = [];
    for (let i = 0; i < 6; i++) {
      const inicio = performance.now();
      this.dibujar(toma);
      // Leer un punto obliga a terminar de dibujar.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      tiempos.push(performance.now() - inicio);
    }
    // El primero no cuenta: también paga el arranque.
    return tiempos.slice(1).sort((a, b) => a - b)[2]!;
  }

  cerrar(): void {
    // Suelta la memoria ya, con todo lo que tenga la gráfica.
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.lienzo.width = this.lienzo.height = 0;
  }
}
