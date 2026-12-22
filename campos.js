// ============================================================
// CAMPOS DEL EDITOR — fecha, lista desplegable y color
// Los usan /admin y /setup, con el mismo aspecto en todos los
// navegadores. Cada campo conserva su <input> o <select> original,
// que guarda el valor y avisa con los eventos de siempre:
//   crearCampoFecha(input)   ponerFecha(input, 'AAAA-MM-DD')
//   crearLista(select)       ponerLista(select, valor)
//   crearCampoColor(input)   ponerColor(input, '#rrggbb')
//     con data-fondo admite además 'original', 'principal' (sigue al
//     color de la boda) y '' (aún sin elegir, se ve el original)
// ============================================================

// ── PANEL FLOTANTE ───────────────────────────────────────────
// Solo hay uno abierto. Se cierra al pulsar fuera, con Escape o
// al desplazar la página.
const flotante = (function () {
    'use strict';
    let actual = null; // { boton, panel }

    function cerrar(devolverFoco) {
        if (!actual) return;
        const { boton, panel } = actual;
        actual = null;
        panel.inert = true;
        const salida = sinMovimiento() ? null : panel.animate({ opacity: 0, transform: 'scale(0.97)' }, { duration: 140, easing: 'ease-in', fill: 'forwards' });
        if (salida) salida.onfinish = () => panel.remove();
        else panel.remove();
        boton.setAttribute('aria-expanded', 'false');
        if (devolverFoco) boton.focus();
    }

    // Debajo del campo; encima si no cabe
    function colocar() {
        const { boton, panel } = actual;
        const r = boton.getBoundingClientRect();
        const margen = 8;
        const cabeDebajo = r.bottom + margen + panel.offsetHeight <= innerHeight - margen;
        const arriba = cabeDebajo ? r.bottom + margen : Math.max(margen, r.top - margen - panel.offsetHeight);
        panel.style.top = `${Math.min(arriba, Math.max(margen, innerHeight - panel.offsetHeight - margen))}px`;
        panel.style.left = `${Math.max(margen, Math.min(r.left, innerWidth - panel.offsetWidth - margen))}px`;
        panel.style.transformOrigin = cabeDebajo ? '20% 0' : '20% 100%';
    }

    // Prepara el botón: alterna el panel, que rellena llenar(panel)
    function conectar(boton, { clase, etiqueta, rol = 'dialog', llenar }) {
        boton.type = 'button';
        boton.setAttribute('aria-haspopup', rol);
        boton.setAttribute('aria-expanded', 'false');
        boton.addEventListener('click', () => {
            const eraEste = actual && actual.boton === boton;
            cerrar();
            if (eraEste) return;
            const panel = document.createElement('div');
            panel.className = `flotante ${clase}`;
            panel.setAttribute('role', rol);
            panel.setAttribute('aria-label', etiqueta);
            document.body.appendChild(panel);
            actual = { boton, panel };
            boton.setAttribute('aria-expanded', 'true');
            llenar(panel);
            colocar();
        });
    }

    document.addEventListener('pointerdown', (ev) => {
        if (actual && !actual.panel.contains(ev.target) && !actual.boton.contains(ev.target)) cerrar();
    });
    document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Escape' || !actual) return;
        ev.stopPropagation();
        cerrar(true);
    }, true);
    window.addEventListener('resize', () => cerrar());
    document.addEventListener('scroll', (ev) => {
        if (actual && !actual.panel.contains(ev.target)) cerrar();
    }, true);

    return { conectar, cerrar };
})();

// ── FECHA ────────────────────────────────────────────────────
(function () {
    'use strict';

    const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
    const ANIOS_POR_PAGINA = 12;
    const FLECHAS = { '-1': '15 18 9 12 15 6', 1: '9 18 15 12 9 6' };
    const COLUMNAS = { dias: 7, meses: 3, anios: 4 };

    const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
    const primerAnio = (a) => a - (((a - 2020) % ANIOS_POR_PAGINA) + ANIOS_POR_PAGINA) % ANIOS_POR_PAGINA;

    function leer(valor) {
        const p = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor || '');
        return p ? { a: +p[1], m: +p[2] - 1, d: +p[3] } : null;
    }

    function hoy() {
        const h = new Date();
        return { a: h.getFullYear(), m: h.getMonth(), d: h.getDate() };
    }

    let abierto = null; // { input, panel, a, m, vista }

    function pintarBoton(input) {
        const f = leer(input.value);
        const texto = input.botonFecha.querySelector('span');
        texto.textContent = f ? `${f.d} de ${MESES[f.m]} de ${f.a}` : (input.value || 'Elige una fecha');
        input.botonFecha.classList.toggle('vacio', !input.value);
    }

    window.ponerFecha = function (input, valor) {
        input.value = valor || '';
        pintarBoton(input);
    };

    window.crearCampoFecha = function (input) {
        input.type = 'hidden';
        const boton = document.createElement('button');
        boton.className = 'campo-boton';
        boton.innerHTML = '<span></span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
        flotante.conectar(boton, {
            clase: 'fecha-panel',
            etiqueta: 'Elegir fecha',
            llenar(panel) {
                const f = leer(input.value) || hoy();
                abierto = { input, panel, a: f.a, m: f.m, vista: 'dias' };
                panel.addEventListener('click', alPulsar);
                panel.addEventListener('keydown', alTeclear);
                pintar();
                enfocar();
            }
        });
        input.after(boton);
        input.botonFecha = boton;
        pintarBoton(input);
    };

    function casilla(texto, datos, { elegido, actual, fuera, etiqueta } = {}) {
        const clases = [elegido && 'elegido', actual && 'actual', fuera && 'fuera'].filter(Boolean).join(' ');
        const attrs = Object.entries(datos).map(([k, v]) => `data-${k}="${v}"`).join(' ');
        return `<button type="button" class="${clases}" ${attrs}${etiqueta ? ` aria-label="${etiqueta}"` : ''}${elegido ? ' aria-current="date"' : ''}>${texto}</button>`;
    }

    function casillas() {
        const { input, a, m, vista } = abierto;
        const f = leer(input.value) || {};
        const h = hoy();
        if (vista === 'meses') {
            return MESES.map((n, i) => casilla(mayuscula(n), { mes: i }, { elegido: f.a === a && f.m === i, actual: h.a === a && h.m === i })).join('');
        }
        if (vista === 'anios') {
            return Array.from({ length: ANIOS_POR_PAGINA }, (_, i) => primerAnio(a) + i)
                .map(n => casilla(n, { anio: n }, { elegido: f.a === n, actual: h.a === n })).join('');
        }
        const hueco = (new Date(a, m, 1).getDay() + 6) % 7; // la semana empieza en lunes
        return Array.from({ length: 42 }, (_, i) => {
            const x = new Date(a, m, 1 - hueco + i);
            const valor = iso(x.getFullYear(), x.getMonth(), x.getDate());
            return casilla(x.getDate(), { dia: valor }, {
                elegido: input.value.slice(0, 10) === valor,
                actual: valor === iso(h.a, h.m, h.d),
                fuera: x.getMonth() !== m,
                etiqueta: `${DIAS[i % 7]} ${x.getDate()} de ${MESES[x.getMonth()]} de ${x.getFullYear()}`
            });
        }).join('');
    }

    function pintar() {
        const { panel, input, a, m, vista } = abierto;
        const flecha = (d, t) => `<button type="button" class="fecha-flecha" data-mover="${d}" aria-label="${t}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="${FLECHAS[d]}"/></svg></button>`;
        const inicio = primerAnio(a);
        const titulo = vista === 'anios'
            ? `<span class="fecha-rango">${inicio} – ${inicio + ANIOS_POR_PAGINA - 1}</span>`
            : `<button type="button" data-vista="meses" aria-expanded="${vista === 'meses'}">${mayuscula(MESES[m])}</button><button type="button" data-vista="anios" aria-expanded="false">${a}</button>`;
        const que = { dias: 'Mes', meses: 'Año', anios: 'Años' }[vista];
        panel.innerHTML = `
            <div class="fecha-cabecera">${flecha(-1, `${que} anterior`)}<div class="fecha-titulo">${titulo}</div>${flecha(1, `${que} siguiente`)}</div>
            ${vista === 'dias' ? `<div class="fecha-semana" aria-hidden="true">${DIAS.map(d => `<span>${d === 'miércoles' ? 'X' : d[0].toUpperCase()}</span>`).join('')}</div>` : ''}
            <div class="fecha-rejilla ${vista}">${casillas()}</div>
            <div class="fecha-pie">${input.value ? '<button type="button" data-borrar="1">Borrar</button>' : '<span></span>'}<button type="button" data-hoy="1">Ir a hoy</button></div>`;
    }

    function enfocar() {
        const r = abierto.panel.querySelector('.fecha-rejilla');
        (r.querySelector('.elegido') || r.querySelector('.actual:not(.fuera)') || r.querySelector('button:not(.fuera)')).focus({ preventScroll: true });
    }

    function elegir(valor) {
        const { input } = abierto;
        window.ponerFecha(input, valor);
        input.dispatchEvent(new Event('change', { bubbles: true }));
        flotante.cerrar(true);
    }

    function mover(dir) {
        const e = abierto;
        if (e.vista === 'dias') {
            const x = new Date(e.a, e.m + dir, 1);
            e.a = x.getFullYear();
            e.m = x.getMonth();
        } else {
            e.a += dir * (e.vista === 'anios' ? ANIOS_POR_PAGINA : 1);
        }
    }

    function alPulsar(ev) {
        const b = ev.target.closest('button');
        if (!b) return;
        const e = abierto;
        const d = b.dataset;
        if (d.dia) { elegir(d.dia); return; }
        if (d.borrar) { elegir(''); return; }
        if (d.mover) {
            mover(+d.mover);
            pintar();
            e.panel.querySelector(`[data-mover="${d.mover}"]`).focus();
            return;
        }
        if (d.vista) e.vista = e.vista === d.vista ? 'dias' : d.vista;
        else if (d.mes) { e.m = +d.mes; e.vista = 'dias'; }
        else if (d.anio) { e.a = +d.anio; e.vista = 'meses'; }
        else if (d.hoy) { const h = hoy(); e.a = h.a; e.m = h.m; e.vista = 'dias'; }
        pintar();
        enfocar();
    }

    // Flechas del teclado dentro de la rejilla
    function alTeclear(ev) {
        const lista = [...abierto.panel.querySelectorAll('.fecha-rejilla button')];
        const i = lista.indexOf(document.activeElement);
        const paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNAS[abierto.vista], ArrowDown: COLUMNAS[abierto.vista] }[ev.key];
        if (i < 0 || !paso) return;
        ev.preventDefault();
        if (lista[i + paso]) { lista[i + paso].focus(); return; }
        mover(Math.sign(paso));
        pintar();
        const nuevas = abierto.panel.querySelectorAll('.fecha-rejilla button:not(.fuera)');
        nuevas[paso > 0 ? 0 : nuevas.length - 1].focus();
    }
})();

// ── LISTA DESPLEGABLE ────────────────────────────────────────
(function () {
    'use strict';
    const FLECHA = '<svg class="campo-flecha" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
    const VISTO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5 12.5 10 17.5 19 7"/></svg>';

    // Con data-letras cada opción se escribe con su propia tipografía
    function rotular(el, select, opcion) {
        el.textContent = opcion ? opcion.textContent : '';
        el.style.fontFamily = 'letras' in select.dataset && opcion ? `'${opcion.value}', serif` : '';
    }

    window.ponerLista = function (select, valor) {
        select.value = valor;
        rotular(select.botonLista.querySelector('span'), select, select.selectedOptions[0]);
    };

    window.crearLista = function (select) {
        select.hidden = true;
        const boton = document.createElement('button');
        boton.className = 'campo-boton';
        boton.innerHTML = `<span></span>${FLECHA}`;
        flotante.conectar(boton, {
            clase: 'lista-panel',
            etiqueta: 'Opciones',
            rol: 'listbox',
            llenar(panel) {
                panel.style.width = `${boton.offsetWidth}px`;
                [...select.options].forEach((opcion) => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'lista-opcion';
                    b.setAttribute('role', 'option');
                    b.setAttribute('aria-selected', String(opcion.selected));
                    b.innerHTML = `<span></span>${VISTO}`;
                    rotular(b.querySelector('span'), select, opcion);
                    b.addEventListener('click', () => {
                        window.ponerLista(select, opcion.value);
                        select.dispatchEvent(new Event('change', { bubbles: true }));
                        flotante.cerrar(true);
                    });
                    panel.appendChild(b);
                });
                panel.addEventListener('keydown', (ev) => {
                    const paso = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
                    if (!paso) return;
                    ev.preventDefault();
                    const lista = [...panel.children];
                    lista[(lista.indexOf(document.activeElement) + paso + lista.length) % lista.length].focus();
                });
                panel.querySelector('[aria-selected=true]').focus({ preventScroll: true });
            }
        });
        select.after(boton);
        select.botonLista = boton;
        window.ponerLista(select, select.value);
    };
})();

// ── COLOR ────────────────────────────────────────────────────
(function () {
    'use strict';
    const COLORES = [
        ['#f2a4ba', 'Rosa'], ['#e07d7d', 'Coral'], ['#e8c07d', 'Dorado'], ['#b8956a', 'Arena'],
        ['#a8d8b9', 'Menta'], ['#8fa98a', 'Oliva'], ['#7dbde8', 'Cielo'], ['#9bb5d9', 'Azul lavanda'],
        ['#c9a7e8', 'Lila'], ['#b5475f', 'Burdeos'], ['#7d5a86', 'Ciruela'], ['#b9b4bd', 'Gris perla']
    ];
    const ARCOIRIS = 'conic-gradient(#f2a4ba, #e8c07d, #a8d8b9, #7dbde8, #c9a7e8, #f2a4ba)';
    const ESPECIALES = { original: ['Colores originales', ARCOIRIS], principal: ['Color principal', 'var(--accent)'] };
    const VALIDO = /^#[0-9a-f]{6}$/i;
    const limitar = (n, max) => Math.max(0, Math.min(max, n));

    // Tono (0-360), saturación y brillo (0-1)
    function aHsv(hex) {
        const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
        const max = Math.max(r, g, b);
        const d = max - Math.min(r, g, b);
        let h = 0;
        if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return { h: h * 60, s: max ? d / max : 0, v: max };
    }

    function aHex({ h, s, v }) {
        const canal = (n) => {
            const k = (n + h / 60) % 6;
            return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0');
        };
        return `#${canal(5)}${canal(3)}${canal(1)}`;
    }

    window.ponerColor = function (input, valor) {
        const hex = VALIDO.test(valor || '') ? valor.toLowerCase() : !('fondo' in input.dataset) ? '#f2a4ba' : ESPECIALES[valor] ? valor : '';
        const especial = 'fondo' in input.dataset && !VALIDO.test(hex) ? ESPECIALES[hex || 'original'] : null;
        input.value = hex;
        const conocido = COLORES.find(([c]) => c === hex);
        const boton = input.botonColor;
        boton.querySelector('i').style.background = especial ? especial[1] : hex;
        boton.querySelector('span').textContent = especial ? especial[0] : conocido ? conocido[1] : 'Color a medida';
        boton.querySelector('small').textContent = especial ? '' : hex;
        input.muestras.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.color === (hex || 'original'))));
    };

    window.crearCampoColor = function (input) {
        input.type = 'hidden';
        const boton = document.createElement('button');
        boton.className = 'campo-boton campo-color';
        boton.innerHTML = '<i></i><span></span><small></small>';

        const muestras = document.createElement('div');
        muestras.className = 'muestras';
        const especiales = 'fondo' in input.dataset
            ? '<button type="button" class="muestra-original" data-color="original">Original</button><button type="button" class="muestra-principal" data-color="principal">Color principal</button>' : '';
        muestras.innerHTML = especiales + COLORES.map(([c, n]) => `<button type="button" data-color="${c}" style="--c:${c}" title="${n}" aria-label="${n}"></button>`).join('');

        const elegir = (hex) => {
            window.ponerColor(input, hex);
            input.dispatchEvent(new Event('input', { bubbles: true }));
        };
        muestras.addEventListener('click', (ev) => {
            const b = ev.target.closest('button');
            if (b) elegir(b.dataset.color);
        });
        flotante.conectar(boton, { clase: 'color-panel', etiqueta: 'Elegir color', llenar: (panel) => mezclador(panel, input.value, elegir) });

        input.after(muestras, boton);
        input.botonColor = boton;
        input.muestras = muestras;
        window.ponerColor(input, input.value);
    };

    function mezclador(panel, inicial, elegir) {
        const deLaBoda = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
        const c = aHsv([inicial, deLaBoda, '#f2a4ba'].find(v => VALIDO.test(v)));
        panel.innerHTML = `
            <div class="color-area" tabindex="0" role="application" aria-label="Intensidad y brillo; usa las flechas"><i></i></div>
            <input class="color-tono" type="range" min="0" max="359" aria-label="Tono">
            <div class="color-fila">
                <input class="color-hex" type="text" maxlength="7" spellcheck="false" aria-label="Código del color">
                ${'EyeDropper' in window ? '<button type="button" class="btn btn-secondary btn-sm" data-gotero>Copiar de la pantalla</button>' : ''}
            </div>
            <div class="color-ejemplo"><span>Así se verá</span><b>Botón</b><em>Etiqueta</em></div>`;
        const area = panel.querySelector('.color-area');
        const tono = panel.querySelector('.color-tono');
        const hexInput = panel.querySelector('.color-hex');
        let pendiente = 0;

        function pintar(escribiendo) {
            const hex = aHex(c);
            area.style.setProperty('--tono', `hsl(${c.h} 100% 50%)`);
            area.firstElementChild.style.cssText = `left:${c.s * 100}%;top:${(1 - c.v) * 100}%;background:${hex}`;
            tono.value = Math.round(c.h);
            if (!escribiendo) hexInput.value = hex;
            panel.querySelector('.color-ejemplo').style.setProperty('--c', hex);
        }
        // La vista previa se actualiza como mucho una vez por fotograma
        function cambiar(escribiendo) {
            pintar(escribiendo);
            cancelAnimationFrame(pendiente);
            pendiente = requestAnimationFrame(() => elegir(aHex(c)));
        }

        const seguir = (ev) => {
            const r = area.getBoundingClientRect();
            c.s = limitar((ev.clientX - r.left) / r.width, 1);
            c.v = 1 - limitar((ev.clientY - r.top) / r.height, 1);
            cambiar();
        };
        area.addEventListener('pointerdown', (ev) => { area.setPointerCapture(ev.pointerId); seguir(ev); });
        area.addEventListener('pointermove', (ev) => { if (area.hasPointerCapture(ev.pointerId)) seguir(ev); });
        area.addEventListener('keydown', (ev) => {
            const [ds, dv] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key] || [];
            if (ds === undefined) return;
            ev.preventDefault();
            c.s = limitar(c.s + ds * 0.03, 1);
            c.v = limitar(c.v + dv * 0.03, 1);
            cambiar();
        });
        tono.addEventListener('input', () => { c.h = +tono.value; cambiar(); });
        hexInput.addEventListener('input', () => {
            const v = `#${hexInput.value.trim().replace(/^#/, '')}`;
            if (VALIDO.test(v)) { Object.assign(c, aHsv(v)); cambiar(true); }
        });
        const gotero = panel.querySelector('[data-gotero]');
        if (gotero) gotero.addEventListener('click', async () => {
            try {
                const { sRGBHex } = await new window.EyeDropper().open();
                Object.assign(c, aHsv(sRGBHex));
                cambiar();
            } catch (e) { /* cancelado */ }
        });
        pintar();
    }
})();
