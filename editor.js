// ============================================================
// EDITOR DE BODA — piezas comunes de /admin y /setup
//   crearPestanas(nav, alCambiar)            pestañas del panel
//   crearVistaPrevia(marco, opciones)        la app con los cambios sin guardar
//   crearEditorRetos(contenedor, opciones)   lista de retos
//   crearFondos(contenedor, alElegir)        galería de fondos
//   crearAJuego(casilla, opciones)           colores sacados del fondo
// ============================================================

// Cada botón lleva data-pestana="x" y muestra el bloque #tab-x
window.crearPestanas = function (nav, alCambiar) {
    const botones = [...nav.querySelectorAll('[data-pestana]')];
    let actual = 0;
    function abrir(nombre) {
        const nueva = botones.findIndex(b => b.dataset.pestana === nombre);
        document.getElementById(`tab-${nombre}`).style.setProperty('--desde', `${Math.sign(nueva - actual) * 28}px`);
        actual = nueva;
        botones.forEach(b => {
            const activa = b.dataset.pestana === nombre;
            b.classList.toggle('active', activa);
            b.setAttribute('aria-selected', String(activa));
            document.getElementById(`tab-${b.dataset.pestana}`).classList.toggle('active', activa);
        });
        alCambiar(nombre);
    }
    nav.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-pestana]');
        if (b) abrir(b.dataset.pestana);
    });
    return { abrir };
};

// leer() devuelve la configuración que hay en el formulario; alMover(id, dir)
// avisa cuando se cambia un reto de sitio desde su tarjeta.
window.crearVistaPrevia = function (marco, { leer, alMover }) {
    const caja = marco.parentElement;
    let lista = false;

    function enviar(focusId) {
        if (!lista) return;
        marco.contentWindow.postMessage({ type: 'PREVIEW_CONFIG', config: { ...leer(), focusId } }, location.origin);
    }

    window.addEventListener('message', (ev) => {
        if (ev.source !== marco.contentWindow || ev.origin !== location.origin || !ev.data) return;
        if (ev.data.type === 'PREVIEW_READY') { lista = true; marco.classList.add('lista'); enviar(); }
        if (ev.data.type === 'PREVIEW_MOVE') alMover(ev.data.id, ev.data.dir);
    });
    // También si la app no llegase a avisar: el marco no puede quedarse oculto
    marco.addEventListener('load', () => { if (marco.src !== 'about:blank') marco.classList.add('lista'); });
    caja.querySelector('.preview-device-toggle').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-vista]');
        if (!b) return;
        caja.querySelectorAll('[data-vista]').forEach(x => x.classList.toggle('active', x === b));
        caja.classList.toggle('en-movil', b.dataset.vista === 'movil');
    });

    return {
        enviar,
        abrir(slug) { lista = false; marco.classList.remove('lista'); marco.src = `/boda/${encodeURIComponent(slug)}?previa=1`; },
        cerrar() { lista = false; marco.classList.remove('lista'); marco.src = 'about:blank'; }
    };
};

// El orden de los retos se cambia escribiendo su posición, con las flechas,
// arrastrando el asa o desde las tarjetas de la vista previa. Cada reto conserva su
// id al moverse: las fotos ya subidas siguen en su reto.
window.crearEditorRetos = function (contenedor, { alCambiar, avisar }) {
    let retos = [];
    let arrastrado = null;

    const esc = (t) => String(t == null ? '' : t)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const icono = (puntos) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${puntos}</svg>`;
    const SUBIR = icono('<polyline points="6 15 12 9 18 15"/>');
    const BAJAR = icono('<polyline points="6 9 12 15 18 9"/>');
    const QUITAR = icono('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>');
    const ASA = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>';
    const ficha = (id) => contenedor.querySelector(`[data-reto="${id}"]`);

    const plantilla = (c) => `
        <div class="reto" data-reto="${c.id}">
            <div class="reto-orden">
                <span class="reto-asa" draggable="true" title="Arrastra para cambiar el orden">${ASA}</span>
                <label>Posición <input class="reto-posicion" type="text" inputmode="numeric" maxlength="3" autocomplete="off"> <span class="reto-total"></span></label>
                <button type="button" class="reto-boton" data-mover="-1" aria-label="Subir «${esc(c.title)}»" title="Subir">${SUBIR}</button>
                <button type="button" class="reto-boton" data-mover="1" aria-label="Bajar «${esc(c.title)}»" title="Bajar">${BAJAR}</button>
                <button type="button" class="reto-boton reto-quitar" data-quitar aria-label="Eliminar «${esc(c.title)}»" title="Eliminar">${QUITAR}</button>
            </div>
            <div class="reto-cabecera">
                <input class="reto-emoji" data-campo="emoji" value="${esc(c.emoji)}" maxlength="8" aria-label="Emoji">
                <input class="reto-titulo" data-campo="title" value="${esc(c.title)}" placeholder="Título del reto" aria-label="Título">
            </div>
            <textarea rows="2" data-campo="description" placeholder="Descripción" aria-label="Descripción">${esc(c.description)}</textarea>
            <label class="reto-consejos">Consejos (uno por línea)<textarea rows="2" data-campo="tips" placeholder="Añade un consejo">${esc((c.tips || []).join('\n'))}</textarea></label>
        </div>`;

    function numerar() {
        [...contenedor.children].forEach((el, i) => {
            el.querySelector('.reto-posicion').value = i + 1;
            el.querySelector('.reto-total').textContent = `de ${retos.length}`;
            el.querySelector('[data-mover="-1"]').disabled = i === 0;
            el.querySelector('[data-mover="1"]').disabled = i === retos.length - 1;
        });
    }

    // Aplica el cambio y desliza cada ficha desde donde estaba. Solo se toca la
    // ficha que cambia: en las demás se puede seguir escribiendo.
    function recolocar(cambio) {
        const antes = new Map([...contenedor.children].map(el => [el, el.getBoundingClientRect().top]));
        cambio();
        numerar();
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        [...contenedor.children].forEach(el => {
            const dy = antes.get(el) - el.getBoundingClientRect().top;
            if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
        });
    }

    // Con seguir, la lista se desplaza hasta la ficha en su nuevo sitio
    function llevar(id, destino, seguir = true) {
        const desde = retos.findIndex(c => String(c.id) === String(id));
        if (desde < 0 || destino < 0 || destino >= retos.length || destino === desde) return false;
        retos.splice(destino, 0, retos.splice(desde, 1)[0]);
        recolocar(() => {
            const el = ficha(id);
            contenedor.children[destino][destino > desde ? 'after' : 'before'](el);
            if (seguir) el.scrollIntoView({ block: 'nearest' });
        });
        alCambiar(id);
        return true;
    }

    function mover(id, dir) {
        return llevar(id, retos.findIndex(c => String(c.id) === String(id)) + dir);
    }

    // Lleva el reto a la posición escrita; fuera de rango, a la más cercana
    function colocar(campo, seguir) {
        const numero = parseInt(campo.value, 10);
        const destino = Math.max(1, Math.min(retos.length, numero)) - 1;
        const el = campo.closest('.reto');
        // Si no se mueve se corrige solo este campo: puede que ya se esté
        // escribiendo en el de otro reto
        if (Number.isNaN(numero) || !llevar(el.dataset.reto, destino, seguir)) campo.value = [...contenedor.children].indexOf(el) + 1;
    }

    contenedor.addEventListener('focusin', (ev) => { if (ev.target.matches('.reto-posicion')) ev.target.select(); });
    contenedor.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter' || !ev.target.matches('.reto-posicion')) return;
        ev.preventDefault();
        colocar(ev.target, true);
        ev.target.focus({ preventScroll: true });
        ev.target.select();
    });
    // Al salir del campo se espera a saber dónde ha ido el foco: si está en
    // otro sitio, la lista no se desplaza
    contenedor.addEventListener('focusout', (ev) => {
        const campo = ev.target;
        if (!campo.matches('.reto-posicion')) return;
        setTimeout(() => {
            if (campo.isConnected && document.activeElement !== campo) colocar(campo, document.activeElement === document.body);
        });
    });

    contenedor.addEventListener('click', (ev) => {
        const boton = ev.target.closest('.reto-boton');
        if (!boton) return;
        const el = boton.closest('.reto');
        const { reto: id } = el.dataset;
        if ('quitar' in boton.dataset) {
            if (retos.length <= 1) { avisar('Debe haber al menos un reto'); return; }
            retos.splice(retos.findIndex(c => String(c.id) === id), 1);
            recolocar(() => el.remove());
            alCambiar();
            return;
        }
        const dir = +boton.dataset.mover;
        if (!mover(id, dir)) return;
        // El foco sigue en el reto movido para poder pulsar varias veces
        (boton.disabled ? el.querySelector(`[data-mover="${-dir}"]`) : boton).focus({ preventScroll: true });
    });

    contenedor.addEventListener('input', (ev) => {
        const { campo } = ev.target.dataset;
        if (!campo) return;
        const reto = retos.find(c => String(c.id) === ev.target.closest('.reto').dataset.reto);
        reto[campo] = campo === 'tips' ? ev.target.value.split('\n').map(l => l.trim()).filter(Boolean) : ev.target.value;
        alCambiar(reto.id);
    });

    contenedor.addEventListener('dragstart', (ev) => {
        if (!ev.target.matches || !ev.target.matches('.reto-asa')) return;
        const el = ev.target.closest('.reto');
        arrastrado = el.dataset.reto;
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setDragImage(el, 24, 24);
        el.classList.add('arrastrando');
    });
    const marcar = (destino) => contenedor.querySelectorAll('.reto').forEach(el => el.classList.toggle('destino', el === destino));
    contenedor.addEventListener('dragover', (ev) => {
        if (arrastrado === null) return;
        ev.preventDefault();
        const el = ev.target.closest('.reto');
        marcar(el && el.dataset.reto !== arrastrado ? el : null);
    });
    contenedor.addEventListener('drop', (ev) => {
        const el = ev.target.closest('.reto');
        if (arrastrado === null || !el) return;
        ev.preventDefault();
        llevar(arrastrado, [...contenedor.children].indexOf(el));
    });
    contenedor.addEventListener('dragend', () => {
        arrastrado = null;
        marcar(null);
        contenedor.querySelectorAll('.arrastrando').forEach(el => el.classList.remove('arrastrando'));
    });

    return {
        // Sin id, la app numera por posición: se fija antes de poder moverlos
        cargar(lista) {
            retos = lista;
            retos.forEach((c, i) => { c.id = c.id || i + 1; });
            contenedor.innerHTML = retos.map(plantilla).join('');
            numerar();
        },
        mover,
        anadir() {
            const id = retos.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1;
            retos.push({ id, emoji: '📸', title: 'Nuevo reto', description: 'Descripción del reto.', tips: [] });
            recolocar(() => contenedor.insertAdjacentHTML('beforeend', plantilla(retos[retos.length - 1])));
            alCambiar(id);
            const nueva = ficha(id);
            nueva.scrollIntoView({ behavior: 'smooth', block: 'center' });
            nueva.querySelector('[data-campo="title"]').select();
        }
    };
};

// Cada fondo es /<id>.jpg. mostrar() recibe lo guardado en la boda; las
// miniaturas se tiñen igual que se verá en la app (clase .tenido).
// Viste el editor con los colores de la boda; sin color, los de siempre
window.vestirEditor = function (color) {
    const raiz = document.documentElement.style;
    if (color) { raiz.setProperty('--accent', color); return; }
    ['--accent', '--tinte', '--fondo'].forEach(p => raiz.removeProperty(p));
};

// Solo un color concreto tiñe el fondo; 'original' o vacío, sin teñir. Las
// bodas guardadas con el antiguo 'principal' también quedan sin teñir.
window.colorDeFondo = (valor) => /^#/.test(valor) ? valor : '';

window.crearFondos = function (contenedor, alElegir) {
    const FONDOS = [
        ['fondo2', 'Acuarela floral'], ['fondo12', 'Pétalos'], ['fondo5', 'Seda'], ['fondo11', 'Eucalipto'],
        ['fondo6', 'Acuarela'], ['fondo7', 'Mármol'], ['fondo9', 'Atardecer'], ['fondo8', 'Luces'],
        ['fondo10', 'Mar'], ['fondo1', 'Lirio'], ['fondo3', 'Amapola'], ['fondo4', 'Bosque']
    ];
    const ficha = (id, nombre) => `<button type="button" class="bg-preset" data-fondo="${id}"><i class="fondo-muestra"></i><span class="preset-label">${nombre}</span></button>`;
    contenedor.innerHTML = ficha('foto', 'Vuestra foto') + FONDOS.map(([id, nombre]) => ficha(id, nombre)).join('');
    const fichas = [...contenedor.children];
    const imagenDe = (el, url) => el.firstElementChild.style.setProperty('--fondo', `url("${new URL(url, location.origin).href}")`);
    fichas.slice(1).forEach(el => imagenDe(el, `/${el.dataset.fondo}.jpg`));

    let foto = null; // última foto propia: se puede volver a ella
    contenedor.addEventListener('click', (ev) => {
        const el = ev.target.closest('[data-fondo]');
        if (!el) return;
        alElegir(el.dataset.fondo === 'foto' ? { preset: null, imagen: foto } : { preset: el.dataset.fondo, imagen: null });
    });

    return {
        mostrar({ preset, imagen, color }) {
            if (imagen) { foto = imagen; imagenDe(fichas[0], imagen); }
            fichas[0].hidden = !foto;
            const elegido = imagen ? 'foto' : preset || 'fondo2';
            fichas.forEach(el => el.setAttribute('aria-pressed', String(el.dataset.fondo === elegido)));
            contenedor.classList.toggle('tenido', !!color);
            // En la raíz: también se tiñe el fondo del propio editor
            const raiz = document.documentElement.style;
            raiz.setProperty('--tinte', color || 'transparent');
            raiz.setProperty('--fondo', `url("${new URL(imagen || `/${elegido}.jpg`, location.origin).href}")`);
        },
        olvidarFoto() { foto = null; }
    };
};

// Colores a juego con un fondo: { principal, bloques: [claro, claro] }. Se
// reparten los píxeles por tono y mandan los dos más presentes; con un fondo
// teñido basta el tinte.
async function coloresDelFondo(url, tinte) {
    const TRAMOS = 24;
    const tramos = Array.from({ length: TRAMOS }, () => ({ peso: 0, x: 0, y: 0, s: 0 }));
    const sumar = ({ h, s, v }) => {
        const t = tramos[Math.floor(h / 360 * TRAMOS) % TRAMOS];
        const peso = s * v;
        const rad = h * Math.PI / 180;
        t.peso += peso;
        t.x += Math.cos(rad) * peso;
        t.y += Math.sin(rad) * peso;
        t.s += s * peso;
    };
    if (tinte) sumar(colorHsv.leer(tinte));
    else {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = url;
        await img.decode();
        const lienzo = document.createElement('canvas');
        lienzo.width = lienzo.height = 64;
        const ctx = lienzo.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 64, 64);
        const { data } = ctx.getImageData(0, 0, 64, 64);
        const par = (n) => n.toString(16).padStart(2, '0');
        for (let i = 0; i < data.length; i += 4) sumar(colorHsv.leer(`#${par(data[i])}${par(data[i + 1])}${par(data[i + 2])}`));
    }
    // Cada tramo cuenta con sus vecinos: un tono no se parte en dos
    const tonos = tramos.map((_, i) => [-1, 0, 1].reduce((a, d) => {
        const t = tramos[(i + d + TRAMOS) % TRAMOS];
        return { peso: a.peso + t.peso, x: a.x + t.x, y: a.y + t.y, s: a.s + t.s };
    }, { peso: 0, x: 0, y: 0, s: 0 }))
        .map(t => ({ peso: t.peso, h: (Math.atan2(t.y, t.x) * 180 / Math.PI + 360) % 360, s: t.peso ? t.s / t.peso : 0 }))
        .sort((a, b) => b.peso - a.peso);
    const uno = tonos[0];
    const lejos = (t) => Math.abs((t.h - uno.h + 540) % 360 - 180) > 40;
    const dos = tonos.find(t => lejos(t) && t.peso > uno.peso * 0.2) || uno;
    // Un fondo casi gris da colores casi grises
    const fuerza = (t) => Math.min(1, t.s / 0.2);
    return {
        principal: colorHsv.escribir({ h: uno.h, s: Math.min(0.55, Math.max(0.3, uno.s)) * fuerza(uno), v: 0.78 }),
        bloques: [
            colorHsv.escribir({ h: uno.h, s: 0.08 * fuerza(uno), v: 0.97 }),
            colorHsv.escribir({ h: dos.h, s: 0.17 * fuerza(dos), v: 0.92 })
        ]
    };
}

// Interruptor «a juego con el fondo». leer() da { url, tinte }; campo es el
// del color principal. Al cambiar de fondo se vuelven a sacar los colores;
// entre medias el color principal se puede retocar a mano.
window.crearAJuego = function (casilla, { leer, campo, alCambiar, avisar }) {
    let bloques = null;
    let visto = '';     // fondo del que salen los colores actuales
    let propio = null;  // color de antes de activarlo, y el que se puso
    let puesto = null;
    const clave = () => { const { url, tinte } = leer(); return `${url} ${tinte}`; };

    async function calcular() {
        const { url, tinte } = leer();
        const pedido = visto = clave();
        try {
            const colores = await coloresDelFondo(url, tinte);
            if (pedido !== visto || !casilla.checked) return;
            bloques = colores.bloques;
            puesto = colores.principal;
            ponerColor(campo, puesto);
            alCambiar();
        } catch (e) {
            if (pedido !== visto) return;
            casilla.checked = !!bloques;
            avisar('No se pudieron leer los colores de este fondo');
        }
    }

    casilla.addEventListener('change', () => {
        if (casilla.checked) { propio = campo.value; calcular(); return; }
        bloques = null;
        if (propio && campo.value === puesto) ponerColor(campo, propio);
        alCambiar();
    });

    return {
        valor: () => bloques,
        cargar(guardados) {
            bloques = Array.isArray(guardados) ? guardados : null;
            casilla.checked = !!bloques;
            propio = puesto = null;
            visto = clave();
        },
        alCambiarFondo() { if (casilla.checked && clave() !== visto) calcular(); }
    };
};
