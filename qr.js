// ============================================================
// QR DE LA BODA — pestaña QR de /admin y /setup
//   const qr = crearEditorQR({ panel, vista, leer, avisar })
//   qr.cargar(guardado)   qr.valor()   qr.ver(true|false)
// leer() da la boda tal como está en el formulario: { enlace, slug,
// nombres, fecha, fuente, fondo, tinte }. El código en sí lo calcula
// qrcode.js; aquí se dibuja con los colores y la letra de la boda.
// ============================================================
(function () {
    'use strict';

    const OPCIONES = {
        formato: { tarjeta: 'Tarjeta para mesa', solo: 'Solo el código' },
        forma: { redondo: 'Suave', puntos: 'Puntos', corazones: 'Corazones', cuadrado: 'Clásico' },
        color: { boda: 'De la boda', degradado: 'Degradado', negro: 'Negro' },
        centro: { iniciales: 'Iniciales', corazon: 'Corazón', anillos: 'Anillos', nada: 'Nada' }
    };
    const TITULOS = { formato: 'Formato', forma: 'Dibujo', color: 'Color', centro: 'En el centro' };
    const TEXTO = 'Escanéame y comparte tus fotos';
    const TINTA = '#1d1a22';
    const MARGEN = 4; // módulos en blanco alrededor: sin ellos no se lee

    const HUECO = 0.145; // radio del centro: tapa un 7 %, y el código aguanta mucho más

    // ── TRAZADO (en módulos; sirve igual para el lienzo y para SVG) ──
    const rect = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
    const circulo = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
    // Corazón centrado de ancho 2r
    const corazon = (cx, cy, r) => {
        const p = (x, y) => `${(cx + x * r).toFixed(3)} ${(cy + y * r).toFixed(3)}`;
        return `M${p(0, 0.95)}C${p(-1.5, -0.05)} ${p(-1, -1)} ${p(-0.5, -0.92)}C${p(-0.2, -0.9)} ${p(0, -0.65)} ${p(0, -0.45)}C${p(0, -0.65)} ${p(0.2, -0.9)} ${p(0.5, -0.92)}C${p(1, -1)} ${p(1.5, -0.05)} ${p(0, 0.95)}z`;
    };

    function calcular(enlace) {
        const q = window.qrcode(0, 'H'); // H: se lee aunque el centro esté tapado
        q.addData(enlace);
        q.make();
        return q;
    }

    function trazar(q, forma, hueco) {
        const n = q.getModuleCount();
        const enOjo = (f, c) => (f < 7 && (c < 7 || c >= n - 7)) || (f >= n - 7 && c < 7);
        const enCentro = (f, c) => hueco && Math.hypot(f + 0.5 - n / 2, c + 0.5 - n / 2) < hueco + 0.35;
        const lleno = (f, c) => f >= 0 && c >= 0 && f < n && c < n && !enOjo(f, c) && !enCentro(f, c) && q.isDark(f, c);
        let d = '';
        for (let f = 0; f < n; f++) {
            for (let c = 0; c < n; c++) {
                if (!lleno(f, c)) continue;
                if (forma === 'puntos') d += circulo(c + 0.5, f + 0.5, 0.5);
                else if (forma === 'corazones') d += corazon(c + 0.5, f + 0.5, 0.64);
                else if (forma === 'cuadrado') d += `M${c} ${f}h1v1h-1z`;
                else {
                    // Los módulos vecinos se unen; solo se redondean las puntas libres
                    const s = lleno(f - 1, c), i = lleno(f + 1, c), iz = lleno(f, c - 1), de = lleno(f, c + 1);
                    const r = (a, b) => (a || b ? 0 : 0.5);
                    const [a, b, e, g] = [r(s, iz), r(s, de), r(i, de), r(i, iz)];
                    d += `M${c + a} ${f}h${1 - a - b}a${b} ${b} 0 0 1 ${b} ${b}v${1 - b - e}a${e} ${e} 0 0 1 ${-e} ${e}h${e + g - 1}a${g} ${g} 0 0 1 ${-g} ${-g}v${g + a - 1}a${a} ${a} 0 0 1 ${a} ${-a}z`;
                }
            }
        }
        let ojos = '', pupilas = '';
        const [r1, r2, r3] = forma === 'cuadrado' ? [0, 0, 0] : [1.5, 0.8, 0.7];
        [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([x, y]) => {
            ojos += rect(x, y, 7, 7, r1) + rect(x + 1, y + 1, 5, 5, r2);
            pupilas += rect(x + 2, y + 2, 3, 3, r3);
        });
        return { n, d, ojos, pupilas };
    }

    // ── AYUDAS DE LA BODA ────────────────────────────────────
    const partes = (nombres) => String(nombres).split(/\s+(?:y|e|&|\+)\s+/i).map(p => p.trim()).filter(Boolean);
    const iniciales = (nombres) => partes(nombres).slice(0, 2).map(p => p[0].toUpperCase()).join('&') || '♥';
    const fechaLarga = (iso) => /^\d{4}-\d\d-\d\d$/.test(iso || '')
        ? new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

    // Cualquier color de la página (también var()) en #rrggbb, para el SVG
    function aHex(color) {
        const el = document.createElement('i');
        el.style.color = color;
        document.body.appendChild(el);
        const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        c.fillStyle = getComputedStyle(el).color;
        el.remove();
        c.fillRect(0, 0, 1, 1);
        return '#' + [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
    }

    const imagenes = new Map();
    function imagen(url) {
        if (!imagenes.has(url)) {
            const img = new Image();
            img.crossOrigin = 'anonymous'; // sin esto no se podría descargar el resultado
            img.src = url;
            imagenes.set(url, img.decode().then(() => img, () => { imagenes.delete(url); return null; }));
        }
        return imagenes.get(url);
    }

    const tonos = (color) => {
        if (color === 'negro') return [TINTA, TINTA];
        const base = aHex('var(--tint)');
        if (color !== 'degradado') return [base, base];
        // El segundo tono gira hacia un vecino y es igual de oscuro
        const gira = CSS.supports('color', 'oklch(from red l c h)') ? 'oklch(from var(--tint) 0.47 max(c, 0.09) calc(h - 70))' : 'color-mix(in srgb, var(--tint) 55%, #3b3a8c)';
        return [base, aHex(gira)];
    };

    // ── DIBUJO ───────────────────────────────────────────────
    async function dibujarCodigo(ctx, x, y, lado, boda, op) {
        const hueco = op.centro === 'nada' ? 0 : HUECO;
        const q = calcular(boda.enlace);
        const t = trazar(q, op.forma, hueco * q.getModuleCount());
        const [a, b] = tonos(op.color);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(lado / t.n, lado / t.n);
        const tinta = ctx.createLinearGradient(0, 0, t.n, t.n);
        tinta.addColorStop(0, a);
        tinta.addColorStop(1, b);
        ctx.fillStyle = tinta;
        ctx.fill(new Path2D(t.d));
        ctx.fill(new Path2D(t.ojos), 'evenodd');
        ctx.fill(new Path2D(t.pupilas));
        const m = t.n / 2;
        const r = hueco * t.n;
        if (op.centro === 'corazon') ctx.fill(new Path2D(corazon(m, m, r * 0.72)));
        ctx.restore();

        const cx = x + lado / 2, cy = y + lado / 2, R = hueco * lado;
        if (op.centro === 'iniciales') {
            ctx.fillStyle = a;
            ctx.textAlign = 'center';
            const texto = iniciales(boda.nombres);
            ajustar(ctx, texto, R * 1.75, R * 1.15, boda.fuente, 700);
            const caja = ctx.measureText(texto);
            ctx.fillText(texto, cx, cy + (caja.actualBoundingBoxAscent - caja.actualBoundingBoxDescent) / 2);
        }
        if (op.centro === 'anillos') {
            const img = await imagen('/anillos.png');
            if (img) {
                const h = R * 1.75, w = h * img.naturalWidth / img.naturalHeight;
                ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
            }
        }
    }

    // Deja puesta la letra más grande que quepa en el ancho
    function ajustar(ctx, texto, ancho, maximo, fuente, peso = 600) {
        const letra = (px) => `${peso} ${px}px '${fuente}', Georgia, serif`;
        ctx.font = letra(maximo);
        const px = Math.min(maximo, maximo * ancho / ctx.measureText(texto).width);
        ctx.font = letra(px);
        return px;
    }

    async function dibujarSolo(lienzo, boda, op) {
        const L = 1600;
        lienzo.width = lienzo.height = L;
        const ctx = lienzo.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, L, L);
        const n = calcular(boda.enlace).getModuleCount();
        const margen = L * MARGEN / (n + 2 * MARGEN);
        await dibujarCodigo(ctx, margen, margen, L - 2 * margen, boda, op);
    }

    // Tarjeta A6 vertical a 300 ppp
    async function dibujarTarjeta(lienzo, boda, op) {
        const W = 1240, H = 1748;
        const fondo = await imagen(boda.fondo);
        lienzo.width = W;
        lienzo.height = H;
        const ctx = lienzo.getContext('2d');
        ctx.fillStyle = '#f6eef1';
        ctx.fillRect(0, 0, W, H);
        if (fondo) {
            const k = Math.max(W / fondo.naturalWidth, H / fondo.naturalHeight);
            const w = fondo.naturalWidth * k, h = fondo.naturalHeight * k;
            ctx.drawImage(fondo, (W - w) / 2, (H - h) / 2, w, h);
            if (boda.tinte) {
                ctx.globalCompositeOperation = 'color';
                ctx.fillStyle = boda.tinte;
                ctx.fillRect(0, 0, W, H);
                ctx.globalCompositeOperation = 'source-over';
            }
        }
        const M = 88;
        ctx.save();
        ctx.shadowColor = 'rgba(45, 25, 55, 0.28)';
        ctx.shadowBlur = 60;
        ctx.shadowOffsetY = 18;
        ctx.fillStyle = '#fffdfd';
        ctx.fill(new Path2D(rect(M, M, W - 2 * M, H - 2 * M, 72)));
        ctx.restore();

        // Bloque de texto y código, centrado en la tarjeta
        const [a] = tonos(op.color);
        const ancho = W - 2 * M - 120;
        const p = partes(boda.nombres);
        const lineas = boda.nombres.length > 16 && p.length === 2 ? [p[0], `y ${p[1]}`] : [boda.nombres || 'Nuestra boda'];
        const px = Math.min(...lineas.map(l => ajustar(ctx, l, ancho, 124, boda.fuente)));
        const fecha = fechaLarga(boda.fecha);
        const lado = 760;
        const alto = lineas.length * px * 1.12 + (fecha ? 74 : 10) + 58 + lado + (op.texto ? 116 : 0);
        let y = (H - alto) / 2;
        ctx.textAlign = 'center';
        ctx.fillStyle = TINTA;
        lineas.forEach(l => {
            ctx.font = `600 ${px}px '${boda.fuente}', Georgia, serif`;
            y += px * 1.12;
            ctx.fillText(l, W / 2, y - px * 0.22);
        });
        if (fecha) {
            ctx.font = "500 40px 'Figtree', sans-serif";
            ctx.fillStyle = '#514b58';
            ctx.fillText(fecha, W / 2, y + 48);
            y += 74;
        } else y += 10;
        y += 58;
        await dibujarCodigo(ctx, (W - lado) / 2, y, lado, boda, op);
        if (op.texto) {
            ctx.fillStyle = a;
            ctx.textAlign = 'center';
            ajustar(ctx, op.texto, ancho, 50, 'Figtree');
            ctx.fillText(op.texto, W / 2, y + lado + 100);
        }
    }

    async function dibujar(lienzo, boda, op) {
        await Promise.all([[boda.fuente, boda.nombres], ['Figtree', op.texto]]
            .map(([f, t]) => document.fonts.load(`600 60px '${f}'`, t || 'A').catch(() => {})));
        await (op.formato === 'solo' ? dibujarSolo : dibujarTarjeta)(lienzo, boda, op);
    }

    // Vectorial, para imprenta. Sin iniciales ni anillos (dependen de una
    // letra o de una foto): en su lugar va el corazón.
    function comoSVG(boda, op) {
        const q = calcular(boda.enlace);
        const hueco = op.centro === 'nada' ? 0 : HUECO * q.getModuleCount();
        const t = trazar(q, op.forma, hueco);
        const [a, b] = tonos(op.color);
        const L = t.n + 2 * MARGEN;
        const centro = hueco ? `<path d="${corazon(t.n / 2, t.n / 2, hueco * 0.72)}"/>` : '';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-MARGEN} ${-MARGEN} ${L} ${L}" width="${L * 20}" height="${L * 20}"><defs><linearGradient id="t" gradientUnits="userSpaceOnUse" x2="${t.n}" y2="${t.n}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path fill="#fff" d="M${-MARGEN} ${-MARGEN}h${L}v${L}h${-L}z"/><g fill="url(#t)"><path d="${t.d}"/><path fill-rule="evenodd" d="${t.ojos}"/><path d="${t.pupilas}"/>${centro}</g></svg>`;
    }

    function descargar(blob, nombre) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = nombre;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    // ── EDITOR ───────────────────────────────────────────────
    window.crearEditorQR = function ({ panel, vista, leer, avisar }) {
        let op = null;
        let visible = false;
        let turno = 0;

        // Solo valores conocidos: lo guardado puede ser antiguo o venir vacío
        const limpiar = (v) => {
            const o = { texto: typeof (v && v.texto) === 'string' ? v.texto.slice(0, 60) : TEXTO };
            Object.keys(OPCIONES).forEach(k => {
                const claves = Object.keys(OPCIONES[k]);
                o[k] = v && claves.includes(v[k]) ? v[k] : claves[0];
            });
            return o;
        };

        const muestra = {
            redondo: `<path d="${rect(3, 3, 8, 18, 4)}${rect(3, 13, 18, 8, 4)}"/><path d="${circulo(17, 7, 4)}"/>`,
            puntos: [6, 12, 18].map(x => [6, 12, 18].map(y => `<path d="${circulo(x, y, 2.5)}"/>`).join('')).join(''),
            corazones: `<path d="${corazon(12, 12, 10)}"/>`,
            cuadrado: '<path d="M3 3h9v9H3zM12 12h9v9h-9z"/>'
        };
        panel.innerHTML = Object.entries(OPCIONES).map(([k, valores]) => `
            <div class="field" role="group" aria-label="${TITULOS[k]}">
                <label>${TITULOS[k]}</label>
                <div class="opciones" data-grupo="${k}">${Object.entries(valores).map(([v, n]) => `
                    <button type="button" class="opcion" data-valor="${v}">${k === 'forma' ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${muestra[v]}</svg>` : ''}${k === 'color' ? `<i class="punto-color punto-${v}"></i>` : ''}${n}</button>`).join('')}
                </div>
            </div>`).join('') + `
            <div class="field" data-solo-tarjeta><label for="qr-texto">Texto de la tarjeta</label><input id="qr-texto" maxlength="60" placeholder="${TEXTO}"></div>
            <div class="field"><label for="qr-enlace">Enlace del código</label><div class="links-box"><div class="link-row"><input id="qr-enlace" type="text" readonly><a class="btn btn-secondary btn-sm" target="_blank" rel="noopener">Abrir</a></div></div></div>
            <div class="qr-descargas">
                <button type="button" class="btn btn-primary" data-descarga="png">Descargar imagen</button>
                <button type="button" class="btn btn-secondary" data-descarga="svg">Código para imprenta (SVG)</button>
            </div>
            <p class="ayuda">Pruébalo con tu móvil antes de imprimir. El código sigue valiendo aunque después cambies los retos o el diseño.</p>`;
        vista.innerHTML = '<canvas role="img" aria-label="QR de la boda"></canvas>';
        const lienzo = vista.firstElementChild;
        const texto = panel.querySelector('#qr-texto');

        function marcar() {
            panel.querySelectorAll('.opcion').forEach(b => b.setAttribute('aria-pressed', String(op[b.parentElement.dataset.grupo] === b.dataset.valor)));
            panel.querySelector('[data-solo-tarjeta]').hidden = op.formato !== 'tarjeta';
        }

        // Se dibuja aparte y se enseña ya terminado: sin parpadeos, y si
        // llegan varios cambios seguidos solo cuenta el último
        async function pintar() {
            if (!visible) return;
            const mio = ++turno;
            const nuevo = document.createElement('canvas');
            await dibujar(nuevo, leer(), op);
            if (mio !== turno) return;
            lienzo.width = nuevo.width;
            lienzo.height = nuevo.height;
            lienzo.getContext('2d').drawImage(nuevo, 0, 0);
            vista.classList.add('lista');
        }

        panel.addEventListener('click', async (ev) => {
            const opcion = ev.target.closest('.opcion');
            if (opcion) {
                op[opcion.parentElement.dataset.grupo] = opcion.dataset.valor;
                marcar();
                pintar();
                return;
            }
            const boton = ev.target.closest('[data-descarga]');
            if (!boton) return;
            const boda = leer();
            const nombre = `qr-${boda.slug}`;
            if (boton.dataset.descarga === 'svg') {
                descargar(new Blob([comoSVG(boda, op)], { type: 'image/svg+xml' }), `${nombre}.svg`);
                return;
            }
            const soltar = window.ocupado(boton, 'Preparando…');
            try {
                const c = document.createElement('canvas');
                await dibujar(c, boda, op);
                const blob = await new Promise((ok, mal) => c.toBlob(b => (b ? ok(b) : mal(new Error('vacío'))), 'image/png'));
                descargar(blob, `${nombre}${op.formato === 'tarjeta' ? '-tarjeta' : ''}.png`);
            } catch (e) {
                avisar('No se pudo crear la imagen. Inténtalo de nuevo.');
            } finally {
                soltar();
            }
        });
        texto.addEventListener('input', () => { op.texto = texto.value.trim(); pintar(); });

        return {
            cargar(guardado) {
                op = limpiar(guardado);
                texto.value = op.texto;
                vista.classList.remove('lista');
                marcar();
            },
            valor: () => ({ ...op }),
            ver(si) {
                visible = si;
                vista.classList.toggle('visible', si);
                if (!si) return;
                const { enlace } = leer();
                panel.querySelector('#qr-enlace').value = enlace;
                panel.querySelector('.link-row a').href = enlace;
                pintar();
            }
        };
    };
})();
