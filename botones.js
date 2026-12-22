// La luz de los botones sigue al puntero (el estilo está en botones.css)
document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const boton = e.target.closest && e.target.closest('button, .btn, .carousel-user');
    if (!boton) return;
    const r = boton.getBoundingClientRect();
    boton.style.setProperty('--x', `${e.clientX - r.left}px`);
    boton.style.setProperty('--y', `${e.clientY - r.top}px`);
}, { passive: true });
