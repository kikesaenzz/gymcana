// ============================================================
// BODA DE EJEMPLO  (/boda/demo)
// Sustituye a la API por datos ficticios guardados en el propio
// navegador: la demo no lee ni escribe en Redis ni en Cloudinary.
// Imágenes: demo-fotos/reto-NN-(a|b).jpg
// ============================================================
window.GincanaDemo = (function () {
    'use strict';

    const VERSION = '2'; // súbela al cambiar los retos o sus fotos
    const VISITOR_NAME = 'Invitado de prueba';
    const VISITOR_START = 3; // retos ya hechos al entrar, para ver ambos estados

    // Invitados ficticios y cuántos retos lleva cada uno
    const GUESTS = [
        ['Paula (ejemplo)', 12], ['Andrés (ejemplo)', 11], ['Marta (ejemplo)', 9],
        ['Tío Julián (ejemplo)', 7], ['Carmen (ejemplo)', 6], ['Hugo (ejemplo)', 4],
        ['Abuela Pilar (ejemplo)', 2]
    ];

    // Retos propios de la demo: cada uno es un momento de la boda que se
    // reconoce en su foto (los de las bodas reales están en app.js y /admin)
    const CHALLENGES = [
        ['💐', 'El ramo', 'Una foto del ramo de la novia.', ['Acércate para que se vean las flores', 'Mejor con luz natural']],
        ['⛪', 'La ceremonia', 'Una foto del lugar de la ceremonia.', ['Llega un poco antes', 'Busca el pasillo de frente']],
        ['💍', 'Los anillos', 'Una foto de los anillos.', ['Pide a los novios que junten las manos', 'Enfoca de cerca']],
        ['🎉', '¡Vivan los novios!', 'Una foto de los invitados celebrando.', ['Ten la cámara lista a la salida', 'El confeti dura un segundo']],
        ['💑', 'Los novios', 'Una foto de la pareja.', ['Pilla un momento natural', 'Busca un buen fondo']],
        ['🕯️', 'La mesa', 'Una foto de la decoración de las mesas.', ['Antes de que se siente la gente', 'Flores, velas y copas']],
        ['🥂', 'Un brindis', 'Una foto de un brindis.', ['Espera al brindis oficial', 'Brinda con las copas llenas']],
        ['🍽️', 'La comida', 'Una foto de la comida.', ['Saca la foto antes de probar', 'El bufé siempre queda bien']],
        ['🎂', 'La tarta', 'Una foto de la tarta.', ['Ve antes de que la corten', 'Que se vea entera']],
        ['💃', 'Bailando', 'Una foto en la pista de baile.', ['Saca la foto en plena canción', 'Que se vea el movimiento']],
        ['🎧', 'El DJ', 'Una foto del momento del DJ.', ['Acércate a la mesa de mezclas', 'Espera entre canciones']],
        ['✨', 'Luces de la noche', 'Una foto de la fiesta iluminada.', ['Usa el modo nocturno del móvil', 'Busca las guirnaldas']]
    ].map(([emoji, title, description, tips], i) => ({
        id: i + 1, emoji, title, description, tips, filename: `Reto_${String(i + 1).padStart(2, '0')}`
    }));
    const TOTAL = CHALLENGES.length;

    const CONFIG = {
        challenges: CHALLENGES,
        names: 'Lucía y Marcos (demo)',
        welcomeMessage: 'Boda de ejemplo de Lucía y Marcos'
    };

    let getVisitor = () => null;

    function photoUrl(reto, variant) {
        return `/demo-fotos/reto-${String(reto).padStart(2, '0')}-${variant}.jpg`;
    }

    function minutesAgo(n) { return new Date(Date.now() - n * 60000).toISOString(); }

    function gallery() {
        const photos = [];
        GUESTS.forEach(([user, done], g) => {
            for (let i = 0; i < done; i++) {
                // Cada invitado empieza por un reto distinto: galería variada
                const reto = ((i + g * 3) % TOTAL) + 1;
                const url = photoUrl(reto, (g + i) % 2 ? 'b' : 'a');
                photos.push({ url, thumb: url, user, reto, fileName: `Ejemplo_${reto}`, createdAt: minutesAgo(10 + i * 9 + g * 4) });
            }
        });
        const me = getVisitor();
        if (me && me.username) {
            Object.keys(me.photos).forEach(id => {
                const url = me.photos[id].url;
                photos.push({ url, thumb: url, user: me.username, reto: Number(id), fileName: `Ejemplo_${id}`, createdAt: minutesAgo(5 + Number(id) * 9) });
            });
        }
        return photos;
    }

    function startingPhotos() {
        const resources = [];
        for (let i = 1; i <= VISITOR_START; i++) {
            resources.push({ public_id: `demo_${i}`, tags: [`reto_${i}`], secure_url: photoUrl(i, 'a') });
        }
        return { resources };
    }

    const ROUTES = {
        '/api/config': () => CONFIG,
        '/api/users': () => ({ taken: false }),
        '/api/gallery': gallery,
        '/api/sync': startingPhotos,
        '/api/register': () => ({ ok: true })
    };

    // Misma forma que fetch() para lo que usa app.js
    async function demoFetch(url) {
        const route = ROUTES[String(url).split('?')[0]];
        const data = route ? route() : { error: 'no disponible en la demo' };
        return { ok: !!route, status: route ? 200 : 404, json: async () => data };
    }

    // "Sube" la foto: la reduce y la deja solo en este navegador
    async function upload(file) {
        const source = URL.createObjectURL(file);
        try {
            const img = new Image();
            img.src = source;
            await img.decode();
            const k = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.naturalWidth * k);
            canvas.height = Math.round(img.naturalHeight * k);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            return { secure_url: canvas.toDataURL('image/jpeg', 0.72) };
        } finally {
            URL.revokeObjectURL(source);
        }
    }

    async function samplePhoto(reto) {
        const blob = await (await fetch(photoUrl(((reto - 1) % TOTAL) + 1, 'b'))).blob();
        return new File([blob], `ejemplo-${reto}.jpg`, { type: 'image/jpeg' });
    }

    return {
        VERSION,
        VISITOR_NAME,
        fetch: demoFetch,
        upload,
        samplePhoto,
        photoUrl,
        connect(fn) { getVisitor = fn; }
    };
})();
