// Generado con «npm run escenas» desde Nostos 2bf245d. No se edita.
var e = 1e3 / 60, t = 49152, n = 1.75, r = (e, t, n) => {
	let r = Math.min(1, Math.max(0, (n - e) / (t - e)));
	return r * r * (3 - 2 * r);
};
function i(e, t, n) {
	let i = n, a = Float32Array.from({ length: (e + 2) * (t + 2) }, () => (i = i * 16807 % 0x7fffffff) / 0x7fffffff);
	return (n, i) => {
		let [o, s] = [Math.floor(n * e), Math.floor(i * t)], [c, l] = [r(0, 1, n * e - o), r(0, 1, i * t - s)], u = (t, n) => a[n * (e + 2) + t];
		return (u(o, s) * (1 - c) + u(o + 1, s) * c) * (1 - l) + (u(o, s + 1) * (1 - c) + u(o + 1, s + 1) * c) * l;
	};
}
var a = class {
	pixeles = new Uint8Array(t * 4);
	bordes = [];
	suelo = /* @__PURE__ */ new Float32Array(192);
	apoyos = [
		0,
		1,
		1,
		1
	];
	viva = !1;
	lodo = 0;
	piel = new Uint8Array(t);
	orden = new Float32Array(t);
	celdas;
	queda;
	hastaElBorde = new Float32Array(t);
	cursoX = new Float32Array(t);
	cursoY = new Float32Array(t);
	tope = new Float32Array(t);
	corre;
	arrastra;
	resta = new Float32Array(t);
	conEspuma = new Uint8Array(t);
	agua = new Float32Array(t);
	barro = new Float32Array(t);
	espuma = new Float32Array(t);
	mojado = new Float32Array(t);
	agua2 = new Float32Array(t);
	barro2 = new Float32Array(t);
	espuma2 = new Float32Array(t);
	constructor(e, a, o) {
		let s = [];
		for (let n = 0; n < t; n++) this.piel[n] = +(e[n * 4 + 2] > 127), this.orden[n] = a[n * 4] / 255, this.piel[n] && s.push(n);
		this.celdas = Int32Array.from(s);
		let c = () => ({
			de: new Int32Array(s.length),
			x: new Float32Array(s.length),
			y: new Float32Array(s.length)
		});
		this.corre = c(), this.arrastra = c(), this.queda = new Float32Array(s.length);
		let l = i(24, 5, 23), u = i(44, 11, 71), d = (e, t) => {
			let [n, r] = [Math.min(.999, Math.max(0, e / 192)), Math.min(.999, Math.max(0, t / 256))];
			return 1 - Math.abs(2 * (l(n, r) * .72 + u(n, r) * .28) - 1);
		}, f = (t) => [e[t * 4] / 127.5 - 1, e[t * 4 + 1] / 127.5 - 1];
		this.buscaBordes(f), s.forEach((e, t) => {
			let [i, a] = [e % 192, Math.floor(e / 192)], [s, c] = f(e), l = r(.74, .97, d(i, a)), u = (d(i + 2, a) - d(i - 2, a)) * 2.2, p = n * (.32 + .68 * (1 - c * c)) * (.8 + .35 * l), m = s * Math.max(.12, c) * 2.3 + u * .6, h = this.hastaElBorde[e];
			if (h < 6) {
				let e = 1 - h / 6;
				m = m * (1 - e) + Math.max(-1.4, Math.min(1.4, this.ladeo(i, a + h) * 1.5)) * e, p *= 1 - .55 * e;
			}
			let g = o !== void 0 && o[e * 4] + o[e * 4 + 1] + o[e * 4 + 2] < 105;
			g && (p *= 1.45), m = Math.max(-1.6, Math.min(1.6, m)), this.cursoX[e] = m, this.cursoY[e] = Math.max(.25, p);
			for (let [e, n] of [[this.corre, 1], [this.arrastra, .55]]) {
				let [r, o] = [Math.min(190.999, Math.max(0, i - m * n)), Math.max(0, a - p * n)], [s, c] = [Math.floor(r), Math.floor(o)];
				e.de[t] = c * 192 + s, e.x[t] = r - s, e.y[t] = o - c;
			}
			this.queda[t] = Math.exp(-(2.3 - 1.8 * Math.max(l, h < 6 ? .8 : 0)) * (g ? 1.9 : 1) / 60);
		}), this.buscaPiso();
	}
	buscaBordes(e) {
		this.hastaElBorde.fill(99);
		for (let t = 0; t < 192; t++) for (let n = 251; n > 0; n--) {
			let r = n * 192 + t;
			if (!this.piel[r]) continue;
			let i = r + 384, a = !this.piel[r + 192] && !this.piel[r + 576], [o, s] = e(r), [c, l] = e(i), u = this.piel[i] && s - l > .45 && Math.hypot(o - c, s - l) > .55;
			this.hastaElBorde[r] = a || u ? 0 : this.hastaElBorde[r + 192] + 1, a && this.bordes.push(r);
		}
	}
	ladeo(e, t) {
		let n = (e) => {
			let n = Math.min(191, Math.max(0, e));
			for (let e of [
				0,
				1,
				-1,
				2,
				-2,
				3,
				-3
			]) if (this.hastaElBorde[Math.min(255, Math.max(0, t + e)) * 192 + n] === 0) return e;
			return null;
		}, [r, i] = [n(e - 3), n(e + 3)];
		return ((i ?? 0) - (r ?? 0)) / 6;
	}
	anotaCurso(e, n, r) {
		let i = new Float32Array(t);
		for (let e of this.celdas) {
			let [t, n] = [e % 192, Math.floor(e / 192)], r = t;
			for (let e = 0; e < 90; e++) {
				let e = Math.round(n) * 192 + Math.round(t);
				if (n < 1 || t < 1 || t > 190 || !this.piel[e]) break;
				t -= this.cursoX[e], n -= this.cursoY[e];
			}
			i[e] = (t - r) / 192;
		}
		for (let e = 0; e < 6; e++) for (let e of [1, 192]) for (let t of this.celdas) {
			let [n, r] = [this.piel[t - e] ? i[t - e] : i[t], this.piel[t + e] ? i[t + e] : i[t]];
			i[t] = i[t] * .4 + (n + r) * .3;
		}
		for (let t = 0; t < r; t++) for (let a = 0; a < n; a++) {
			let [o, s] = [Math.min(190.999, a / n * 192), Math.min(254.999, t / r * 256)], [c, l] = [Math.floor(o), Math.floor(s)], u = l * 192 + c, [d, f] = [o - c, s - l], p = (i[u] * (1 - d) + i[u + 1] * d) * (1 - f) + (i[u + 192] * (1 - d) + i[u + 192 + 1] * d) * f;
			e[(t * n + a) * 4 + 3] = 128 + p * 510;
		}
	}
	buscaPiso() {
		let e = [];
		for (let t = 0; t < 192; t++) for (let n = 255; n > 0; n--) if (this.piel[n * 192 + t]) {
			e.push([t, n]);
			break;
		}
		if (e.length < 2) return void this.suelo.fill(1);
		let t = [];
		for (let n of e) {
			for (; t.length > 1;) {
				let [e, r] = [t.at(-2), t.at(-1)];
				if ((r[0] - e[0]) * (n[1] - e[1]) - (r[1] - e[1]) * (n[0] - e[0]) < 0) break;
				t.pop();
			}
			t.push(n);
		}
		let n = 0, [r, i] = [t[0], t.at(-1)];
		for (let e = 1; e < t.length; e++) {
			let a = t[e][0] - t[e - 1][0];
			a > n && ([n, r, i] = [
				a,
				t[e - 1],
				t[e]
			]);
		}
		let a = (i[1] - r[1]) / Math.max(1, i[0] - r[0]);
		for (let e = 0; e < 192; e++) this.suelo[e] = Math.min(.97, (r[1] + (e - r[0]) * a) / 256);
		this.apoyos.splice(0, 4, r[0] / 192, r[1] / 256, i[0] / 192, i[1] / 256);
	}
	prepara(e, t) {
		for (let n of this.celdas) {
			let r = this.orden[n];
			this.conEspuma[n] = +(r >= e && r < t), this.resta[n] = r < e ? 0 : r < t ? 1 : .35, this.tope[n] = r < e ? 0 : 1;
		}
	}
	vacia() {
		for (let e of [
			this.agua,
			this.barro,
			this.espuma,
			this.mojado
		]) e.fill(0);
		this.pixeles.fill(0), this.lodo = 0, this.viva = !1;
	}
	casilla(e, t) {
		return Math.min(255, Math.max(0, Math.floor(t * 256))) * 192 + Math.min(191, Math.max(0, Math.floor(e * 192)));
	}
	hayPiel(e, t) {
		return this.piel[this.casilla(e, t)] === 1;
	}
	aguaEn(e) {
		return this.agua[e];
	}
	turbiaEn(e) {
		return Math.min(1, this.barro[e] / Math.max(.12, this.agua[e]));
	}
	moja(e, t, n, r) {
		let [i, a, o, s] = [
			e[0] * 192,
			e[1] * 256,
			t[0] * 192,
			t[1] * 256
		], c = n * 192, [l, u] = [o - i, s - a], d = l * l + u * u;
		for (let e = Math.max(0, Math.floor(Math.min(a, s) - c)); e <= Math.min(255, Math.max(a, s) + c); e++) for (let t = Math.max(0, Math.floor(Math.min(i, o) - c)); t <= Math.min(191, Math.max(i, o) + c); t++) {
			let n = e * 192 + t;
			if (!this.piel[n]) continue;
			let o = d ? Math.min(1, Math.max(0, ((t - i) * l + (e - a) * u) / d)) : 0, s = (1 - ((t - i - l * o) ** 2 + (e - a - u * o) ** 2) / (c * c)) * r;
			s <= 0 || (this.agua[n] = Math.max(this.agua[n], Math.min(1, s * 1.7)), this.suelta(n, s * .3));
		}
		this.viva = !0;
	}
	enjuaga(e) {
		for (let t of this.celdas) !this.conEspuma[t] || this.resta[t] < .25 || (this.agua[t] = Math.max(this.agua[t], e), this.suelta(t, .45));
		this.viva = !0;
	}
	suelta(e, t) {
		let n = this.resta[e] * t;
		n && (this.conEspuma[e] && (this.resta[e] -= n, this.espuma[e] = Math.min(1, this.espuma[e] + n * 1.5)), this.barro[e] = Math.min(1, this.barro[e] + n * 2.2), this.lodo = Math.min(1, this.lodo + n / 900));
	}
	paso(e) {
		if (!this.viva) return;
		let { celdas: t, corre: n, arrastra: r, agua: i, barro: a, espuma: o, mojado: s, agua2: c, barro2: l, espuma2: u, queda: d, tope: f } = this, p = (e, t, n) => {
			let r = t.de[n], [i, a] = [t.x[n], t.y[n]];
			return (e[r] * (1 - i) + e[r + 1] * i) * (1 - a) + (e[r + 192] * (1 - i) + e[r + 192 + 1] * i) * a;
		}, m = e ? .88 : 1, h = 0;
		this.lodo *= .985;
		for (let e = 0; e < t.length; e++) {
			let g = t[e], _ = d[e] * m, v = Math.max(0, p(i, n, e) * _ - .0015);
			c[g] = v, this.conEspuma[g] && this.resta[g] < .5 && (f[g] *= .965), l[g] = Math.min(f[g], p(a, n, e) * Math.min(_, .975)), u[g] = Math.min(f[g], p(o, r, e) * .972 * m);
			let y = Math.max(s[g] * .985 * m - .001, v);
			s[g] = y, y > h && (h = y);
		}
		this.agua = c, this.agua2 = i, this.barro = l, this.barro2 = a, this.espuma = u, this.espuma2 = o;
		for (let e = 0; e < t.length; e++) {
			let n = t[e];
			this.agua[n] > .15 && this.resta[n] && this.suelta(n, this.agua[n] * .03);
		}
		h < .012 && this.vacia();
	}
	aPixeles() {
		let { pixeles: e, agua: t, barro: n, espuma: r, mojado: i } = this;
		for (let a of this.celdas) e[a * 4] = t[a] * 255, e[a * 4 + 1] = n[a] * 255, e[a * 4 + 2] = r[a] * 255, e[a * 4 + 3] = i[a] * 255;
	}
}, o = (e, t) => t ? o(t, e % t) : e;
function s(e, t, n) {
	let r = Math.min(Math.max(t, 0), n), i = o(r, n) || 1;
	return `/escenas/${e}/${r / i}-${n / i}.webp`;
}
var c = (e) => `/escenas/${e}/premio.webp`, l = (e, t = 0, n = 1) => Math.min(n, Math.max(t, e)), u = (e) => e * e * (3 - 2 * e), d = (e) => 1 - (1 - e) ** 4, f = .75, p = "attribute vec2 p;varying vec2 v;uniform vec4 enc;\nvoid main(){gl_Position=vec4(p,0.,1.);v=enc.xy+vec2(p.x*.5+.5,.5-p.y*.5)*enc.zw;}", m = (e) => new Promise((t, n) => {
	let r = new Image();
	r.onload = () => t(r), r.onerror = () => n(/* @__PURE__ */ Error(`No llegó ${e}`)), r.src = e;
});
function h(e, t, n, r = !1) {
	let i = document.createElement("canvas");
	return i.width = e, i.height = t, n(i.getContext("2d", { willReadFrequently: r })), i;
}
function g() {
	let e = 7, t = () => (e = e * 16807 % 0x7fffffff) / 0x7fffffff;
	return h(256, 256, (e) => {
		let n = e.createImageData(256, 256);
		for (let e = 0; e < 2; e++) {
			let r = /* @__PURE__ */ new Float32Array(65536), i = 0;
			for (let [e, n] of [
				[8, 1],
				[16, .55],
				[32, .32],
				[64, .2]
			]) {
				let a = Float32Array.from({ length: e * e }, t), o = (t, n) => a[n % e * e + t % e];
				i += n;
				for (let t = 0; t < 256; t++) for (let i = 0; i < 256; i++) {
					let [a, s] = [Math.floor(i / 256 * e), Math.floor(t / 256 * e)], [c, l] = [u(i / 256 * e - a), u(t / 256 * e - s)];
					r[t * 256 + i] += n * ((o(a, s) * (1 - c) + o(a + 1, s) * c) * (1 - l) + (o(a, s + 1) * (1 - c) + o(a + 1, s + 1) * c) * l);
				}
			}
			for (let t = 0; t < 65536; t++) n.data[t * 4 + e] = l((r[t] / i - .5) * 1.9 + .5) * 255;
		}
		for (let e = 0; e < 620; e++) {
			let e = 3 + t() * t() * 13, [r, i] = [Math.floor(t() * 256), Math.floor(t() * 256)], a = Math.floor(e);
			for (let t = -a; t <= a; t++) for (let o = -a; o <= a; o++) {
				let a = 1 - (o * o + t * t) / (e * e);
				if (a <= 0) continue;
				let s = ((i + t + 256) % 256 * 256 + (r + o + 256) % 256) * 4 + 2;
				n.data[s] = Math.max(n.data[s], Math.sqrt(a) * 255);
			}
		}
		for (let e = 0; e < 65536; e++) n.data[e * 4 + 3] = 255;
		e.putImageData(n, 0, 0);
	});
}
var _ = class {
	p;
	k;
	total;
	unidades = [
		"a",
		"b",
		"c",
		"m",
		"n",
		"w",
		"r"
	];
	encuadre = .5;
	fase = "reposo";
	u = {
		jabon: 0,
		lleno: 0,
		brillo: -1,
		foco: 0,
		activo: 0
	};
	dedo = [.5, .5];
	giro = [0, 0];
	meta = [0, 0];
	metaFoco = 0;
	r = /* @__PURE__ */ new Float32Array(12288);
	f = /* @__PURE__ */ new Float32Array(12288);
	pixeles = /* @__PURE__ */ new Uint8Array(49152);
	zona = [];
	particulas = [];
	calidad = 2;
	w = 0;
	h = 0;
	enc = [
		0,
		0,
		1,
		1
	];
	g = null;
	listo = !1;
	abajo = !1;
	guion = !1;
	toco = !1;
	ant = null;
	reloj = 0;
	x2;
	quieto = matchMedia("(prefers-reduced-motion:reduce)");
	fin = new AbortController();
	tamaño;
	preparada = Promise.resolve();
	animaciones = /* @__PURE__ */ new Map();
	uniformes = /* @__PURE__ */ new Map();
	cuadroPedido = 0;
	sucia = !1;
	pinto = !1;
	anterior = 0;
	media = 16;
	cuadros = 0;
	paciencia;
	alSumar = null;
	vez = 0;
	constructor(e, t, n) {
		this.p = e, this.k = t, this.total = n;
		let r = e.particulas.getContext("2d");
		if (!r) throw Error("sin lienzo");
		this.x2 = r;
		let { signal: i } = this.fin, a = (t) => {
			let n = e.caja.getBoundingClientRect();
			this.toca(t.clientX - n.left, t.clientY - n.top);
		};
		e.pista.addEventListener("click", () => this.solo(), { signal: i }), e.caja.addEventListener("pointerdown", (t) => {
			if (t.target !== e.pista) {
				this.abajo = !0, this.ant = null;
				try {
					e.caja.setPointerCapture(t.pointerId);
				} catch {}
				a(t);
			}
		}, { signal: i }), e.caja.addEventListener("pointermove", (e) => (this.abajo || e.pointerType === "mouse") && a(e), { signal: i });
		for (let t of [
			"pointerup",
			"pointercancel",
			"pointerleave"
		]) e.caja.addEventListener(t, () => {
			this.abajo = !1, this.ant = null, this.metaFoco = 0, this.meta = [0, 0], this.fase === "espera" && !this.guion && this.espera(2500), this.pide();
		}, { signal: i });
		e.lienzo.addEventListener("webglcontextlost", (e) => {
			e.preventDefault(), this.sinCapas();
		}, { signal: i }), e.lienzo.addEventListener("webglcontextrestored", () => this.preparada = this.prepara(), { signal: i }), this.tamaño = new ResizeObserver(() => {
			this.mide(), this.pinta(performance.now()), this.pide();
		});
	}
	empezar() {
		return this.muestraPremio(), this.preparada = this.prepara(), this.tamaño.observe(this.p.caja), this;
	}
	get calma() {
		return this.quieto.matches;
	}
	alCambiar(e) {}
	alSoltar() {}
	alPremiar() {}
	poner(e) {
		this.k = e, this.interrumpe(), this.particulas = [], Object.assign(this.u, {
			jabon: 0,
			lleno: 0,
			brillo: -1
		}), this.limpiaMalla(), this.p.caja.classList.remove("activa"), this.muestraPremio(), this.pista(!1), this.fija(), this.alCambiar(!1), this.alSumar?.(), this.pide();
	}
	interrumpe() {
		this.vez++, this.fase = "reposo", this.guion = this.toco = !1, clearTimeout(this.paciencia);
		for (let e of this.animaciones.values()) e.ok();
		this.animaciones.clear(), this.p.video.pause(), this.p.video.classList.remove("ver");
	}
	espera(e) {
		clearTimeout(this.paciencia), this.paciencia = setTimeout(() => this.solo(), e);
	}
	async sellar() {
		let e = ++this.vez;
		if (await Promise.race([this.preparada, new Promise((e) => setTimeout(e, 6e3))]), this.vez !== e) return !1;
		if (!this.listo) return this.k++, this.fija(), !0;
		let t = new Promise((e) => this.alSumar = e);
		this.fase = "llega", this.toco = !1, this.metaFoco = 0, this.meta = [0, 0], this.limpiaMalla(), this.u.lleno = 0;
		try {
			await this.llega();
		} catch {
			this.vez === e && this.sinCapas();
		}
		return this.vez === e && this.fase === "llega" && (this.fase = "espera", this.reloj = 0, this.ant = null, this.p.caja.classList.add("activa"), this.pista(!0), this.espera(4200), this.pide()), await t, this.vez === e;
	}
	async celebrar() {
		if (this.fin.signal.aborted) return;
		let { video: e } = this.p, { vez: t } = this;
		if (this.fase = "premio", this.listo && (this.u.foco = this.metaFoco = 0, this.meta = [0, 0], await this.brilla(900)), this.vez !== t || (this.fase = "reposo", this.k < this.total)) return;
		this.p.foto.src = c(this.escena);
		let n = () => {
			this.vez === t && (this.muestraPremio(), this.listo && this.k >= this.total && this.alPremiar());
		};
		if (!this.listo || !e.src || this.calma) return void n();
		try {
			if (e.currentTime = 0, await Promise.race([e.play(), new Promise((e, t) => setTimeout(t, 2500))]), this.vez !== t) return;
			e.classList.add("ver");
			let r = setTimeout(n, (Number.isFinite(e.duration) ? e.duration : 2) * 1e3 + 900);
			e.onended = () => {
				clearTimeout(r), n();
			};
		} catch {
			if (this.vez !== t) return;
			e.pause(), n();
		}
	}
	quitar() {
		this.fin.abort(), this.tamaño.disconnect(), this.interrumpe(), cancelAnimationFrame(this.cuadroPedido), this.listo = !1, this.alSumar?.(), this.g?.getExtension("WEBGL_lose_context")?.loseContext(), this.g = null;
	}
	fija() {
		this.p.foto.src = this.k >= this.total ? c(this.escena) : s(this.escena, this.k, this.total);
	}
	muestraPremio() {
		this.p.caja.classList.toggle("con-premio", this.k >= this.total);
	}
	async prepara() {
		try {
			let e = this.p.lienzo.getContext("webgl", {
				alpha: !1,
				antialias: !1,
				powerPreference: "low-power"
			});
			if (!e) throw Error("sin WebGL");
			e.getExtension("OES_standard_derivatives"), this.g = e, this.uniformes.clear(), await this.p.foto.decode().catch(() => {});
			let t = e.createProgram();
			for (let [n, r] of [[e.VERTEX_SHADER, p], [e.FRAGMENT_SHADER, this.colorea]]) {
				let i = e.createShader(n);
				if (e.shaderSource(i, r), e.compileShader(i), !e.getShaderParameter(i, e.COMPILE_STATUS)) throw Error(e.getShaderInfoLog(i) ?? "programa");
				e.attachShader(t, i);
			}
			if (e.linkProgram(t), !e.getProgramParameter(t, e.LINK_STATUS)) throw Error(e.getProgramInfoLog(t) || "el programa no enlaza");
			e.useProgram(t), e.bindBuffer(e.ARRAY_BUFFER, e.createBuffer()), e.bufferData(e.ARRAY_BUFFER, new Float32Array([
				-1,
				-1,
				3,
				-1,
				-1,
				3
			]), e.STATIC_DRAW);
			let n = e.getAttribLocation(t, "p");
			if (e.enableVertexAttribArray(n), e.vertexAttribPointer(n, 2, e.FLOAT, !1, 0, 0), this.unidades.forEach((n, r) => {
				this.uniformes.set(n, e.getUniformLocation(t, n)), e.uniform1i(this.uniformes.get(n), r);
			}), this.programa = t, await this.cargarCapas(), this.fin.signal.aborted || this.g !== e) return;
			this.textura(5, null), this.textura(6, g()), this.listo = !0, this.mide(), this.cuadro(performance.now());
			for (let e = 0; this.w && this.h && !this.seVe(); e++) {
				if (e === 2) throw Error("el lienzo salió negro");
				if (await new Promise(requestAnimationFrame), this.fin.signal.aborted || !this.listo) return;
				this.pinta(performance.now());
			}
			this.p.lienzo.classList.add("ver"), this.k > 0 && this.k < this.total && this.brilla(1900), (window.requestIdleCallback ?? ((e) => setTimeout(e, 900)))(() => {
				this.fin.signal.aborted || (this.calma || (this.p.video.src = `/escenas/${this.escena}/premio.mp4`, this.p.video.load()), this.alSoltar());
			});
		} catch (e) {
			if (this.fin.signal.aborted) return;
			console.warn("La escena queda en fotos fijas:", e instanceof Error ? e.message : e), this.sinCapas();
		}
	}
	seVe() {
		let e = this.g, { width: t, height: n } = this.p.lienzo, r = /* @__PURE__ */ new Uint8Array(4), i = 0;
		for (let [a, o] of [
			[.5, .5],
			[.3, .35],
			[.7, .35],
			[.5, .25],
			[.2, .8],
			[.8, .8]
		]) e.readPixels(Math.floor(t * a), Math.floor(n * o), 1, 1, e.RGBA, e.UNSIGNED_BYTE, r), i += r[0] + r[1] + r[2];
		return i > 60;
	}
	programa = null;
	sinCapas() {
		this.listo = !1, this.g = null, this.p.lienzo.classList.remove("ver"), this.p.caja.classList.remove("activa"), this.pista(!1), clearTimeout(this.paciencia), this.x2.clearRect(0, 0, this.w, this.h), (this.fase === "llega" || this.fase === "espera" || this.fase === "cierra") && this.k++, this.fase = "reposo";
		for (let e of this.animaciones.values()) e.ok();
		this.animaciones.clear(), this.particulas = [], this.alCambiar(!1), this.fin.signal.aborted || this.fija(), this.alSumar?.();
	}
	textura(e, t, n) {
		let r = this.g;
		r.activeTexture(r.TEXTURE0 + e), n && r.deleteTexture(n);
		let i = r.createTexture();
		r.bindTexture(r.TEXTURE_2D, i), t ? r.texImage2D(r.TEXTURE_2D, 0, r.RGBA, r.RGBA, r.UNSIGNED_BYTE, t) : r.texImage2D(r.TEXTURE_2D, 0, r.RGBA, 96, 128, 0, r.RGBA, r.UNSIGNED_BYTE, this.pixeles);
		let a = e === 6 ? r.REPEAT : r.CLAMP_TO_EDGE;
		for (let [e, t] of [
			[r.TEXTURE_WRAP_S, a],
			[r.TEXTURE_WRAP_T, a],
			[r.TEXTURE_MIN_FILTER, r.LINEAR],
			[r.TEXTURE_MAG_FILTER, r.LINEAR]
		]) r.texParameteri(r.TEXTURE_2D, e, t);
		return i;
	}
	lugar(e) {
		return this.uniformes.has(e) || this.uniformes.set(e, this.g.getUniformLocation(this.programa, e)), this.uniformes.get(e) ?? null;
	}
	mide() {
		let { width: e, height: t } = this.p.caja.getBoundingClientRect();
		if (this.w = e, this.h = t, !e || !t) return;
		let n = Math.min(devicePixelRatio || 1, this.calidad);
		this.g && (this.p.lienzo.width = e * n, this.p.lienzo.height = t * n);
		let r = Math.min(n, 1.5);
		this.p.particulas.width = e * r, this.p.particulas.height = t * r, this.x2.setTransform(r, 0, 0, r, 0, 0);
		let i = e / t, [a, o] = i > f ? [1, f / i] : [i / f, 1];
		this.enc = [
			(1 - a) / 2,
			(1 - o) * this.encuadre,
			a,
			o
		];
	}
	aFoto(e, t) {
		return [this.enc[0] + e / this.w * this.enc[2], this.enc[1] + t / this.h * this.enc[3]];
	}
	aCaja([e, t]) {
		return [(e - this.enc[0]) / this.enc[2] * this.w, (t - this.enc[1]) / this.enc[3] * this.h];
	}
	dibuja(e) {
		let t = this.g;
		this.sucia &&= (t.activeTexture(t.TEXTURE5), t.texSubImage2D(t.TEXTURE_2D, 0, 0, 0, 96, 128, t.RGBA, t.UNSIGNED_BYTE, this.pixeles), !1), t.viewport(0, 0, this.p.lienzo.width, this.p.lienzo.height), this.valores(), t.uniform4fv(this.lugar("enc"), this.enc), t.uniform1f(this.lugar("tiempo"), this.calma ? 0 : e / 1e3 % 600);
		for (let e in this.u) t.uniform1f(this.lugar(e), this.u[e]);
		t.uniform2fv(this.lugar("dedo"), this.dedo), t.uniform2fv(this.lugar("giro"), this.giro), t.drawArrays(t.TRIANGLES, 0, 3);
	}
	pide() {
		this.cuadroPedido || this.fin.signal.aborted || (this.cuadroPedido = requestAnimationFrame((e) => {
			this.cuadroPedido = 0, this.cuadro(e);
		}));
	}
	brilla(e) {
		return this.calma ? Promise.resolve() : this.anima("brillo", -.02, 1.02, e);
	}
	anima(e, t, n, r, i = d) {
		return this.calma ? (this.u[e] = n, this.pide(), Promise.resolve()) : new Promise((a) => {
			this.animaciones.get(e)?.ok(), this.animaciones.set(e, {
				a: t,
				b: n,
				ms: r,
				curva: i,
				t0: performance.now(),
				ok: a
			}), this.u[e] = t, this.pide();
		});
	}
	vigila(e) {
		let t = e - (this.anterior || e);
		this.anterior = e, t <= 0 || t > 120 || (this.media = this.media * .92 + t * .08, ++this.cuadros > 30 && this.media > 22 && this.calidad > 1 && (this.calidad = this.calidad > 1.5 ? 1.5 : 1, this.cuadros = 0, this.media = 16, this.mide()));
	}
	cuadro(e) {
		if (this.fin.signal.aborted) return;
		let t = !1;
		this.vigila(e);
		for (let [n, r] of [...this.animaciones]) {
			let i = l((e - r.t0) / r.ms);
			this.u[n] = r.a + (r.b - r.a) * r.curva(i), i >= 1 ? (this.animaciones.delete(n), r.ok()) : t = !0;
		}
		let n = (e, n, r) => {
			let i = n - this.u[e];
			Math.abs(i) > .01 ? (this.u[e] += i * r, t = !0) : this.u[e] = n;
		};
		n("foco", this.metaFoco, .12), n("activo", this.toco && (this.fase === "espera" || this.fase === "cierra") ? 1 : 0, .09);
		for (let e of [0, 1]) {
			let n = this.meta[e] - this.giro[e];
			Math.abs(n) > 2e-4 && (this.giro[e] += n * .09, t = !0);
		}
		this.avanza(e) && (t = !0), this.pinta(e), t || this.particulas.length ? this.pide() : this.anterior = 0;
	}
	pinta(e) {
		this.g && this.listo && this.w && this.dibuja(e), this.hayParticulas() ? (this.x2.clearRect(0, 0, this.w, this.h), this.pinto = !0, this.pintaParticulas(), this.x2.globalAlpha = 1) : this.pinto &&= (this.x2.clearRect(0, 0, this.w, this.h), !1);
	}
	hayParticulas() {
		return this.particulas.length > 0;
	}
	limpiaMalla() {
		this.r.fill(0), this.f.fill(0), this.sube();
	}
	sube() {
		this.aPixeles(this.r);
	}
	aPixeles(e) {
		for (let t = 0; t < this.r.length; t++) this.pixeles[t * 4] = Math.min(255, e[t] * 255), this.pixeles[t * 4 + 1] = Math.min(255, this.f[t] * 255);
		this.sucia = !0;
	}
	cubierta() {
		let e = 0;
		for (let t of this.zona) this.r[t] > .42 && e++;
		return this.zona.length ? e / this.zona.length : 1;
	}
	pista(e) {
		this.p.pista.classList.toggle("ver", e), this.p.pista.tabIndex = e ? 0 : -1, !e && document.activeElement === this.p.pista && this.p.alEsconder?.();
	}
	toca(e, t) {
		this.listo && this.w && (this.dedo = this.aFoto(e, t), this.calma || (this.meta = [(e / this.w - .5) * -.03, (t / this.h - .5) * -.014]), this.fase === "reposo" && (this.metaFoco = 1), this.fase === "espera" && (this.abajo || this.guion) && (this.toco = !0, this.guion || this.pista(!1), clearTimeout(this.paciencia), this.descubre(e, t)), this.pide());
	}
	solo() {
		if (this.fase !== "espera" || this.guion) return;
		clearTimeout(this.paciencia), this.pista(!1);
		let e = this.calma ? [] : this.ruta();
		if (e.length < 2) return void this.termina();
		let t = performance.now();
		this.guion = !0, this.ant = null;
		let n = (r) => {
			let i = l((r - t) / 2300);
			if (this.fase === "espera") {
				let t = i * (e.length - 1), n = Math.min(e.length - 2, Math.floor(t)), [r, a] = [e[n], e[n + 1]], o = u(t - n);
				this.toca(...this.aCaja([r[0] + (a[0] - r[0]) * o, r[1] + (a[1] - r[1]) * o]));
			}
			this.fase !== "espera" || this.fin.signal.aborted ? this.guion = !1 : i < 1 ? requestAnimationFrame(n) : (this.guion = !1, this.termina());
		};
		requestAnimationFrame(n);
	}
	async termina() {
		this.fase === "espera" && (this.fase = "cierra", clearTimeout(this.paciencia), this.pista(!1), this.p.caja.classList.remove("activa"), this.meta = [0, 0], await this.remata(), this.fase === "cierra" && (this.k++, this.fase = "reposo", this.toco = !1, Object.assign(this.u, {
			lleno: 0,
			jabon: 0
		}), this.limpiaMalla(), this.fija(), this.alCambiar(!0), this.alSumar?.(), this.k < this.total && this.brilla(1700), this.pide()));
	}
}, v = (e, t) => `#extension GL_OES_standard_derivatives : enable
#ifdef GL_OES_standard_derivatives
#define PIXEL(x) fwidth(x)
#else
#define PIXEL(x) 0.
#endif
precision highp float;varying vec2 v;uniform sampler2D a,b,c,m,n,w,r;
uniform sampler2D agua;uniform float h,h2,jabon,lleno,brillo,foco,tiempo,activo,chorro,golpe;uniform vec2 dedo,giro,boca;uniform vec4 charco,suelo;
vec3 A,B,C;float d,s,carro,ancho,lleva;
// Los restos de espuma que quedan junto a la unión, siempre del lado que falta por lavar: lo limpio no se vuelve a ensuciar.
float restos(float H){
 float x=d-H,e=ancho*.86-abs(x-ancho*.90),orla=max(ancho*.14,min(.035,PIXEL(e)*.9));
 return step(.001,H)*step(H,.999)*carro*step(0.,x)*smoothstep(-orla,orla,e)*smoothstep(.003,.009,ancho)*lleva;}
// La foto en reposo con lo limpio hasta H. El dedo destapa esta misma foto con H en el sello que sigue.
vec3 estado(float H){
 float x=d-H,hay=step(.001,H)*step(H,.999)*carro*smoothstep(-.004,.012,x);
 vec3 q=mix(A,B,1.-smoothstep(H-s,H+s,d));
 q*=1.-.38*hay*(1.-smoothstep(ancho,ancho+.030,abs(x-ancho*.90)))*lleva;
 q*=1.-.35*hay*(1.-smoothstep(0.,.05,x));
 return mix(q,C,restos(H));}
// Qué tan gruesa va el agua: la malla dice por dónde y el ruido la parte en hilos que siguen la forma.
float grosor(vec2 z){
 float k=z.x+(texture2D(n,z).a-.5)*.5+(texture2D(r,z*vec2(1.7,2.6)).g-.5)*.012;
 float t=texture2D(r,vec2(k*7.,z.y*.8-tiempo*.42)).r*.6+texture2D(r,vec2(k*10.,z.y*1.5-tiempo*.8)).g*.4;
 t=mix(t,.50+.35*(t-.5),${t}*smoothstep(.62,.80,texture2D(n,z).g));
 return texture2D(agua,z).r*(.30+1.35*t);}
void main(){
 vec2 u=v+(texture2D(m,v).b-.45)*giro;
 vec3 M=texture2D(m,u).rgb,R=texture2D(r,u*vec2(3.,4.)).rgb,F=texture2D(r,u*vec2(8.,10.67)).rgb;
 vec2 G=texture2D(w,u).rg;vec4 W=texture2D(agua,u),no=texture2D(n,u);
 float cub=M.g;d=M.r+(F.r-.5)*.022;s=mix(${e},.014,smoothstep(.2,.8,no.b));
 s=max(s,min(.05,PIXEL(d)*.9));
 float hecho=1.-smoothstep(h-s,h+s,d),luego=1.-smoothstep(h2-s,h2+s,d),hasta=1.-smoothstep(h2-s,h2+s,d-cub*.045);
 // el piso mojado tiembla mientras cae agua
 carro=no.b;float piso=(1.-carro)*smoothstep(.55,.68,u.y);
 vec2 ru=vec2(texture2D(r,u*vec2(2.,7.)+vec2(0.,tiempo*.10)).r-.5,0.)*.020*piso*activo;
 A=texture2D(a,u+ru).rgb;B=texture2D(b,u+ru).rgb;C=texture2D(c,u).rgb;
 vec3 E=texture2D(c,u-vec2(0.,G.g*.010+(1.-jabon)*.05)).rgb;
 // barro mojado: más oscuro donde ya cayó agua
 A*=1.-.30*smoothstep(.04,.75,W.a+(R.r-.5)*.35*step(.02,W.a))*carro;
 float grumo=texture2D(r,u*vec2(2.3,3.1)+.37).r;
 ancho=max(.002,.024*smoothstep(.42,.74,grumo)*(.7+.6*F.b));lleva=smoothstep(.30,.62,cub);
 vec3 col=estado(h);
 float limpio=hecho*carro,q=0.;
 if(h2>h){
  // la espuma de este sello llega también a los restos que van a quedar: así no aparece nada nuevo al terminar
  float banda=max(clamp(hasta-hecho,0.,1.),restos(h2)*(1.-hecho));
  float cae=smoothstep(0.,.30,jabon*1.55-u.y*.55-R.r*.55+.10);
  // el agua abre la espuma; las burbujas festonean el borde. Lo que el dedo no tocó se enjuaga de arriba abajo
  float sobra=lleno*1.7*smoothstep(0.,.35,lleno*1.55-(u.y-.20)*1.7-R.r*.25)+step(.999,lleno)*2.;
  float g=G.r+sobra+(R.g-.5)*.30-F.b*.22*cub;q=smoothstep(.40,.52,g);
  float ga=texture2D(w,u+vec2(-.007,-.012)).r+sobra+(R.g-.5)*.30-F.b*.22*cub;
  vec3 fin=estado(h2);
  // sombra de la espuma sobre la pintura y filo iluminado
  fin*=1.-.50*(1.-smoothstep(.40,.56,ga))*q*cub*banda;
  col=mix(mix(col,E,banda*cae),fin,q);
  col+=smoothstep(.34,.42,g)*(1.-smoothstep(.42,.50,g))*cub*banda*cae*vec3(.16,.18,.19);
  limpio=mix(hecho,luego,q)*carro;
 }
 // luz que recorre la carrocería con la forma real del carro
 vec3 nn=vec3(no.rg*2.-1.,0.);nn.z=sqrt(max(0.,1.-dot(nn.xy,nn.xy)));
 float ang=brillo*3.1-1.55;vec3 H=normalize(vec3(sin(ang)*.95,.55,cos(ang)*.75+.35));
 float e1=pow(max(dot(nn,H),0.),46.)*step(-.02,brillo)*(1.-smoothstep(.92,1.,brillo));
 vec2 k=(dedo-u)*vec2(.75,-1.);vec3 Hd=normalize(vec3(k*2.4,.62));
 float e2=pow(max(dot(nn,Hd),0.),34.)*foco*exp(-dot(k,k)*9.);
 col+=limpio*vec3(1.,.95,.90)*(e1*.55+e2*.50)*(.35+B);
 if(W.a>.01){
  // el agua que corre: dobla lo que hay debajo, va turbia o clara y brilla en los bordes de cada hilo
  float g0=grosor(u);vec2 dg=(vec2(grosor(u+vec2(.0032,0.)),grosor(u+vec2(0.,.0048)))-g0)*vec2(1.,-1.);
  float cubre=smoothstep(.13,.30,g0)*carro,luz=.45+.55*clamp(nn.y*.6+nn.z*.6,0.,1.);
  col+=(texture2D(b,u-dg*vec2(.10,-.06)).rgb-B)*cubre*limpio;
  col*=1.-.16*cubre*limpio;
  // recién mojada, la pintura queda más profunda y con un filo de luz
  col+=W.a*limpio*(vec3(.42,.52,.56)*pow(clamp(1.-nn.z,0.,1.),2.)*.42+vec3(.9,.97,1.)*pow(max(dot(nn,vec3(.23,.74,.63)),0.),18.)*.30);
  float turbia=clamp(W.g*(.55+1.5*g0),0.,1.)*smoothstep(.02,.20,W.r)*carro;
  col=mix(col,vec3(.43,.34,.25)*luz*(.80+.5*g0),turbia*.86);
  float vidrio=${t}*(1.-smoothstep(.05,.20,dot(B,vec3(.33))));
  vec3 N=normalize(vec3(nn.xy-dg*(4.5-2.*turbia),nn.z+.02));
  float chispa=pow(max(dot(N,vec3(.23,.74,.63)),0.),42.),filo=clamp(dot(dg,vec2(-3.,5.)),0.,1.);
  col+=cubre*(1.-.60*vidrio)*vec3(.74,.86,.90)*(chispa*.70*(1.-.25*turbia)+filo*.40*(1.-.72*turbia));
  // la espuma que se soltó baja en copos cada vez más chicos
  float copo=W.b*1.15+(texture2D(r,vec2(u.x*3.6,u.y*3.2-tiempo*.72)).r-.5)*1.25+(texture2D(r,vec2(u.x*9.,u.y*8.5-tiempo*1.9)).b-.4)*.22;
  float es=smoothstep(.36,.62,copo)*smoothstep(.02,.14,W.b)*carro;
  vec3 blanca=mix(C,vec3(.86,.89,.90)*(.45+.55*luz),.45)*(.86+.22*smoothstep(.45,.95,copo));
  col=mix(col,mix(blanca,vec3(.66,.58,.48)*(.5+.5*luz),clamp(W.g*.7,0.,.55)),es*.88);
 }
 if(charco.z>.01){
  // el charco debajo: turbio al principio, claro después
  float ys=mix(suelo.y,suelo.w,clamp((u.x-suelo.x)/(suelo.z-suelo.x),-.3,1.3));
  vec2 z=vec2((u.x-charco.x)/charco.y,(u.y-ys-.018)/.050);
  float onda=texture2D(r,vec2(u.x*1.6,u.y*8.)+vec2(tiempo*.03,-tiempo*.07)).g;
  float ch=smoothstep(.0,.80,1.-dot(z,z)+(texture2D(r,u*vec2(.7,1.9)+.2).r-.5)*.8)*smoothstep(0.,.35,charco.z)*(1.-carro);
  col=mix(col,mix(col*.80+vec3(.016,.034,.040),vec3(.285,.225,.165),charco.w*.85),ch*.78);
  col+=ch*mix(vec3(.26,.38,.42),vec3(.42,.37,.30),charco.w*.7)*smoothstep(.45,.95,onda)*.34;
 }
 if(chorro>.01){
  // el abanico de agua: sale angosto de la boca, se abre y se deshace antes de pegar
  vec2 F1=v*vec2(.75,1.),O=boca*vec2(.75,1.),J=dedo*vec2(.75,1.)-O;float L=max(length(J),.001);J/=L;
  float s1=dot(F1-O,J)/L,t1=dot(F1-O,vec2(-J.y,J.x)),sc=clamp(s1,0.,1.1),an=.004+.060*sc*sqrt(max(sc,0.)),e=abs(t1)/an;
  if(s1>0.&&s1<1.5&&abs(t1)<.16){
   float pulso=.80+.35*texture2D(r,vec2(.31,s1*L*.7-tiempo*1.9)).r;
   vec2 z=vec2(t1/an*.30+.3,s1*L-tiempo*2.6);z.x+=(texture2D(r,vec2(t1*3.,z.y*1.3)).g-.5)*.16*sc;
   float k1=texture2D(r,z*vec2(1.,1.1)).r,k2=texture2D(r,z*vec2(2.7,2.9)).g,k3=texture2D(r,z*vec2(6.,9.)).r;
   float hebra=k1*.40+mix(k2,k3,sc*.5)*.60,llega=1.-smoothstep(.90,1.06,s1+(k2-.5)*.10);
   float cuerpo=(1.-smoothstep(.15,1.20,e+(k2-.5)*.8))*llega;
   col=mix(col,vec3(.86,.905,.92),cuerpo*(.20+.62*smoothstep(.34,.78,hebra))*(.60+.40*sc)*pulso*mix(1.,.66,carro)*chorro);
   col+=vec3(.56,.61,.63)*exp(-e*e*.8)*llega*sc*.09*pulso*chorro;
   // el golpe: agua deshecha, blanca en el centro y que se pierde hacia afuera
   float ra=length(vec2(t1/.066,(s1-1.)*L/.036));
   float nz=texture2D(r,F1*7.+vec2(tiempo*2.9,-tiempo*4.1)).r*.5+texture2D(r,F1*17.-vec2(tiempo*4.7,tiempo*3.3)).g*.5;
   col=mix(col,vec3(.92,.95,.96),clamp(exp(-ra*ra*1.25)*(.60+1.9*(nz-.42)),0.,.90)*pulso*chorro*golpe);
  }
 }
 gl_FragColor=vec4(col,1.);}`, y = (e, t) => h(e, e, (n) => {
	let r = e / 2, i = n.createRadialGradient(r, r, 0, r, r, r);
	for (let [e, n] of t) i.addColorStop(e, n);
	n.fillStyle = i, n.fillRect(0, 0, e, e);
}), b = y(32, [
	[0, "rgba(214,231,237,.86)"],
	[.4, "rgba(190,212,220,.58)"],
	[1, "rgba(176,202,211,0)"]
]), x = y(32, [
	[0, "rgba(178,160,138,.72)"],
	[.4, "rgba(150,130,108,.46)"],
	[1, "rgba(130,110,88,0)"]
]), S = y(64, [
	[0, "rgba(206,224,230,.30)"],
	[.45, "rgba(206,224,230,.13)"],
	[1, "rgba(206,224,230,0)"]
]), C = class extends _ {
	escena = "carro";
	colorea = v(".014", "1.");
	conVidrios = !0;
	orden = /* @__PURE__ */ new Float32Array(12288);
	unidades = [
		"a",
		"b",
		"c",
		"m",
		"n",
		"w",
		"r",
		"agua"
	];
	corriente = null;
	gotas = [];
	resto = 0;
	chorro = 0;
	golpe = 0;
	boca = [1, 0];
	antes = null;
	charco = {
		x: .5,
		cantidad: 0,
		turbio: 0
	};
	baja = Float32Array.from({ length: 96 }, (e, t) => .86 + .13 * Math.abs(Math.sin(t * 1.7) * Math.sin(t * .61 + 1)) ** .6);
	async cargarCapas() {
		let e = await Promise.all([
			"sucio",
			"limpio",
			"espuma",
			"mapa",
			"normal"
		].map((e) => m(`/escenas/${this.escena}/${e}.webp`)));
		e.forEach((e, t) => this.textura(t, e)), h(96, 128, (t) => {
			let n = (e) => (t.drawImage(e, 0, 0, 96, 128), t.getImageData(0, 0, 96, 128).data), r = n(e[3]), i = n(e[4]);
			this.orden = this.orden.map((e, t) => i[t * 4 + 2] > 127 ? r[t * 4] / 255 : -1);
		}, !0), h(192, 256, (t) => {
			let n = (e) => (t.drawImage(e, 0, 0, 192, 256), t.getImageData(0, 0, 192, 256).data);
			this.corriente = new a(n(e[4]), n(e[3]), this.conVidrios ? n(e[1]) : void 0), this.textura(7, t.canvas);
		}, !0), this.subeAgua();
		let t = e[4], { naturalWidth: n, naturalHeight: r } = t;
		h(n, r, (e) => {
			e.drawImage(t, 0, 0);
			let { data: i } = e.getImageData(0, 0, n, r);
			this.corriente.anotaCurso(i, n, r);
			let a = this.g;
			a.activeTexture(a.TEXTURE4), a.texImage2D(a.TEXTURE_2D, 0, a.RGBA, n, r, 0, a.RGBA, a.UNSIGNED_BYTE, new Uint8Array(i.buffer));
		}, !0);
	}
	subeAgua() {
		let e = this.g;
		this.corriente.aPixeles(), e.activeTexture(e.TEXTURE7), e.texImage2D(e.TEXTURE_2D, 0, e.RGBA, 192, 256, 0, e.RGBA, e.UNSIGNED_BYTE, this.corriente.pixeles), this.aguaSucia = !1;
	}
	aguaSucia = !1;
	altura(e) {
		return e <= 0 ? -9 : e >= this.total ? 9 : e / this.total;
	}
	valores() {
		this.g.uniform1f(this.lugar("h"), this.altura(this.k)), this.g.uniform1f(this.lugar("h2"), this.altura(this.fase === "reposo" || this.fase === "premio" ? this.k : this.k + 1));
		let e = this.g;
		this.aguaSucia && this.subeAgua(), e.uniform1f(this.lugar("chorro"), this.chorro), e.uniform1f(this.lugar("golpe"), this.golpe), e.uniform2fv(this.lugar("boca"), this.boca), e.uniform4f(this.lugar("charco"), this.charco.x, .13 + .17 * this.charco.cantidad, this.charco.cantidad, this.charco.turbio), e.uniform4fv(this.lugar("suelo"), this.corriente.apoyos);
	}
	async llega() {
		let [e, t] = [this.k / this.total, (this.k + 1) / this.total];
		this.zona = [], this.orden.forEach((n, r) => n >= e && (n < t || t === 1) && this.zona.push(r)), this.corriente.prepara(this.altura(this.k), this.altura(this.k + 1)), await this.anima("jabon", 0, 1, 1250, (e) => e * (2 - e));
	}
	ruta() {
		let e = /* @__PURE__ */ new Map();
		for (let t of this.zona) {
			let [n, r] = [Math.floor(t / 96), t % 96], i = e.get(n) ?? [r, r];
			e.set(n, [Math.min(i[0], r), Math.max(i[1], r)]);
		}
		let t = [...e.keys()].sort((e, t) => e - t), n = Math.max(5, Math.floor(t.length / 7)), r = [];
		for (let i = Math.min(2, t.length - 1), a = !1; i >= 0 && i < t.length; i += n, a = !a) {
			let n = t[i], [o, s] = e.get(n), c = [[o / 96, n / 128], [s / 96, n / 128]];
			r.push(...a ? c.reverse() : c);
		}
		return r;
	}
	descubre() {
		let [e, t] = [this.dedo[0] * 96, this.dedo[1] * 128], n = 30 / this.w * this.enc[2] * 96, r = this.ant ?? [e, t], i = Math.max(1, Math.ceil(Math.hypot(e - r[0], t - r[1]) / 2));
		for (let a = 1; a <= i; a++) {
			let [o, s] = [r[0] + (e - r[0]) * a / i, r[1] + (t - r[1]) * a / i];
			for (let e = Math.max(0, Math.floor(s - n)); e <= Math.min(127, s + n); e++) for (let t = Math.max(0, Math.floor(o - n)); t <= Math.min(95, o + n); t++) {
				let r = 1 - ((t - o) ** 2 + (e - s) ** 2) / (n * n);
				if (r <= 0) continue;
				let i = e * 96 + t;
				this.r[i] = Math.min(1, this.r[i] + r * .55), this.f[i] = Math.min(1, this.f[i] + r * .5);
			}
		}
		this.ant = [e, t], this.cubierta() > .93 && this.termina();
	}
	avanza(t) {
		if (!this.corriente) return !1;
		let n = this.fase === "espera" || this.fase === "cierra";
		this.resto += Math.min(100, t - (this.reloj || t - 16.666666666666668)), this.reloj = t;
		let r = Math.floor(this.resto / e + .001);
		this.resto = Math.max(0, this.resto - r * e);
		for (let e = 0; e < r; e++) n && this.chorrea(), this.calma ? this.sinAgua() : this.cae();
		n && r && this.sube();
		let i = n || this.corriente.viva || this.gotas.length > 0 || this.charco.cantidad > 0 || this.chorro > 0;
		return i || (this.reloj = this.resto = 0), i;
	}
	chorrea() {
		let { r: e, f: t, baja: n } = this;
		for (let r = 127; r > 0; r--) for (let i = 0; i < 96; i++) {
			let a = r * 96 + i, o = e[a - 96] * n[i] - .006;
			o > e[a] && (e[a] += (o - e[a]) * .3), t[a] = Math.max(t[a] * .972, t[a - 96] * .985 * .93);
		}
		for (let e = 0; e < 2; e++) for (let e = 0; e < 128; e++) {
			let n = t[e * 96];
			for (let r = 1; r < 95; r++) {
				let i = e * 96 + r, a = t[i];
				t[i] = a * .5 + (n + t[i + 1]) * .25, n = a;
			}
		}
	}
	cae() {
		let e = this.corriente, { charco: t } = this, n = this.fase === "espera" && this.toco && (this.abajo || this.guion);
		if (this.chorro = n ? this.chorro + (1 - this.chorro) * .3 : this.chorro < .02 ? 0 : this.chorro * .74, n) {
			let t = [this.dedo[0] * .55 + .62, this.enc[1] - .05];
			if (!this.antes) this.boca = t;
			else for (let e of [0, 1]) this.boca[e] += (t[e] - this.boca[e]) * .14;
			let n = e.hayPiel(...this.dedo);
			this.golpe += ((n ? 1 : .25) - this.golpe) * .3, e.moja(this.antes ?? this.dedo, this.dedo, 30 / this.w * this.enc[2], this.chorro), this.antes = [...this.dedo], n && this.salpica();
		} else this.antes = null;
		let r = this.fase === "premio" || this.fase === "reposo" && this.k >= this.total;
		e.viva && (this.gotea(), e.paso(r), this.aguaSucia = !0), t.cantidad = t.cantidad < .012 ? 0 : t.cantidad * (n ? .997 : r ? .9 : .978), t.turbio *= n ? .997 : .988, this.mueve(r);
	}
	nueva(e) {
		this.gotas.length < (this.calidad > 1 ? 260 : 90) && this.gotas.push({
			vx: 0,
			vy: 0,
			l: 1,
			vida: 1,
			gasta: .02,
			piso: 1e4,
			turbia: !1,
			...e
		});
	}
	salpica() {
		let [e, t] = this.aCaja(this.dedo), [n, r] = this.aCaja(this.boca), i = Math.hypot(e - n, t - r) || 1, [a, o] = [(e - n) / i, (t - r) / i], s = this.corriente.turbiaEn(this.corriente.casilla(...this.dedo));
		for (let n = 0; n < 4; n++) {
			let n = (Math.random() + Math.random() - 1) * 3.4;
			this.nueva({
				tipo: "salta",
				x: e + (Math.random() - .5) * 34,
				y: t + (Math.random() - .5) * 16,
				vx: a * 1.1 - o * n * .4 + n * .8,
				vy: o * .7 - Math.random() * 2.5,
				l: .7 + Math.random() ** 3 * 1.7,
				gasta: .017 + Math.random() * .014,
				turbia: Math.random() < s * .7
			});
		}
		Math.random() < .55 && this.nueva({
			tipo: "niebla",
			x: e + (Math.random() - .5) * 44,
			y: t + (Math.random() - .5) * 26,
			vx: a * .5 + (Math.random() - .5) * 1.1,
			vy: -.1 - Math.random() * .35,
			l: 15 + Math.random() * 16,
			gasta: .022
		});
	}
	pisoEn(e) {
		let [t] = this.aFoto(e, 0), { suelo: n } = this.corriente;
		return this.aCaja([0, n[Math.min(191, Math.max(0, Math.floor(t * 192)))]])[1];
	}
	gotea() {
		let e = this.corriente, { bordes: t } = e;
		for (let n = 0; n < 22 && t.length; n++) {
			let n = t[Math.floor(Math.random() * t.length)], r = e.aguaEn(n);
			if (r < .07 || Math.random() > r * 1.5) continue;
			let [i, a] = this.aCaja([(n % 192 + Math.random()) / 192, Math.floor(n / 192) / 256]), o = this.pisoEn(i) + (Math.random() - .35) * this.h * .035;
			o < a + 3 ? this.llegaAlPiso(i, a, e.turbiaEn(n)) : this.nueva({
				tipo: "cae",
				x: i,
				y: a,
				vy: .4,
				l: .8 + Math.random() ** 2 * 1.1,
				gasta: 0,
				piso: o,
				turbia: Math.random() < e.turbiaEn(n) * 1.3
			});
		}
	}
	llegaAlPiso(e, t, n) {
		let { charco: r } = this, [i] = this.aFoto(e, t);
		r.x += (i - r.x) * (r.cantidad < .05 ? 1 : .03), r.cantidad = Math.min(1, r.cantidad + .016), r.turbio += (Math.max(n, this.conVidrios ? this.corriente.lodo : 0) - r.turbio) * .06;
	}
	mueve(e) {
		let t = [];
		this.gotas = this.gotas.filter((n) => (n.vida -= e ? Math.max(.06, n.gasta) : n.gasta, n.vida <= 0 || n.y > this.h + 20 ? !1 : (n.tipo === "aro" ? n.l += .42 : n.tipo === "niebla" ? n.l += .75 : n.vy += .21, n.vx *= .985, n.x += n.vx, n.y += n.vy, n.tipo !== "cae" || n.y < n.piso || (this.llegaAlPiso(n.x, n.piso, +!!n.turbia), Math.random() < .35 && t.push({
			...n,
			tipo: "aro",
			y: n.piso,
			vx: 0,
			vy: 0,
			l: 1.5,
			vida: 1,
			gasta: .045
		}), Math.random() < .7 && t.push({
			...n,
			tipo: "rebota",
			y: n.piso - 1,
			vx: (Math.random() - .5) * 1.8,
			vy: -.7 - Math.random() * 1.3,
			l: .4 + Math.random() * .4,
			vida: 1,
			gasta: .07
		}), !1)))), this.gotas.push(...t);
	}
	hayParticulas() {
		return this.gotas.length > 0;
	}
	pintaParticulas() {
		let e = this.x2;
		for (let t of this.gotas) {
			if (t.tipo === "niebla") {
				e.globalAlpha = t.vida * Math.min(1, (1 - t.vida) * 6) * .42, e.drawImage(S, t.x - t.l, t.y - t.l, t.l * 2, t.l * 2);
				continue;
			}
			if (t.tipo === "aro") {
				e.globalAlpha = t.vida * .17, e.strokeStyle = t.turbia ? "#b3a592" : "#b9d0d6", e.lineWidth = .8, e.beginPath(), e.ellipse(t.x, t.y, t.l, t.l * .34, 0, 0, 7), e.stroke();
				continue;
			}
			let n = 1 + Math.min(.9, Math.hypot(t.vx, t.vy) * .12);
			e.globalAlpha = Math.min(1, t.vida * 1.8) * .85, e.save(), e.translate(t.x, t.y), e.rotate(Math.atan2(t.vy, t.vx));
			let r = t.l * (t.tipo === "cae" ? .72 : 1);
			e.drawImage(t.turbia ? x : b, -t.l * n, -r, t.l * 2 * n, r * 2), e.restore();
		}
	}
	alCambiar(e) {
		e || this.sinAgua();
	}
	sinAgua() {
		(this.corriente?.viva || this.gotas.length || this.charco.cantidad || this.chorro) && (this.corriente?.vacia(), this.aguaSucia = !0, this.gotas = [], this.antes = null, this.chorro = this.golpe = this.charco.cantidad = this.charco.turbio = 0);
	}
	remata() {
		return this.calma || this.corriente.enjuaga(.5), this.anima("lleno", 0, 1, 700, (e) => e);
	}
}, w = (e, t, n) => new C(e, t, n).empezar(), T = class extends C {
	escena = "moto";
	colorea = v(".13", "0.");
	conVidrios = !1;
	encuadre = .3;
}, E = (e, t, n) => new T(e, t, n).empezar();
export { w as carro, E as moto };
