// ============================================================
// MOVIMIENTO — lo que las animaciones de movimiento.css necesitan
//   siluetas(n, clase)       huecos que se ven mientras llegan los datos
//   cambiarVista(cambio)     aplica un cambio de pantalla con transición
//   ocupado(boton, texto)    botón en espera; devuelve cómo soltarlo
//   negar(elemento)          sacudida breve: la acción no ha valido
// ============================================================
(function () {
    'use strict';
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hayVistas = 'startViewTransition' in document;
    document.documentElement.classList.toggle('con-vistas', hayVistas && !quieto.matches);

    window.sinMovimiento = () => quieto.matches;

    window.siluetas = (n, clase) => `<div class="silueta ${clase}" aria-hidden="true"></div>`.repeat(n);

    window.cambiarVista = function (cambio) {
        if (!hayVistas || quieto.matches || document.hidden) { cambio(); return Promise.resolve(); }
        const vista = document.startViewTransition(cambio);
        vista.ready.catch(() => {}); // si otra la interrumpe, el cambio se aplica igual
        return vista.finished;
    };

    window.ocupado = function (boton, texto) {
        const antes = boton.textContent;
        boton.setAttribute('aria-busy', 'true');
        boton.disabled = true;
        boton.textContent = texto;
        return () => {
            boton.removeAttribute('aria-busy');
            boton.disabled = false;
            boton.textContent = antes;
        };
    };

    window.negar = function (elemento) {
        elemento.classList.remove('negar');
        void elemento.offsetWidth;
        elemento.classList.add('negar');
    };
})();
