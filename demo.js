// ============================================================
// BODA DE EJEMPLO  (/boda/demo)
// Sustituye a la API por datos ficticios guardados en el propio
// navegador: la demo no lee ni escribe en Redis ni en Cloudinary.
// Imágenes: demo-fotos/reto-NN-(a|b).jpg
// ============================================================
window.GincanaDemo = (function () {
    'use strict';

    const VISITOR_NAME = 'Invitado de prueba';
    const VISITOR_START = 3; // retos ya hechos al entrar, para ver ambos estados
    const TOTAL = 14;

    // Invitados ficticios y cuántos retos lleva cada uno
    const GUESTS = [
        ['Paula (ejemplo)', 14], ['Andrés (ejemplo)', 12], ['Marta (ejemplo)', 10],
        ['Tío Julián (ejemplo)', 8], ['Carmen (ejemplo)', 6], ['Hugo (ejemplo)', 4],
        ['Abuela Pilar (ejemplo)', 2]
    ];

    const CONFIG = {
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

    function users() {
        const list = GUESTS.map(([name], i) => ({ name, key: name.toLowerCase(), registered: minutesAgo(240 - i * 7) }));
        const me = getVisitor();
        if (me && me.username) list.push({ name: me.username, key: me.username.toLowerCase(), registered: minutesAgo(2) });
        return list;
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
        '/api/users': users,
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
        VISITOR_NAME,
        fetch: demoFetch,
        upload,
        samplePhoto,
        photoUrl,
        connect(fn) { getVisitor = fn; }
    };
})();
