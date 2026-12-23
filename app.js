// ============================================================
// GINCANA FOTOGRÁFICA — APP LOGIC
// ============================================================

(function () {
    'use strict';

    let CHALLENGES = [
        { id: 1,  emoji: '👔', title: 'Con alguien de traje',       description: 'Foto con alguien que vaya de traje.', tips: ['Busca a los padrinos o al novio', 'Los hombres suelen ir de traje'], filename: 'Reto_01_Traje' },
        { id: 2,  emoji: '💐', title: 'Flores y decoración',        description: 'Una foto de las flores o la decoración de la boda.', tips: ['El ramo o el arreglo floral estrella', 'Busca un buen fondo'], filename: 'Reto_02_Flores' },
        { id: 3,  emoji: '🗺️', title: 'De fuera de Zaragoza',       description: 'Foto con alguien que no haya nacido en Zaragoza.', tips: ['Pregunta: ¿de dónde eres?', 'Los invitados de fuera siempre posan bien'], filename: 'Reto_03_Fuera_Zaragoza' },
        { id: 4,  emoji: '🔵', title: 'Alguien de azul',            description: 'Foto con alguien que vaya de azul.', tips: ['Camisas, vestidos o corbatas azules', 'Pide permiso antes de la foto'], filename: 'Reto_04_Azul' },
        { id: 5,  emoji: '📏', title: 'Más alto que tú',            description: 'Foto con alguien más alto que tú.', tips: ['Poneos de pie, espalda con espalda', 'Que se vea la diferencia'], filename: 'Reto_05_Mas_Alto' },
        { id: 6,  emoji: '📐', title: 'Más bajo que tú',            description: 'Foto con alguien más bajo que tú.', tips: ['Aprovecha para hacer la foto graciosa', 'Pide la foto a un tercero'], filename: 'Reto_06_Mas_Bajo' },
        { id: 7,  emoji: '🥂', title: 'Un brindis',                 description: 'Una foto de un brindis.', tips: ['Espera al brindis oficial', 'Brinda con las copas llenas'], filename: 'Reto_07_Brindis' },
        { id: 8,  emoji: '🍽️', title: 'La comida',                  description: 'Una foto de la comida.', tips: ['Saca la foto antes de probar', 'El bufé siempre queda bien'], filename: 'Reto_08_Comida' },
        { id: 9,  emoji: '🎂', title: 'La tarta',                   description: 'Una foto de la tarta.', tips: ['Ve antes de que la corten', 'El corte de la tarta es foto obligada'], filename: 'Reto_09_Tarta' },
        { id: 10, emoji: '💑', title: 'Foto con los novios',        description: 'Consigue una foto junto a la pareja.', tips: ['Pide a alguien que os haga la foto', 'Busca un buen fondo'], filename: 'Reto_10_Novios' },
        { id: 11, emoji: '💃', title: 'Bailando',                   description: 'Una foto bailando en la pista.', tips: ['Saca la foto en plena canción', 'Que se vea el movimiento'], filename: 'Reto_11_Bailando' },
        { id: 12, emoji: '🎈', title: 'Mismo mes que tú',           description: 'Foto con alguien que haya nacido el mismo mes que tú.', tips: ['Pregunta por el cumpleaños', 'La peña del mes siempre sale bien'], filename: 'Reto_12_Mismo_Mes' },
        { id: 13, emoji: '🎧', title: 'El momento del DJ',          description: 'Una foto del momento del DJ.', tips: ['Acércate al área de música', 'Espera entre canciones'], filename: 'Reto_13_DJ' },
        { id: 14, emoji: '🌙', title: 'Foto por la noche',          description: 'Una foto por la noche.', tips: ['Usa el modo nocturno del móvil', 'Las luces de la fiesta ayudan'], filename: 'Reto_14_Noche' }
    ];

    const STORAGE_PREFIX = 'gymkana_boda_';
    const DEFAULT_EVENT = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.defaultEvent) || 'boda';

    // ── EVENTO ACTIVO (multi-boda) ─────────────────────────
    // Cada boda se sirve en su propia URL (/boda/<slug> o ?event=<slug>)
    // y aísla por completo los datos: localStorage, carpetas de
    // Cloudinary y etiquetas de las fotos.
    function slugify(value) {
        return String(value || '')
            .trim().toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 60) || DEFAULT_EVENT;
    }

    function lastEventId() {
        try { return localStorage.getItem(STORAGE_PREFIX + 'last_event') || ''; } catch (e) { return ''; }
    }

    function readEventId() {
        try {
            const fromPath = (location.pathname.match(/\/boda\/([^\/?#]+)/i) || [])[1];
            const fromQuery = new URLSearchParams(location.search).get('event');
            return slugify(fromPath || fromQuery || lastEventId() || DEFAULT_EVENT);
        } catch (e) { return DEFAULT_EVENT; }
    }

    const EVENT = { id: readEventId() };

    // URL única y compartible por boda: /boda/<slug>
    function canonicalizeUrl() {
        try {
            // La demo no se recuerda: la raíz debe seguir llevando a la boda real
            if (!IS_DEMO) localStorage.setItem(STORAGE_PREFIX + 'last_event', EVENT.id);
            if (!/^https?:$/.test(location.protocol)) return;
            const target = '/boda/' + EVENT.id;
            if (location.pathname !== target) history.replaceState(null, '', target);
        } catch (e) {}
    }

    function eventPrefix() { return STORAGE_PREFIX + EVENT.id + '_'; }
    function lastUserKey() { return eventPrefix() + 'last_user'; }
    function sessionKey() { return eventPrefix() + 'session'; }

    function apiUrl(path, params) {
        const q = new URLSearchParams(params || {});
        q.set('event', EVENT.id);
        return path + '?' + q.toString();
    }

    // ── BODA DE EJEMPLO (/boda/demo) ───────────────────────
    // Toda llamada al servidor pasa por api(). En la demo responde
    // demo.js; si ese fichero faltase, falla en vez de usar datos reales.
    const IS_DEMO = EVENT.id === 'demo';

    // Vista previa del editor (/admin y /setup): enseña la app con los
    // cambios sin guardar, pero no registra invitados ni guarda nada.
    const IS_PREVIEW = window.parent !== window && new URLSearchParams(location.search).has('previa');

    async function api(url, options) {
        if (IS_PREVIEW && options && options.method) return new Response('{}');
        return IS_DEMO ? window.GincanaDemo.fetch(url) : fetch(url, options);
    }

    let state = {
        username: null,
        completedChallenges: [],
        photos: {},
        currentChallengeId: null
    };

    const $ = (sel) => document.querySelector(sel);

    const screens = {
        welcome: $('#screen-welcome'),
        challenges: $('#screen-challenges'),
        detail: $('#screen-detail'),
        complete: $('#screen-complete')
    };

    // Normaliza el nombre: minúsculas y sin acentos. Se usa para
    // carpetas, etiquetas, sincronización y localStorage, de modo
    // que "Ana", "ana" y "ANA" sean el mismo invitado. En pantalla
    // siempre se muestra el nombre original.
    function normalizeName(name) {
        return String(name || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ');
    }

    function storageKey() {
        return eventPrefix() + normalizeName(state.username);
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Miniatura ligera para las cuadrículas: el original solo se usa
    // al abrir la foto en grande o al descargarla (rendimiento)
    function thumbUrl(url) {
        if (!url || url.indexOf('data:') === 0 || url.indexOf('/upload/') === -1) return url;
        if (url.indexOf('/upload/w_') !== -1) return url; // ya es miniatura
        return url.replace('/upload/', '/upload/w_500,q_auto:eco/');
    }

    // Atributos de imagen: carga diferida + fundido al aparecer
    const IMG_ATTRS = 'loading="lazy" decoding="async" class="ph-img" onload="this.classList.add(\'img-ready\');this.parentElement.classList.add(\'img-loaded\')" onerror="this.classList.add(\'img-ready\');this.parentElement.classList.add(\'img-loaded\')"';

    // True mientras se arrastra el carrusel con el ratón: evita que
    // el clic que termina el arrastre abra un reto por accidente
    let carouselDragMoved = false;

    // ── INIT ─────────────────────────────────────────────
    let initialized = false;

    // ── SESIÓN DE USUARIO ───────────────────────────────────
    // Tras el primer ingreso el nombre queda guardado para esta boda:
    // en futuras visitas o recargas se entra directo sin preguntarlo.
    function readSession() {
        try {
            const raw = localStorage.getItem(sessionKey());
            if (!raw) return null;
            const s = JSON.parse(raw);
            if (!s || normalizeName(s.name).length < 2 || s.event !== EVENT.id) return null;
            return s;
        } catch (e) { return null; }
    }

    function writeSession(name) {
        if (IS_PREVIEW) return;
        try {
            localStorage.setItem(sessionKey(), JSON.stringify({ name: name, event: EVENT.id, at: Date.now() }));
        } catch (e) {}
    }

    function clearSession() {
        if (IS_PREVIEW) return;
        try { localStorage.removeItem(sessionKey()); } catch (e) {}
    }

    function paintEntryScreen() {
        if (state.completedChallenges.length >= CHALLENGES.length) showCompleteScreen();
        // Primero se cambia: medir el carrusel antes enseñaría un instante la bienvenida
        else { navigateTo('challenges'); renderCarousel(); }
    }

    async function resumeSession(name) {
        state.username = name;
        loadState();
        state.username = name;
        paintEntryScreen();
        registerUser(name);
        // La nube se sincroniza en segundo plano: no bloquea la entrada
        syncFromCloud().then(() => {
            saveState();
            if (document.querySelector('#screen-challenges.active')) paintEntryScreen();
        });
    }

    function init() {
        // Solo una vez: si el evento DOMContentLoaded llega dos veces
        // (por ejemplo en tests), los listeners no se duplican
        if (initialized) return;
        initialized = true;
        bindEvents();
        if (IS_PREVIEW) {
            state.username = 'Invitado';
            renderCarousel();
            window.parent.postMessage({ type: 'PREVIEW_READY' }, location.origin);
            return;
        }
        if (IS_DEMO) setupDemo();
        canonicalizeUrl();

        // Ya hay sesión en este dispositivo y para esta boda → se entra directo
        const session = readSession();
        if (session) { resumeSession(session.name); return; }

        // Sin sesión: se rellena el último nombre usado de esta boda
        // (o el antiguo, previo al multi-evento) y queda listo para pulsar.
        try {
            const last = localStorage.getItem(lastUserKey())
                || (IS_DEMO ? window.GincanaDemo.VISITOR_NAME : localStorage.getItem(STORAGE_PREFIX + 'last_user'));
            if (last) {
                const input = $('#username-input');
                input.value = last;
                $('#btn-start').disabled = false;
            }
        } catch (e) {}
    }

    // ── DEMO: aviso fijo y atajos para verla en un minuto ────
    function setupDemo() {
        const demo = window.GincanaDemo;
        dropStaleDemo();
        demo.connect(() => state);
        document.documentElement.classList.add('is-demo');
        $('#demo-bar').hidden = false;
        $('#btn-sample-photo').hidden = false;

        $('#btn-sample-photo').addEventListener('click', async () => {
            const reto = state.currentChallengeId;
            const file = await demo.samplePhoto(reto);
            if (state.currentChallengeId === reto) selectPhoto(file);
        });

        $('#demo-finish').addEventListener('click', () => {
            if (!state.username) {
                state.username = demo.VISITOR_NAME;
                loadState();
                state.username = demo.VISITOR_NAME;
                writeSession(state.username);
            }
            CHALLENGES.forEach(c => {
                if (state.completedChallenges.includes(c.id)) return;
                state.completedChallenges.push(c.id);
                state.photos[c.id] = { url: demo.photoUrl(c.id, 'b'), fileName: c.filename };
            });
            state.completedChallenges.sort((a, b) => a - b);
            saveState();
            showCompleteScreen();
        });

        $('#demo-reset').addEventListener('click', () => {
            clearDemo();
            location.reload();
        });
    }

    function clearDemo() {
        try {
            Object.keys(localStorage)
                .filter(k => k.startsWith(eventPrefix()))
                .forEach(k => localStorage.removeItem(k));
        } catch (e) {}
    }

    // Si los retos de la demo cambian, el progreso guardado ya no encaja
    function dropStaleDemo() {
        try {
            const key = eventPrefix() + 'version';
            if (localStorage.getItem(key) === window.GincanaDemo.VERSION) return;
            clearDemo();
            localStorage.setItem(key, window.GincanaDemo.VERSION);
        } catch (e) {}
    }

    // ── PERSISTENCE ──────────────────────────────────────────
    function loadState() {
        // Se parte SIEMPRE de una sesión limpia: al cerrar y volver
        // a entrar con otro nombre (sin recargar la página), los retos
        // y fotos del usuario anterior no se cuelan en la cuenta nueva
        // ni se guardan bajo su clave.
        const fresh = {
            username: state.username,
            completedChallenges: [],
            photos: {},
            currentChallengeId: null
        };
        try {
            if (state.username) {
                const key = storageKey();
                let saved = localStorage.getItem(key);
                if (!saved) {
                    // Migración: claves anteriores al multi-evento
                    // (gymkana_boda_<nombre normalizado> y la versión
                    // con el nombre tal cual, previa a la normalización)
                    const legacyKeys = [
                        STORAGE_PREFIX + normalizeName(state.username),
                        STORAGE_PREFIX + state.username
                    ];
                    for (let i = 0; i < legacyKeys.length && !saved; i++) {
                        saved = localStorage.getItem(legacyKeys[i]);
                        if (saved) {
                            localStorage.setItem(key, saved);
                            localStorage.removeItem(legacyKeys[i]);
                        }
                    }
                }
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed.completedChallenges)) fresh.completedChallenges = parsed.completedChallenges;
                    if (parsed.photos && typeof parsed.photos === 'object') fresh.photos = parsed.photos;
                }
            }
        } catch (e) {}
        dropForeignPhotos(fresh);
        state = fresh;
    }

    // Cada foto vive en la carpeta de quien la subió
    // (gymkana-boda/events/<evento>/<nombre-normalizado>/... y, antes
    // del multi-evento, gymkana-boda/<nombre-normalizado>/...). Si esta
    // clave contiene fotos de otra carpeta, son restos de una sesión
    // anterior (claves ya contaminadas por el antiguo bug de cambio de
    // usuario): se descartan y los retos que dependían de ellas dejan
    // de contar.
    function dropForeignPhotos(target) {
        const owner = normalizeName(target.username);
        if (!owner) return;
        Object.keys(target.photos || {}).forEach((id) => {
            const url = String((target.photos[id] && target.photos[id].url) || '');
            const m = url.match(/\/gymkana-boda\/(?:events\/[^/]+\/)?([^/]+)\//);
            if (!m) return; // sin carpeta clara: se respeta
            let folder = m[1];
            try { folder = decodeURIComponent(folder); } catch (e) {}
            if (normalizeName(folder) !== owner) delete target.photos[id];
        });
        // Un reto solo está completado si su foto sigue aquí
        target.completedChallenges = (target.completedChallenges || []).filter((id) => target.photos[id]);
    }

    function saveState() {
        if (IS_PREVIEW) return;
        try {
            if (state.username) {
                localStorage.setItem(storageKey(), JSON.stringify({
                    username: state.username,
                    completedChallenges: state.completedChallenges,
                    photos: state.photos
                }));
            }
        } catch (e) {}
    }

    async function syncFromCloud() {
        if (!state.username) return;
        try {
            // Se busca con el nombre normalizado y, por si acaso, con el
            // nombre original (fotos subidas antes de normalizar).
            const keys = [...new Set([normalizeName(state.username), state.username])].filter(Boolean);
            const responses = await Promise.all(keys.map(k =>
                api(apiUrl('/api/sync', { username: k }))
                    .then(r => (r.ok ? r.json() : { resources: [] }))
                    .catch(() => ({ resources: [] }))
            ));
            const resources = responses.flatMap(r => r.resources || []);
            if (resources.length === 0) return;

            const seen = new Set();
            resources.forEach(r => {
                if (!r.public_id || seen.has(r.public_id)) return;
                seen.add(r.public_id);
                const tags = r.tags || [];
                let challengeId = null;

                for (const tag of tags) {
                    const match = tag.match(/^reto_(\d+)$/);
                    if (match) {
                        challengeId = parseInt(match[1], 10);
                        break;
                    }
                }

                if (challengeId && !state.completedChallenges.includes(challengeId)) {
                    state.completedChallenges.push(challengeId);
                    state.photos[challengeId] = { url: r.secure_url, fileName: r.display_name || r.public_id };
                }
            });

            state.completedChallenges.sort((a, b) => a - b);
            saveState();
        } catch (e) {
            console.warn('Sync from cloud failed:', e);
        }
    }

    // ── REGISTRO DE INVITADOS ────────────────────────────────
    function registerUser(name) {
        api('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, event: EVENT.id })
        }).catch(() => {});
    }

    // ── NAVIGATION ───────────────────────────────────────────
    function navigateTo(name) {
        const current = document.querySelector('.screen.active');
        const next = screens[name];
        if (!next || current === next) return;
        if (current) {
            current.classList.remove('active');
        }
        next.classList.add('active');
    }

    // ── EVENTS ───────────────────────────────────────────────
    function bindEvents() {
        const usernameInput = $('#username-input');
        const btnStart = $('#btn-start');

        usernameInput.addEventListener('input', () => {
            btnStart.disabled = usernameInput.value.trim().length < 2;
        });

        // Primera vez: pista sobre cómo debe ser el nombre
        usernameInput.addEventListener('focus', () => {
            try {
                if (!localStorage.getItem(eventPrefix() + 'hint_seen')) {
                    showToast('Pon un nombre identificativo: con él se reconocerán tus fotos', 4500);
                    localStorage.setItem(eventPrefix() + 'hint_seen', '1');
                }
            } catch (e) {}
        });

        btnStart.addEventListener('click', async () => {
            // Evita dobles clics mientras se comprueba el nombre
            if (btnStart.dataset.busy) return;
            btnStart.dataset.busy = '1';

            const name = usernameInput.value.trim();
            if (name.length < 2) { delete btnStart.dataset.busy; return; }
            const key = normalizeName(name);

            // ¿Ese nombre ya está en uso? Preguntamos si de verdad es
            // la misma persona antes de continuar, con un mensaje
            // integrado en la app (sin diálogos del navegador).
            try {
                const [uRes, gRes] = await Promise.all([
                    api(apiUrl('/api/users', { name })),
                    api(apiUrl('/api/gallery'))
                ]);
                const registered = uRes.ok ? (await uRes.json()).taken : false;
                const photos = gRes.ok ? await gRes.json() : [];
                const taken = new Set();
                (Array.isArray(photos) ? photos : []).forEach(p => { if (p && p.user) taken.add(normalizeName(p.user)); });

                if (registered || taken.has(key)) {
                    const ok = await showNameConfirm(name);
                    if (!ok) {
                        delete btnStart.dataset.busy;
                        usernameInput.focus();
                        return;
                    }
                }
            } catch (e) { /* sin comprobación disponible: no bloqueamos */ }

            state.username = name;
            loadState();
            state.username = name;
            try {
                if (!IS_PREVIEW) localStorage.setItem(lastUserKey(), name);
                if (!IS_DEMO && !IS_PREVIEW) localStorage.setItem(STORAGE_PREFIX + 'last_user', name); // migración legacy
                writeSession(name);
            } catch (e) {}
            registerUser(name);
            await syncFromCloud();
            saveState();
            delete btnStart.dataset.busy;
            // Si ya tiene todos los retos hechos, directamente a la pantalla final
            paintEntryScreen();

            // Mensaje "¿seguro que eres tú?" integrado en la aplicación
            function showNameConfirm(personName) {
                return new Promise(resolve => {
                    const overlay = $('#name-confirm');
                    const title = $('#name-confirm-title');
                    const text = $('#name-confirm-text');
                    if (!overlay) { resolve(true); return; }

                    title.textContent = `El nombre «${personName}» ya está en la lista de invitados`;
                    text.textContent = '¿Seguro que eres tú? Si vas a seguir donde lo dejaste, es tu nombre. Si eres otra persona, usa otro nombre identificativo para no mezclar fotos.';
                    overlay.classList.add('active');

                    const yes = $('#name-confirm-yes');
                    const no = $('#name-confirm-no');
                    const finish = (val) => {
                        overlay.classList.remove('active');
                        yes.removeEventListener('click', onYes);
                        no.removeEventListener('click', onNo);
                        overlay.removeEventListener('click', onBackdrop);
                        document.removeEventListener('keydown', onKey);
                        resolve(val);
                    };
                    const onYes = () => finish(true);
                    const onNo = () => finish(false);
                    const onBackdrop = (e) => { if (e.target === overlay) finish(false); };
                    const onKey = (e) => { if (e.key === 'Escape') finish(false); };

                    yes.addEventListener('click', onYes);
                    no.addEventListener('click', onNo);
                    overlay.addEventListener('click', onBackdrop);
                    document.addEventListener('keydown', onKey);
                    yes.focus();
                });
            }
        });

        usernameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') btnStart.click();
        });

        function logout() {
            saveState();
            // Sesión completamente limpia: nada del usuario anterior
            // queda en memoria ni en la clave de sesión de esta boda.
            clearSession();
            state = { username: null, completedChallenges: [], photos: {}, currentChallengeId: null };
            closeProfile();
            closeLeaderboard();
            navigateTo('welcome');
            showToast('Tu progreso se ha guardado');
        }
        $('#btn-logout').addEventListener('click', logout);
        $('#detail-logout').addEventListener('click', logout);
        $('#profile-logout').addEventListener('click', logout);

        // Mi perfil desde el avatar de la cabecera o del detalle
        function openMyProfile() {
            if (state.username) openProfile(state.username);
        }
        const headerUser = $('#header-user');
        headerUser.addEventListener('click', openMyProfile);
        headerUser.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMyProfile(); }
        });
        $('#detail-profile').addEventListener('click', openMyProfile);
        $('#detail-leaderboard').addEventListener('click', openLeaderboard);
        // Volver a la pantalla de felicidades (solo al terminar todo)
        $('#btn-summary').addEventListener('click', showCompleteScreen);
        $('#profile-summary').addEventListener('click', () => {
            closeProfile();
            showCompleteScreen();
        });
        $('#profile-download').addEventListener('click', () => {
            closeProfile();
            openDownloadModal('mine');
        });
        $('#profile-lb').addEventListener('click', () => {
            closeProfile();
            openLeaderboard();
        });

        $('#btn-back').addEventListener('click', () => {
            renderCarousel();
            navigateTo('challenges');
        });

        const uploadArea = $('#upload-area');
        const fileInputGallery = $('#file-input-gallery');
        const fileInputCamera = $('#file-input-camera');
        const modal = $('#photo-source-modal');

        uploadArea.addEventListener('click', () => {
            modal.classList.add('active');
        });

        $('#modal-btn-camera').addEventListener('click', () => {
            modal.classList.remove('active');
            fileInputCamera.click();
        });

        $('#modal-btn-gallery').addEventListener('click', () => {
            modal.classList.remove('active');
            fileInputGallery.click();
        });

        $('#modal-btn-cancel').addEventListener('click', () => {
            modal.classList.remove('active');
        });

        $('.modal-backdrop').addEventListener('click', () => {
            modal.classList.remove('active');
        });

        fileInputGallery.addEventListener('change', handleFileSelect);
        fileInputCamera.addEventListener('change', handleFileSelect);

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                fileInputGallery.files = e.dataTransfer.files;
                handleFileSelect();
            }
        });

        $('#btn-remove').addEventListener('click', (e) => {
            e.stopPropagation();
            // Vuelve a la foto que ya estaba subida (si la hay) y
            // abre el selector para elegir una nueva
            selectedFile = null;
            $('#file-input-gallery').value = '';
            $('#file-input-camera').value = '';
            const existing = state.photos[state.currentChallengeId];
            if (existing && existing.url) showCurrentPhoto(thumbUrl(existing.url));
            else resetUpload();
            setSubmitLabel();
            $('#photo-source-modal').classList.add('active');
        });

        $('#btn-submit').addEventListener('click', submitPhoto);

        $('#btn-restart').addEventListener('click', () => {
            navigateTo('challenges');
            renderCarousel();
        });

        // Descarga: se abre el selector con las fotos visibles para
        // verlas y elegir cuáles (o todas). También para la fiesta.
        $('#btn-download-all').addEventListener('click', () => openDownloadModal('mine'));
        const btnDlParty = $('#btn-download-party');
        if (btnDlParty) btnDlParty.addEventListener('click', () => openDownloadModal('party'));

        $('#dl-close').addEventListener('click', closeDownloadModal);
        $('#dl-backdrop').addEventListener('click', closeDownloadModal);
        $('#dl-select-all').addEventListener('click', () => {
            // La comparación es sobre las fotos VISIBLES (si hay un
            // filtro por persona activo, solo cuenta esas)
            const items = dlItems();
            const visibleSelected = items.filter(it => dlSelected.has(it.key)).length;
            if (items.length > 0 && visibleSelected === items.length) {
                items.forEach(it => dlSelected.delete(it.key));
            } else {
                items.forEach(it => dlSelected.add(it.key));
            }
            renderDlGrid();
            updateDlActions();
        });
        $('#dl-go').addEventListener('click', downloadSelected);

        // Filtro por persona dentro del selector de descarga (desplegable propio)
        // (se maneja con los botones .person-dd-btn; ver renderPersonDropdown)

        // Galería de la fiesta, lightbox y clasificación
        $('#btn-refresh-gallery').addEventListener('click', () => loadPartyGallery(true));

        // Pantalla final: cada sección se carga al tocar su botón
        bindViewToggle('#btn-view-mine', '#complete-mine-wrap', renderCompleteGallery);
        bindViewToggle('#btn-view-party', '#party-gallery-wrap', loadPartyGallery);
        // La clasificación se abre como el banner de la página de retos
        $('#btn-view-lb').addEventListener('click', openLeaderboard);

        // Descargar todas las fotos (de todos los invitados)
        $('#btn-download-party-final').addEventListener('click', async () => {
            if (!partyPhotos.length) {
                showToast('Cargando las fotos de la fiesta…', 2500);
                await loadPartyGallery();
            }
            openDownloadModal('party');
        });

        // Cerrar los desplegables de personas al tocar fuera
        document.addEventListener('click', (e) => {
            document.querySelectorAll('.person-dd.open').forEach(dd => {
                if (!dd.contains(e.target)) {
                    dd.classList.remove('open');
                    const b = dd.querySelector('.person-dd-btn');
                    if (b) b.setAttribute('aria-expanded', 'false');
                }
            });
        });
        $('#lightbox-close').addEventListener('click', closeLightbox);
        $('#photo-lightbox').addEventListener('click', (e) => {
            if (e.target.id === 'photo-lightbox') closeLightbox();
        });

        // Navegación del lightbox: botones y flechas del teclado
        // (el swipe y el zoom se registran más abajo)
        $('#lightbox-prev').addEventListener('click', () => navLightbox(-1));
        $('#lightbox-next').addEventListener('click', () => navLightbox(1));
        document.addEventListener('keydown', (e) => {
            const lb = $('#photo-lightbox');
            if (!lb || !lb.classList.contains('active')) return;
            // Sin zoom: las flechas cambian de foto. Con zoom: se respetan
            if (e.key === 'ArrowLeft' && zoom.scale <= 1) { e.preventDefault(); navLightbox(-1); }
            else if (e.key === 'ArrowRight' && zoom.scale <= 1) { e.preventDefault(); navLightbox(1); }
        });

        // ── ZOOM DEL LIGHTBOX ───────────────────────────────
        // Pinch-to-zoom, rueda del ratón, doble clic y arrastre.
        // Sin zoom (scale === 1) el gesto horizontal sigue siendo swipe.
        const lbBox = $('#photo-lightbox');
        const lbImg = $('#lightbox-img');

        lbBox.addEventListener('wheel', (e) => {
            if (!lbBox.classList.contains('active')) return;
            e.preventDefault();
            setZoom(zoom.scale * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX, e.clientY);
        }, { passive: false });

        lbImg.addEventListener('dblclick', (e) => {
            e.preventDefault();
            setZoom(zoom.scale > 1.02 ? 1 : 2.5, e.clientX, e.clientY);
        });

        let pinchDist = 0;
        let pinchScale = 1;
        let lbTouch = null;
        const touchDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
        const touchMid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

        lbBox.addEventListener('touchstart', (e) => {
            if (e.touches.length === 2) {
                pinchDist = touchDist(e.touches);
                pinchScale = zoom.scale;
                lbTouch = null;
            } else if (e.touches.length === 1) {
                lbTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY, ox: zoom.x, oy: zoom.y };
            }
        }, { passive: true });

        lbBox.addEventListener('touchmove', (e) => {
            if (e.touches.length === 2 && pinchDist) {
                e.preventDefault();
                const m = touchMid(e.touches);
                setZoom(pinchScale * (touchDist(e.touches) / pinchDist), m.x, m.y);
            } else if (e.touches.length === 1 && zoom.scale > 1 && lbTouch) {
                // Con zoom activo el dedo desplaza la foto en vez de navegar
                e.preventDefault();
                zoom.x = lbTouch.ox + (e.touches[0].clientX - lbTouch.x);
                zoom.y = lbTouch.oy + (e.touches[0].clientY - lbTouch.y);
                clampPan();
                applyZoom(false);
            }
        }, { passive: false });

        lbBox.addEventListener('touchend', (e) => {
            if (e.touches.length < 2) pinchDist = 0;
            if (e.touches.length !== 0) return;
            if (zoom.scale <= 1.02) {
                resetZoom(true);
                // Swipe para cambiar de foto solo cuando NO hay zoom
                if (lbTouch) {
                    const dx = e.changedTouches[0].clientX - lbTouch.x;
                    if (Math.abs(dx) > 45) navLightbox(dx < 0 ? 1 : -1);
                }
            } else {
                clampPan();
                applyZoom(true);
            }
            lbTouch = null;
        }, { passive: true });

        $('#btn-leaderboard').addEventListener('click', openLeaderboard);
        $('#leaderboard-close').addEventListener('click', closeLeaderboard);
        $('#leaderboard-overlay').addEventListener('click', (e) => {
            if (e.target.id === 'leaderboard-overlay') closeLeaderboard();
        });

        // Perfil de participante (se abre tocando una fila de la clasificación)
        $('#profile-close').addEventListener('click', closeProfile);
        $('#profile-modal').addEventListener('click', (e) => {
            if (e.target.id === 'profile-modal') closeProfile();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            // Si el lightbox está encima, solo se cierra ese
            const lb = $('#photo-lightbox');
            if (lb && lb.classList.contains('active')) { closeLightbox(); return; }
            // Después el perfil y luego el resto por capas
            const prof = $('#profile-modal');
            if (prof && prof.classList.contains('active')) { closeProfile(); return; }
            closeLeaderboard();
            closeDownloadModal();
        });

        // Carrusel: scroll y rueda, registrados UNA sola vez
        // (antes se añadían en cada render y los puntos no se movían
        // porque el cálculo usaba el contenedor equivocado)
        const track = $('#carousel-track');
        let paintFrame = 0;
        track.addEventListener('scroll', () => {
            if (paintFrame || carouselFrame) return; // la animación ya pinta en cada fotograma
            paintFrame = requestAnimationFrame(() => { paintFrame = 0; paintCarousel(); });
        }, { passive: true });
        new ResizeObserver(measureCarousel).observe(track);
        // Rueda: un gesto avanza un reto, animado. El gesto horizontal del
        // trackpad se deja al navegador, que ya desliza con suavidad.
        let wheelSum = 0, wheelLast = 0, wheelStep = 0;
        track.addEventListener('wheel', (e) => {
            if (e.ctrlKey) return; // zoom del navegador
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
                // El navegador desliza; al acabar el gesto se centra con suavidad
                stopCarouselMotion();
                track.classList.add('moving');
                settleTimer = setTimeout(() => goToCard(centeredCardIndex(), true), 110);
                return;
            }
            e.preventDefault();
            const now = performance.now();
            if (now - wheelLast > 160) wheelSum = 0;
            wheelLast = now;
            if (now - wheelStep < 260) return;
            wheelSum += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
            if (Math.abs(wheelSum) < 30) return;
            stepCarousel(Math.sign(wheelSum));
            wheelSum = 0;
            wheelStep = now;
        }, { passive: false });
        // El dedo manda: si toca durante una animación, se interrumpe
        track.addEventListener('touchstart', stopCarouselMotion, { passive: true });

        // La flecha pulsada da un empujón en su dirección
        const pressArrow = (e, dir) => {
            stepCarousel(dir);
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            e.currentTarget.querySelector('svg').animate(
                [{ transform: 'none' }, { transform: `translateX(${dir * 7}px)` }, { transform: 'none' }],
                { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
        };
        $('#carousel-prev').addEventListener('click', (e) => pressArrow(e, -1));
        $('#carousel-next').addEventListener('click', (e) => pressArrow(e, 1));
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            if (!document.querySelector('#screen-challenges.active')) return;
            if (document.querySelector('.photo-lightbox.active, .leaderboard-overlay.active, #profile-modal.active')) return;
            e.preventDefault();
            stepCarousel(e.key === 'ArrowLeft' ? -1 : 1);
        });

        // Escritorio: arrastrar con el ratón para deslizar entre retos
        let drag = null;
        track.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'touch' || e.button !== 0) return; // el táctil ya desliza solo
            // Se detiene sin devolver el imán: si no, saltaría a la tarjeta más cercana
            cancelAnimationFrame(carouselFrame);
            clearTimeout(settleTimer);
            carouselFrame = 0;
            carouselTarget = -1;
            carouselDragMoved = false;
            drag = { x: e.clientX, scroll: track.scrollLeft, index: centeredCardIndex(), lastX: e.clientX, lastT: e.timeStamp, speed: 0 };
        });
        track.addEventListener('pointermove', (e) => {
            if (!drag) return;
            const dx = e.clientX - drag.x;
            if (!carouselDragMoved) {
                if (Math.abs(dx) <= 5) return;
                carouselDragMoved = true;
                // Sin imán mientras se arrastra: si no, cada píxel salta de tarjeta
                track.classList.add('moving');
                try { track.setPointerCapture(e.pointerId); } catch (_) {}
            }
            const dt = e.timeStamp - drag.lastT;
            if (dt > 0) {
                drag.speed = drag.speed * 0.6 - ((e.clientX - drag.lastX) / dt) * 1000 * 0.4;
                drag.lastX = e.clientX;
                drag.lastT = e.timeStamp;
            }
            track.scrollLeft = drag.scroll - dx;
        });
        const endDrag = (e) => {
            if (!drag) return;
            const from = drag.index;
            const dx = e.clientX - drag.x;
            const speed = e.timeStamp - drag.lastT < 80 ? drag.speed : 0;
            drag = null;
            if (!carouselDragMoved) { goToCard(from, true); return; }
            // La inercia del gesto decide el destino y se conserva al soltar
            let target = cardIndexAt(track.scrollLeft + speed * 0.12);
            if (target === from && Math.abs(dx) > 50) target -= Math.sign(dx);
            carouselSpeed = speed;
            goToCard(target, true);
        };
        track.addEventListener('pointerup', endDrag);
        track.addEventListener('pointercancel', endDrag);

        // Dots inferiores: pulsar o deslizar sobre ellos salta
        // rápidamente de tarjeta en tarjeta
        const dotsBar = $('#carousel-dots');
        let scrubbing = false;
        let scrubIdx = -1;

        const nearestDot = (clientX) => {
            const dots = dotsBar.querySelectorAll('.carousel-dot');
            let best = -1, bestDist = Infinity;
            dots.forEach((d, i) => {
                const r = d.getBoundingClientRect();
                const dist = Math.abs(r.left + r.width / 2 - clientX);
                if (dist < bestDist) { bestDist = dist; best = i; }
            });
            return best;
        };

        const endScrub = () => {
            if (!scrubbing) return;
            scrubbing = false;
            scrubIdx = -1;
        };

        dotsBar.addEventListener('pointerdown', (e) => {
            scrubbing = true;
            scrubIdx = nearestDot(e.clientX);
            if (dotsBar.setPointerCapture) { try { dotsBar.setPointerCapture(e.pointerId); } catch (_) {} }
            if (scrubIdx >= 0) goToCard(scrubIdx);
            e.preventDefault();
        });
        dotsBar.addEventListener('pointermove', (e) => {
            if (!scrubbing) return;
            const i = nearestDot(e.clientX);
            if (i >= 0 && i !== scrubIdx) {
                scrubIdx = i;
                goToCard(i);
            }
        });
        dotsBar.addEventListener('pointerup', endScrub);
        dotsBar.addEventListener('pointercancel', endScrub);
        dotsBar.addEventListener('pointerleave', endScrub);
    }

    // ── RENDER CAROUSEL ──────────────────────────────────────
    // focusId: reto que debe quedar centrado; sin él, el que toca ahora
    function renderCarousel(focusId) {
        const track = $('#carousel-track');
        const dotsContainer = $('#carousel-dots');
        const completed = state.completedChallenges.length;
        const total = CHALLENGES.length;
        const nextChallenge = CHALLENGES.find(c => !state.completedChallenges.includes(c.id));

        // Header
        $('#header-avatar').textContent = state.username.charAt(0).toUpperCase();
        $('#header-name').textContent = state.username;
        $('#progress-fill').style.width = `${(completed / total) * 100}%`;
        $('#progress-text').textContent = `${completed} / ${total}`;
        // Al terminarlo todo se puede volver a la pantalla final
        const summaryBtn = $('#btn-summary');
        if (summaryBtn) summaryBtn.hidden = completed < total;

        // Cards
        const firstRender = !track.children.length;
        track.innerHTML = CHALLENGES.map((challenge, i) => {
            const isCompleted = state.completedChallenges.includes(challenge.id);
            const isCurrent = nextChallenge && nextChallenge.id === challenge.id;
            const isLocked = !isCompleted && !isCurrent;
            const photo = isCompleted ? state.photos[challenge.id] : null;

            let statusHTML = '';
            if (isCompleted) {
                statusHTML = '<span class="status-badge done">&#10003; Hecho</span>';
            } else if (isCurrent) {
                statusHTML = '<span class="status-badge active">&#9654; Ahora</span>';
            } else {
                statusHTML = '<span class="status-badge locked"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v3"/></svg></span>';
            }

            return `
                <div class="carousel-card ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''} ${isLocked ? 'locked' : ''}"
                     data-id="${challenge.id}">
                    <div class="carousel-card-photo">
                        ${photo && photo.url
                            ? `<img src="${escapeHtml(thumbUrl(photo.url))}" alt="" draggable="false" decoding="async">`
                            : `<div class="carousel-card-emoji">${challenge.emoji}</div>`}
                        <div class="carousel-card-status">${statusHTML}</div>
                        <div class="carousel-card-number">${i + 1} / ${total}</div>
                        ${IS_PREVIEW ? moveButtons(i, total) : ''}
                    </div>
                    <div class="carousel-card-title">${challenge.title}</div>
                    <div class="carousel-card-desc">${challenge.description}</div>
                </div>
            `;
        }).join('');

        // Dots
        dotsContainer.innerHTML = CHALLENGES.map((_, i) =>
            `<div class="carousel-dot ${i === 0 ? 'active' : ''}" data-index="${i}"></div>`
        ).join('');

        // Scroll to current card (el scroller es el track, no el wrapper)
        const focused = CHALLENGES.findIndex(c => String(c.id) === String(focusId));
        const currentIdx = focused >= 0 ? focused : nextChallenge ? CHALLENGES.indexOf(nextChallenge) : -1;
        measureCarousel();
        if (firstRender) {
            // Al entrar ya está en su sitio: solo se ve aparecer las tarjetas
            if (currentIdx > 0) jumpToCard(currentIdx);
            track.classList.add('intro');
            setTimeout(() => track.classList.remove('intro'), 900);
        } else if (currentIdx >= 0) {
            setTimeout(() => goToCard(currentIdx), focusId ? 0 : 350);
        }

        // Click on card centers it, then opens if current
        track.querySelectorAll('.carousel-card').forEach(function(card) {
            card.addEventListener('click', function(e) {
                if (carouselDragMoved) return;
                const move = e.target.closest('.card-move button');
                if (move) {
                    window.parent.postMessage({ type: 'PREVIEW_MOVE', id: Number(card.dataset.id), dir: Number(move.dataset.dir) }, location.origin);
                    return;
                }
                var id = parseInt(card.dataset.id);
                var challenge = CHALLENGES.find(function(c) { return c.id === id; });
                var isCompleted = state.completedChallenges.includes(id);
                var isCurrent = nextChallenge && nextChallenge.id === id;

                // Always center the card on click
                goToCard(CHALLENGES.indexOf(challenge));

                // Un reto ya completado se puede repetir: se abre para
                // sustituir la foto (la clasificación cuenta retos distintos)
                if (isCompleted) {
                    openChallenge(challenge);
                    return;
                }
                if (!isCurrent) {
                    showToast('Completa los retos anteriores primero');
                    return;
                }
                openChallenge(challenge);
            });
        });

    }

    // En la vista previa del editor cada tarjeta se puede cambiar de sitio
    function moveButtons(i, total) {
        const button = (dir, label, points, off) => `<button type="button" data-dir="${dir}" aria-label="${label}" title="${label}" ${off ? 'disabled' : ''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="${points}"/></svg></button>`;
        return `<div class="card-move">${button(-1, 'Mover antes', '15 6 9 12 15 18', i === 0)}<span>Mover</span>${button(1, 'Mover después', '9 6 15 12 9 18', i === total - 1)}</div>`;
    }

    // Repinta el carrusel deslizando cada tarjeta desde su sitio anterior.
    // Sin imán mientras tanto: seguiría a las tarjetas en movimiento.
    let reorderTimer = 0;
    function reorderCards(render) {
        const track = $('#carousel-track');
        const scroll = track.scrollLeft;
        const before = new Map([...track.children].map(c => [c.dataset.id, c.offsetLeft]));
        clearTimeout(reorderTimer);
        track.classList.add('reordering');
        reorderTimer = setTimeout(() => track.classList.remove('reordering'), 700);
        render();
        track.scrollLeft = scroll;
        paintCarousel();
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        [...track.children].forEach(card => {
            const dx = before.get(card.dataset.id) - card.offsetLeft;
            if (dx) card.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 450, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
        });
    }

    // ── MOVIMIENTO DEL CARRUSEL ──────────────────────────────
    // Todo desplazamiento programado pasa por goToCard. El imán
    // (scroll-snap) se suspende con .moving mientras dura la animación.
    // Se mueve como un muelle sin rebote: si cambia el destino a mitad de
    // camino conserva la velocidad, así varias pulsaciones no dan tirones.
    const CAROUSEL_STIFFNESS = 11;
    let settleTimer = 0; // espera a que termine el gesto del panel táctil
    let carouselFrame = 0;
    let carouselTarget = -1; // destino en curso; -1 si está parado
    let carouselSpeed = 0;   // px por segundo
    let carouselCenters = []; // scroll que centra cada tarjeta
    let carouselCards = [];
    let carouselDots = [];
    let carouselActive = -1;

    // Las medidas se toman una vez: leerlas en cada fotograma frena la animación
    function measureCarousel() {
        const track = $('#carousel-track');
        const half = track.clientWidth / 2;
        carouselCards = [...track.querySelectorAll('.carousel-card')];
        carouselDots = [...document.querySelectorAll('#carousel-dots .carousel-dot')];
        carouselCenters = carouselCards.map(c => c.offsetLeft + c.offsetWidth / 2 - half);
        carouselActive = -1;
        paintCarousel();
    }

    function stopCarouselMotion() {
        clearTimeout(settleTimer);
        cancelAnimationFrame(carouselFrame);
        carouselFrame = 0;
        carouselTarget = -1;
        carouselSpeed = 0;
        $('#carousel-track').classList.remove('moving');
    }

    function jumpToCard(index) {
        stopCarouselMotion();
        $('#carousel-track').scrollLeft = carouselCenters[index];
        paintCarousel();
    }

    // soft: al soltar, el muelle empieza flojo y se va tensando, para que la
    // tarjeta se pose en el centro en vez de salir disparada hacia él.
    function goToCard(index, soft) {
        if (!carouselCards.length) return;
        const track = $('#carousel-track');
        const i = Math.max(0, Math.min(carouselCards.length - 1, index));
        const to = carouselCenters[i];
        let pos = track.scrollLeft;
        if (Math.abs(to - pos) < 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            jumpToCard(i);
            return;
        }
        cancelAnimationFrame(carouselFrame);
        clearTimeout(settleTimer);
        carouselTarget = i;
        track.classList.add('moving');
        let last = performance.now();
        let elapsed = 0;
        const step = (now) => {
            const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
            last = now;
            elapsed += dt;
            const stiffness = soft ? 2.5 + 5.5 * Math.min(1, elapsed / 0.35) : CAROUSEL_STIFFNESS;
            const gap = pos - to;
            const pull = carouselSpeed + stiffness * gap;
            const decay = Math.exp(-stiffness * dt);
            pos = to + (gap + pull * dt) * decay;
            carouselSpeed = (carouselSpeed - stiffness * pull * dt) * decay;
            if (Math.abs(pos - to) < 0.5 && Math.abs(carouselSpeed) < 12) { jumpToCard(i); return; }
            track.scrollLeft = pos;
            paintCarousel(pos);
            carouselFrame = requestAnimationFrame(step);
        };
        carouselFrame = requestAnimationFrame(step);
    }

    // Parte del destino en curso: varias pulsaciones seguidas se suman
    function stepCarousel(dir) {
        goToCard((carouselTarget >= 0 ? carouselTarget : centeredCardIndex()) + dir);
    }

    function cardIndexAt(scroll) {
        let best = 0;
        carouselCenters.forEach((c, i) => {
            if (Math.abs(c - scroll) < Math.abs(carouselCenters[best] - scroll)) best = i;
        });
        return best;
    }

    function centeredCardIndex() {
        return cardIndexAt($('#carousel-track').scrollLeft);
    }

    // El tamaño de cada tarjeta sigue al desplazamiento, sin saltos al
    // cruzar el centro. Vale para el dedo, la rueda, las flechas y los puntos.
    function paintCarousel(scroll = $('#carousel-track').scrollLeft) {
        if (!carouselCards.length) return;
        const pitch = carouselCenters.length > 1 ? carouselCenters[1] - carouselCenters[0] : 1;
        carouselCards.forEach((card, i) => {
            const near = Math.max(0, 1 - Math.abs(carouselCenters[i] - scroll) / pitch);
            const scale = (0.9 + 0.1 * near * near * (3 - 2 * near)).toFixed(4);
            if (card.style.scale !== scale) card.style.scale = scale;
        });

        const active = cardIndexAt(scroll);
        if (active === carouselActive) return;
        carouselActive = active;
        carouselCards.forEach((c, i) => c.classList.toggle('centered', i === active));
        carouselDots.forEach((d, i) => d.classList.toggle('active', i === active));
        $('#carousel-prev').disabled = active <= 0;
        $('#carousel-next').disabled = active >= carouselCards.length - 1;
    }

    // ── OPEN CHALLENGE DETAIL ────────────────────────────────
    function openChallenge(challenge) {
        state.currentChallengeId = challenge.id;

        resetUpload();

        // Si ya hay foto en este reto se muestra como "foto actual":
        // el invitado puede reemplazarla en cualquier momento.
        const existing = state.photos[challenge.id];
        if (existing && existing.url) showCurrentPhoto(thumbUrl(existing.url));
        setSubmitLabel();

        const current = document.querySelector('.screen.active');
        const detail = screens['detail'];
        const cardEmoji = current === screens.challenges
            && document.querySelector(`.carousel-card[data-id="${challenge.id}"] .carousel-card-emoji`);
        const emojiFrom = cardEmoji && cardEmoji.getBoundingClientRect();

        if (current === detail) {
            detail.classList.remove('active');
            void detail.offsetHeight;
            detail.classList.add('active');
        } else {
            if (current) current.classList.remove('active');
            detail.classList.add('active');
        }

        $('#detail-avatar-letter').textContent = (state.username || '?').charAt(0).toUpperCase();
        $('#detail-emoji').textContent = challenge.emoji;
        $('#detail-title').textContent = challenge.title;
        $('#detail-description').textContent = challenge.description;

        const tipsContainer = $('#detail-tips');
        tipsContainer.innerHTML = challenge.tips.map(t =>
            `<span class="tip-tag">${t}</span>`
        ).join('');
        if (emojiFrom) flyEmoji(emojiFrom);
    }

    // El dibujo del reto viaja desde su tarjeta hasta la ficha
    function flyEmoji(from) {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const emoji = $('#detail-emoji');
        // offset*: posición final, sin contar la animación de la pantalla
        let x = emoji.offsetWidth / 2, y = emoji.offsetHeight / 2;
        for (let el = emoji; el && el !== screens.detail; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
        const dx = from.left + from.width / 2 - x;
        const dy = from.top + from.height / 2 - y + screens.detail.scrollTop;
        emoji.animate(
            [{ transform: `translate(${dx}px, ${dy}px) scale(${from.height / emoji.offsetHeight})` }, { transform: 'none' }],
            { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
        );
    }

    // ── FILE HANDLING ────────────────────────────────────────
    let selectedFile = null;

    function handleFileSelect() {
        const file = $('#file-input-gallery').files[0] || $('#file-input-camera').files[0];
        if (file) selectPhoto(file);
    }

    function selectPhoto(file) {
        if (!file.type.startsWith('image/')) { showToast('Solo se aceptan imágenes'); return; }
        if (file.size > 10 * 1024 * 1024) { showToast('La imagen es muy grande (máx. 10MB)'); return; }

        selectedFile = file;
        const reader = new FileReader();
        reader.onload = (e) => {
            $('#preview-img').src = e.target.result;
            $('#upload-placeholder').style.display = 'none';
            $('#upload-preview').style.display = 'block';
            $('#current-chip').hidden = true;
            $('#btn-submit').disabled = false;
        };
        reader.readAsDataURL(file);
        $('#photo-source-modal').classList.remove('active');
    }

    // Muestra la foto ya subida a este reto (modo "reemplazar")
    function showCurrentPhoto(url) {
        $('#preview-img').src = url;
        $('#upload-placeholder').style.display = 'none';
        $('#upload-preview').style.display = 'block';
        $('#current-chip').hidden = false;
        $('#btn-submit').disabled = true;
    }

    function setSubmitLabel() {
        const label = $('#btn-submit .btn-text');
        if (!label) return;
        const existing = state.photos[state.currentChallengeId];
        label.textContent = existing ? 'Reemplazar foto' : 'Enviar foto';
    }

    function resetUpload() {
        selectedFile = null;
        $('#file-input-gallery').value = '';
        $('#file-input-camera').value = '';
        $('#current-chip').hidden = true;
        $('#upload-placeholder').style.display = 'flex';
        $('#upload-preview').style.display = 'none';
        const btn = $('#btn-submit');
        btn.querySelector('.btn-text').style.display = '';
        btn.querySelector('.btn-loader').style.display = 'none';
        btn.disabled = true;
    }

    // ── UPLOAD TO CLOUDINARY ─────────────────────────────────
    async function uploadToCloudinary(file, challengeId) {
        const { cloudName, uploadPreset } = CLOUDINARY_CONFIG;
        const userKey = normalizeName(state.username);
        // Carpeta y etiquetas aisladas por evento: cada boda tiene su mundo
        const folderPath = `gymkana-boda/events/${EVENT.id}/${userKey}`;
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', uploadPreset);
        formData.append('folder', folderPath);
        formData.append('tags', `gymkana,boda,evento_${EVENT.id},${userKey},reto_${challengeId}`);
        formData.append('context', `user=${state.username}|challenge=${challengeId}|event=${EVENT.id}`);

        const response = await fetch(
            `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
            { method: 'POST', body: formData }
        );

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.error?.message || 'Error subiendo la imagen');
        }
        return response.json();
    }

    function saveLocally(file, challengeId) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
                state.photos[challengeId] = { url: reader.result, fileName: file.name, local: true };
                saveState();
                resolve({ secure_url: reader.result });
            };
            reader.readAsDataURL(file);
        });
    }

    // ── SUBMIT PHOTO ─────────────────────────────────────────
    async function submitPhoto() {
        if (!selectedFile || !state.currentChallengeId) return;
        if (IS_PREVIEW) { showToast('En la vista previa no se suben fotos'); return; }
        const btn = $('#btn-submit');
        const challenge = CHALLENGES.find(c => c.id === state.currentChallengeId);
        // ¿Es una repetición del reto? Entonces se sustituye, no se suma
        const isReplace = state.completedChallenges.includes(challenge.id);

        btn.querySelector('.btn-text').style.display = 'none';
        btn.querySelector('.btn-loader').style.display = 'inline-flex';
        btn.disabled = true;
        $('#upload-area').classList.add('is-uploading');

        try {
            let result;
            if (IS_DEMO) {
                result = await window.GincanaDemo.upload(selectedFile);
            } else if (CLOUDINARY_CONFIG.cloudName !== 'TU_CLOUD_NAME') {
                result = await uploadToCloudinary(selectedFile, challenge.id);
            } else {
                result = await saveLocally(selectedFile, state.currentChallengeId);
                showToast('Foto guardada localmente (configura Cloudinary)', 3000);
            }

            if (!isReplace) state.completedChallenges.push(challenge.id);
            state.photos[challenge.id] = { url: result.secure_url, fileName: challenge.filename };
            saveState();

            $('#upload-area').classList.remove('is-uploading');

            // Aviso "reto completado" centrado en medio de la página
            showDoneOverlay(challenge, isReplace);

            if (isReplace) {
                // Se vuelve a los retos sin avanzar: el progreso no cambia
                setTimeout(() => { renderCarousel(); navigateTo('challenges'); }, 1700);
                return;
            }

            if (state.completedChallenges.length === CHALLENGES.length) {
                // Tiempos ampliados: el aviso se desvanece (0,6 s) y la
                // siguiente pantalla entra en medio del fundido
                setTimeout(() => showCompleteScreen(), 2100);
            } else {
                const nextChallenge = CHALLENGES.find(c => !state.completedChallenges.includes(c.id));
                if (nextChallenge) {
                    setTimeout(() => openChallenge(nextChallenge), 1900);
                }
            }
        } catch (error) {
            console.error('Upload error:', error);
            $('#upload-area').classList.remove('is-uploading');
            showToast(`Error: ${error.message}`, 3000);
            btn.querySelector('.btn-text').style.display = '';
            btn.querySelector('.btn-loader').style.display = 'none';
            btn.disabled = false;
        }
    }

    // ── AVISO "RETO COMPLETADO" — en medio de la página ─────
    let doneTimer = null;

    function showDoneOverlay(challenge, replaced) {
        const ov = $('#done-overlay');
        if (!ov) { showToast(replaced ? 'Foto actualizada' : 'Reto completado', 2000, 'success'); return; }
        $('#done-title').textContent = replaced ? '¡Foto actualizada!' : '¡Reto completado!';
        // Sin emojis: solo el nombre del reto
        $('#done-sub').textContent = challenge ? challenge.title : '';
        // Reinicia la animación por si se envían dos fotos seguidas
        ov.classList.remove('active');
        void ov.offsetWidth;
        ov.classList.add('active');
        clearTimeout(doneTimer);
        doneTimer = setTimeout(() => ov.classList.remove('active'), 1650);
    }

    // ── COMPLETE SCREEN ──────────────────────────────────────
    function showCompleteScreen() {
        const total = CHALLENGES.length;
        const completed = state.completedChallenges.length;

        $('#complete-subtitle').textContent = `${state.username}, completaste todos los retos`;

        $('#complete-stats').innerHTML = `
            <div class="stat-item">
                <div class="stat-value">${completed}</div>
                <div class="stat-label">Fotos</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${total}</div>
                <div class="stat-label">Retos</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">100%</div>
                <div class="stat-label">Completado</div>
            </div>
        `;

        // Las secciones de abajo (mis fotos, fiesta, clasificación)
        // se cargan solo cuando se pide: así la pantalla entra al instante
        hideCompleteSections();
        createConfetti();
        navigateTo('complete');
    }

    function hideCompleteSections() {
        ['#complete-mine-wrap', '#party-gallery-wrap'].forEach(sel => {
            const sec = $(sel);
            if (!sec) return;
            sec.hidden = true;
            delete sec.dataset.loaded;
        });
        [['#btn-view-mine', '#complete-mine-wrap'], ['#btn-view-party', '#party-gallery-wrap']]
            .forEach(([b, s]) => {
                const btn = $(b);
                if (!btn) return;
                btn.classList.remove('active');
                btn.setAttribute('aria-expanded', 'false');
            });
    }

    // Alterna cada sección de la pantalla final y carga su contenido
    // una sola vez (carga diferida)
    // Solo una seccion a la vez: abrir "todas" cierra "mis fotos"
    // y viceversa (ademas carga diferida de cada una).
    const viewToggles = [];
    function setToggle(t, open) {
        t.sec.hidden = !open;
        t.btn.classList.toggle('active', open);
        t.btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    function bindViewToggle(btnSel, secSel, loader) {
        const btn = $(btnSel);
        const sec = $(secSel);
        if (!btn || !sec) return;
        const t = { btn, sec, loader };
        viewToggles.push(t);
        btn.addEventListener('click', () => {
            const show = sec.hidden;
            if (show) {
                if (!sec.dataset.loaded) {
                    sec.dataset.loaded = '1';
                    t.loader();
                }
                viewToggles.forEach(other => { if (other !== t) setToggle(other, false); });
            }
            setToggle(t, show);
        });
    }

    function renderCompleteGallery() {
        let idx = 0;
        const galleryHTML = CHALLENGES.map(c => {
            const photo = state.photos[c.id];
            if (!photo) return '';
            const delay = (Math.min(idx++, 12) * 0.05).toFixed(3);
            return `
                <div class="gallery-item" data-id="${c.id}" style="animation-delay:${delay}s">
                    <img src="${escapeHtml(thumbUrl(photo.url))}" alt="${escapeHtml(c.title)}" ${IMG_ATTRS}>
                    <div class="gallery-item-label">${c.title}</div>
                </div>
            `;
        }).join('');
        $('#complete-gallery').innerHTML = galleryHTML;

        // Tocar una foto propia la abre en grande (con navegación entre ellas)
        const minePhotos = CHALLENGES.filter(c => state.photos[c.id])
            .map(c => ({ url: state.photos[c.id].url, user: state.username, reto: c.id }));
        $('#complete-gallery').querySelectorAll('.gallery-item').forEach(item => {
            item.addEventListener('click', () => {
                const id = parseInt(item.dataset.id, 10);
                const photo = minePhotos.find(p => p.reto === id);
                openLightbox(photo, minePhotos);
            });
        });
    }

    // ── MODAL DE SELECCIÓN Y DESCARGA ───────────────────────
    // Muestra las fotos para verlas y elegir cuáles descargar:
    // las propias ("mine") o las de toda la fiesta ("party").
    // Siempre se pueden seleccionar todas de una vez. En la fiesta
    // hay filtro por persona para ver solo las fotos de alguien.
    let dlSource = 'mine';
    let dlSelected = new Set();
    let dlFilter = '';      // clave normalizada del filtro (vacío = todas)
    let dlBusy = false;

    function dlItems() {
        if (dlSource === 'party') {
            const all = partyPhotos.map((p, i) => {
                const who = p.user || 'Invitado';
                const slug = normalizeName(who).replace(/[^\w\s-]/g, '').replace(/\s+/g, '-') || 'invitado';
                return {
                    key: 'p' + i,
                    thumb: p.thumb || p.url,
                    full: p.url,
                    title: who,
                    user: who,
                    reto: p.reto,
                    slugKey: normalizeName(who) || 'invitado',
                    base: `Fiesta_${slug}_Reto_${p.reto != null ? p.reto : 'x'}`
                };
            });
            return dlFilter ? all.filter(it => it.slugKey === dlFilter) : all;
        }
        return CHALLENGES.filter(c => state.photos[c.id]).map(c => ({
            key: 'c' + c.id,
            thumb: state.photos[c.id].url,
            full: state.photos[c.id].url,
            title: c.title,
            user: state.username,
            reto: c.id,
            base: c.filename
        }));
    }

    function openDownloadModal(source) {
        dlSource = source;
        dlSelected = new Set();
        dlFilter = '';
        const items = dlItems();
        if (items.length === 0) {
            showToast(source === 'party' ? 'Todavía no hay fotos en la galería' : 'Todavía no has subido fotos');
            return;
        }
        // Empieza con todas seleccionadas (se pueden ir desmarcando)
        items.forEach(it => dlSelected.add(it.key));
        $('#dl-title').textContent = source === 'party' ? 'Fotos de la fiesta' : 'Mis fotos';
        $('#dl-sub').textContent = 'Toca las fotos para elegir; el icono del ojo las abre en grande';
        // Filtro por persona: solo en la fiesta y con 2+ personas
        if (source === 'party') renderPersonDropdown('dl-dd', partyPhotos, dlFilter, onDlFilterPick);
        else $('#dl-filter').hidden = true;
        $('#dl-progress').hidden = true;
        renderDlGrid();
        updateDlActions();
        $('#dl-modal').classList.add('active');
    }

    function closeDownloadModal() {
        const m = $('#dl-modal');
        if (m) m.classList.remove('active');
    }

    function renderDlGrid() {
        const grid = $('#dl-grid');
        if (!grid) return;
        const items = dlItems();
        grid.innerHTML = items.map((it, k) => `
            <figure class="dl-item ${dlSelected.has(it.key) ? 'selected' : ''}" data-key="${it.key}" style="animation-delay:${(k * 0.04).toFixed(3)}s">
                <img src="${escapeHtml(thumbUrl(it.thumb))}" alt="${escapeHtml(it.title)}" ${IMG_ATTRS}>
                <span class="dl-check" aria-hidden="true">&#10003;</span>
                <button type="button" class="dl-view" title="Ver foto" aria-label="Ver foto"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg></button>
            </figure>
        `).join('');

        grid.querySelectorAll('.dl-item').forEach(fig => {
            fig.addEventListener('click', (e) => {
                const key = fig.dataset.key;
                if (e.target.closest('.dl-view')) {
                    const visible = dlItems();
                    const i = visible.findIndex(x => x.key === key);
                    if (i >= 0) {
                        const it = visible[i];
                        openLightbox({ url: it.full, user: it.user, reto: it.reto }, visible, i);
                    }
                    return;
                }
                if (dlSelected.has(key)) dlSelected.delete(key);
                else dlSelected.add(key);
                fig.classList.toggle('selected');
                updateDlActions();
            });
        });
    }

    function updateDlActions() {
        const go = $('#dl-go');
        const all = $('#dl-select-all');
        if (!go || !all) return;
        const items = dlItems();
        // Solo cuentan las fotos visibles (respetando el filtro activo)
        const n = items.filter(it => dlSelected.has(it.key)).length;
        const icon = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
        go.innerHTML = n === 0 ? 'Elige alguna foto' : `${icon} Descargar (${n})`;
        go.disabled = n === 0 || dlBusy;
        all.textContent = (items.length > 0 && n === items.length) ? 'No seleccionar ninguna' : 'Seleccionar todas';
        all.disabled = dlBusy;
    }

    // ── DESCARGA ─────────────────────────────────────────────
    // Cloudinary no respeta el atributo `download` con URL de otro
    // dominio (abría pestañas o lo bloqueaba el navegador), así que
    // traemos cada foto como blob y la entregamos como archivo:
    // en el móvil se abre el compartir del sistema (guardar/abrir)
    // y en el ordenador se descarga. Cada imagen se valida antes.
    async function fetchPhotoBlob(url) {
        if (url.indexOf('data:') === 0) {
            return await (await fetch(url)).blob();
        }
        const r = await fetch(url, { mode: 'cors' });
        if (!r.ok) throw new Error('No se pudo descargar una foto');
        const blob = await r.blob();
        const type = blob.type || '';
        if (type && type.indexOf('image/') !== 0 && type.indexOf('application/octet-stream') === -1) {
            throw new Error('Una foto no se pudo leer correctamente');
        }
        return blob;
    }

    function extFrom(blob, url) {
        const m = String(url || '').split('?')[0].match(/\.(png|jpe?g|webp|gif)$/i);
        if (m) return m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
        const t = (blob.type || '').split('/')[1] || '';
        if (t === 'jpeg') return 'jpg';
        if (['png', 'webp', 'gif', 'avif'].indexOf(t) !== -1) return t;
        return 'jpg';
    }

    // Entrega el archivo al usuario. En el móvil primero intenta el
    // compartir del sistema (Guardar en Fotos/Archivos o abrirlo) y,
    // si no existe, hace la descarga normal sin caducar el blob.
    async function deliverFile(blob, filename) {
        try {
            const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file], title: filename });
                return;
            }
        } catch (e) {
            if (e && e.name === 'AbortError') throw e; // cancelado por el usuario
            // Otro fallo del compartir → se intenta la descarga normal
        }
        const a = document.createElement('a');
        const url = URL.createObjectURL(blob);
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }

    async function downloadSelected() {
        if (dlBusy) return;
        const items = dlItems().filter(it => dlSelected.has(it.key));
        if (items.length === 0) { showToast('Toca primero las fotos que quieras descargar'); return; }

        dlBusy = true;
        const progress = $('#dl-progress');
        const progressText = $('#dl-progress-text');
        progress.hidden = false;
        updateDlActions();

        try {
            if (items.length === 1) {
                // Una sola foto: se entrega tal cual, sin ZIP
                progressText.textContent = 'Preparando foto…';
                const it = items[0];
                const blob = await fetchPhotoBlob(it.full);
                await deliverFile(blob, `${it.base}.${extFrom(blob, it.full)}`);
            } else {
                if (!window.JSZip) throw new Error('No se pudo cargar la librería del ZIP');
                const zip = new JSZip();
                const used = {};
                for (let i = 0; i < items.length; i++) {
                    const it = items[i];
                    progressText.textContent = `Preparando ${i + 1}/${items.length}…`;
                    const blob = await fetchPhotoBlob(it.full);
                    let base = it.base;
                    if (used[base]) { used[base]++; base = `${base}_${used[base]}`; } else { used[base] = 1; }
                    zip.file(`${base}.${extFrom(blob, it.full)}`, blob);
                }
                progressText.textContent = 'Creando el ZIP…';
                const out = await zip.generateAsync({ type: 'blob' });
                await deliverFile(out, 'gincana-fotografica.zip');
            }
            closeDownloadModal();
            showToast('Descarga iniciada ✓', 3000, 'success');
        } catch (e) {
            if (e && e.name === 'AbortError') {
                showToast('Descarga cancelada', 2500);
            } else {
                console.error('Download error:', e);
                showToast(`Error al descargar: ${e.message}`, 4000);
            }
        } finally {
            dlBusy = false;
            progress.hidden = true;
            updateDlActions();
        }
    }

    // ── GALERÍA DE LA FIESTA ─────────────────────────────────
    let partyPhotos = [];
    let partyPage = 1;
    let partyFilter = '';   // clave normalizada del filtro (vacío = todas)
    const PARTY_PAGE_SIZE = 12;

    // Opciones del desplegable «Ver fotos de…»: personas ordenadas
    // por número de fotos (la que más sube, primero)
    function userOptions(photos) {
        const map = new Map();
        (photos || []).forEach(p => {
            const raw = String((p && p.user) || '').trim();
            const key = normalizeName(raw) || 'invitado';
            const entry = map.get(key) || { key, label: raw || 'Invitado', count: 0 };
            entry.count++;
            if (raw) entry.label = raw;   // se queda el nombre original
            map.set(key, entry);
        });
        return [...map.values()].sort((a, b) => b.count - a.count);
    }

    // Desplegable de personas (diseño propio, adaptado a la web):
    // botón con la selección actual y menú con avatar, nombre y contador.
    function renderPersonDropdown(ddId, photos, currentValue, onSelect) {
        const dd = document.getElementById(ddId);
        if (!dd) return;
        const filterWrap = dd.closest('.gallery-filter');
        const opts = userOptions(photos);
        // Solo se muestra si hay varias personas que filtrar
        if (filterWrap) filterWrap.hidden = opts.length < 2;
        if (opts.length < 2) return;

        const btn = dd.querySelector('.person-dd-btn');
        const menu = dd.querySelector('.person-dd-menu');
        const valueEl = dd.querySelector('.person-dd-value');

        const all = [{ key: '', label: 'Todas las personas', count: photos.length }].concat(opts);
        menu.innerHTML = all.map(o => `
            <button type="button" class="person-dd-item${o.key === currentValue ? ' active' : ''}" data-key="${escapeHtml(o.key)}" role="option" aria-selected="${o.key === currentValue}">
                <span class="person-dd-avatar">${escapeHtml(((o.label || '?').trim().charAt(0) || '?').toUpperCase())}</span>
                <span class="person-dd-name">${escapeHtml(o.label)}</span>
                <span class="person-dd-count">${o.count}</span>
            </button>
        `).join('');

        const current = all.find(o => o.key === currentValue) || all[0];
        valueEl.textContent = current.label;

        // Toggle del menú (registrado una sola vez)
        if (!btn.dataset.bound) {
            btn.dataset.bound = '1';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const open = dd.classList.toggle('open');
                btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
        }

        menu.querySelectorAll('.person-dd-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                dd.classList.remove('open');
                btn.setAttribute('aria-expanded', 'false');
                onSelect(item.dataset.key || '');
            });
        });
    }

    function onPartyFilterPick(key) {
        partyFilter = key;
        partyPage = 1;
        renderPartyPage();
        renderPersonDropdown('party-dd', partyPhotos, partyFilter, onPartyFilterPick);
    }

    function onDlFilterPick(key) {
        dlFilter = key;
        const items = dlItems();
        // Al cambiar de persona se empieza con todo lo visible seleccionado
        dlSelected = new Set(items.map(it => it.key));
        renderDlGrid();
        updateDlActions();
        renderPersonDropdown('dl-dd', partyPhotos, dlFilter, onDlFilterPick);
    }

    async function loadPartyGallery(force) {
        const wrap = $('#party-gallery-wrap');
        const grid = $('#party-gallery');
        const pager = $('#party-pager');
        if (!wrap || !grid) return;
        wrap.hidden = false;

        // Si ya hay fotos en memoria se pintan al instante y, mientras
        // tanto, se refresca en segundo plano (mucho más fluido)
        const hasCache = partyPhotos.length > 0;
        if (hasCache) {
            renderPersonDropdown('party-dd', partyPhotos, partyFilter, onPartyFilterPick);
            renderPartyPage();
        } else {
            grid.innerHTML = siluetas(12, 'silueta-foto');
            if (pager) pager.innerHTML = '';
        }

        try {
            const res = await api(apiUrl('/api/gallery'));
            if (!res.ok) throw new Error('Error cargando la galería');
            const photos = await res.json();
            if (!Array.isArray(photos)) throw new Error('Respuesta no válida');
            photos.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
            partyPhotos = photos;
            if (!hasCache) {
                partyPage = 1;
                partyFilter = '';
            }
            renderPersonDropdown('party-dd', partyPhotos, partyFilter, onPartyFilterPick);

            if (partyPhotos.length === 0) {
                grid.innerHTML = '<p class="party-empty">Todavía no hay fotos en la galería.</p>';
                if (pager) pager.innerHTML = '';
                return;
            }
            renderPartyPage();
            if (force && hasCache) showToast('Galería actualizada', 2000, 'success');
        } catch (e) {
            if (!hasCache) {
                grid.innerHTML = '<p class="party-empty">No se pudo cargar la galería. Pulsa «Actualizar».</p>';
            } else {
                showToast('No se pudo actualizar la galería', 3000);
            }
        }
    }

    function renderPartyPage() {
        const grid = $('#party-gallery');
        const pager = $('#party-pager');
        if (!grid) return;

        // Fotos visibles: con el filtro por persona si hay uno activo
        const list = partyFilter
            ? partyPhotos.filter(p => (normalizeName(p.user) || 'invitado') === partyFilter)
            : partyPhotos;

        const pages = Math.max(1, Math.ceil(list.length / PARTY_PAGE_SIZE));
        if (partyPage > pages) partyPage = pages;
        if (partyPage < 1) partyPage = 1;

        if (list.length === 0) {
            grid.innerHTML = '<p class="party-empty">No hay fotos de esa persona.</p>';
            if (pager) pager.innerHTML = '';
            return;
        }

        const start = (partyPage - 1) * PARTY_PAGE_SIZE;
        const slice = list.slice(start, start + PARTY_PAGE_SIZE);

        grid.innerHTML = slice.map((p, k) => {
            const who = p.user ? escapeHtml(p.user) : 'Invitado';
            // Índice dentro de partyPhotos para el lightbox
            const i = partyPhotos.indexOf(p);
            return `
                <figure class="party-photo" data-i="${i}" style="animation-delay:${(k * 0.045).toFixed(3)}s">
                    <img src="${escapeHtml(thumbUrl(p.thumb || p.url))}" alt="${who}" ${IMG_ATTRS}>
                    <figcaption class="party-badge">${who}</figcaption>
                </figure>
            `;
        }).join('');

        grid.querySelectorAll('.party-photo').forEach(fig => {
            fig.addEventListener('click', () => {
                const photo = partyPhotos[parseInt(fig.dataset.i, 10)];
                openLightbox(photo, list);
            });
        });

        if (pager) {
            pager.innerHTML = pages > 1 ? `
                <button class="pager-btn" id="pager-prev" aria-label="Página anterior" ${partyPage === 1 ? 'disabled' : ''}>&lsaquo;</button>
                <span class="pager-info">${partyPage} / ${pages}</span>
                <button class="pager-btn" id="pager-next" aria-label="Página siguiente" ${partyPage === pages ? 'disabled' : ''}>&rsaquo;</button>
            ` : '';
            const prev = document.getElementById('pager-prev');
            const next = document.getElementById('pager-next');
            if (prev) prev.addEventListener('click', () => { partyPage--; renderPartyPage(); });
            if (next) next.addEventListener('click', () => { partyPage++; renderPartyPage(); });
        }
    }

    // Lightbox con navegación: se le pasa la foto y la lista completa
    // (fotos visibles) para moverse con los botones, el teclado o el swipe
    let lbPhotos = [];
    let lbIndex = -1;

    // ── ZOOM DEL LIGHTBOX (estado compartido) ──────────────
    const zoom = { scale: 1, x: 0, y: 0 };
    const ZOOM_MAX = 4;

    function applyZoom(ease) {
        const img = $('#lightbox-img');
        const box = $('#photo-lightbox');
        if (!img) return;
        img.classList.toggle('zoom-ease', !!ease);
        img.style.transform = `translate3d(${zoom.x}px, ${zoom.y}px, 0) scale(${zoom.scale})`;
        if (box) box.classList.toggle('is-zoomed', zoom.scale > 1.02);
        if (ease) setTimeout(() => img.classList.remove('zoom-ease'), 240);
    }

    function resetZoom(ease) {
        zoom.scale = 1;
        zoom.x = 0;
        zoom.y = 0;
        applyZoom(ease);
    }

    // La foto ampliada no puede arrastrarse fuera del encuadre
    function clampPan() {
        const img = $('#lightbox-img');
        if (!img || zoom.scale <= 1) { zoom.x = 0; zoom.y = 0; return; }
        const maxX = Math.max(0, (img.offsetWidth * zoom.scale - img.offsetWidth) / 2);
        const maxY = Math.max(0, (img.offsetHeight * zoom.scale - img.offsetHeight) / 2);
        zoom.x = Math.min(maxX, Math.max(-maxX, zoom.x));
        zoom.y = Math.min(maxY, Math.max(-maxY, zoom.y));
    }

    // Amplía alrededor del punto (cx, cy) para que ese punto no se mueva
    function setZoom(next, cx, cy) {
        const box = $('#photo-lightbox');
        if (!box) return;
        const r = box.getBoundingClientRect();
        const s0 = zoom.scale;
        const s1 = Math.min(ZOOM_MAX, Math.max(1, next));
        if (s1 === s0) return;
        if (cx != null) {
            const ux = (cx - (r.left + r.width / 2) - zoom.x) / s0;
            const uy = (cy - (r.top + r.height / 2) - zoom.y) / s0;
            zoom.x += (s0 - s1) * ux;
            zoom.y += (s0 - s1) * uy;
        }
        if (s1 <= 1) { zoom.x = 0; zoom.y = 0; }
        zoom.scale = s1;
        clampPan();
        applyZoom(Math.abs(s1 - s0) > 0.5);
    }

    function openLightbox(photo, list, index) {
        if (!photo) return;
        if (Array.isArray(list) && list.length > 0) {
            lbPhotos = list;
            let i = (typeof index === 'number' && index >= 0) ? index : list.indexOf(photo);
            if (i < 0) i = list.findIndex(p => p && (p.url === photo.url || p.full === photo.url));
            lbIndex = i >= 0 ? i : 0;
        } else {
            lbPhotos = [photo];
            lbIndex = 0;
        }
        showLightboxPhoto();
        $('#photo-lightbox').classList.add('active');
        growFromThumb();
    }

    // Miniatura pulsada: de ella sale la foto grande
    let pressedThumb = null;
    document.addEventListener('click', (e) => {
        pressedThumb = e.target.closest('.party-photo, .gallery-item, .dl-item');
    }, true);

    function whenLightboxReady(run) {
        const img = $('#lightbox-img');
        const src = img.src;
        if (sinMovimiento()) return;
        img.decode().then(() => { if (img.src === src) run(img); }, () => {});
    }

    function growFromThumb() {
        if (!pressedThumb) return;
        const from = pressedThumb.getBoundingClientRect();
        pressedThumb = null;
        whenLightboxReady((img) => {
            const w = img.offsetWidth, h = img.offsetHeight;
            const to = { x: img.offsetLeft + w / 2, y: img.offsetTop + h / 2 };
            // La miniatura es cuadrada: se recorta la foto a ese cuadrado y se abre
            const side = Math.min(w, h);
            const cut = `inset(${(h - side) / 2}px ${(w - side) / 2}px round 24px)`;
            img.animate([
                { translate: `${from.left + from.width / 2 - to.x}px ${from.top + from.height / 2 - to.y}px`, scale: from.width / side, clipPath: cut },
                { translate: '0 0', scale: 1, clipPath: 'inset(0 round 12px)' }
            ], { duration: 460, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
        });
    }

    function showLightboxPhoto() {
        const photo = lbPhotos[lbIndex];
        if (!photo) return;
        resetZoom(false);
        const src = photo.url || photo.full;
        const challenge = CHALLENGES.find(c => c.id === photo.reto);
        const parts = [];
        if (photo.user) parts.push(`Subida por ${photo.user}`);
        if (challenge) parts.push(`Reto: ${challenge.title}`);
        $('#lightbox-img').src = src;
        $('#lightbox-caption').textContent = parts.join(' · ');

        const multi = lbPhotos.length > 1;
        const count = $('#lightbox-count');
        count.hidden = !multi;
        if (multi) count.textContent = `${lbIndex + 1} / ${lbPhotos.length}`;
        $('#lightbox-prev').hidden = !multi;
        $('#lightbox-next').hidden = !multi;
    }

    function navLightbox(dir) {
        if (lbPhotos.length < 2) return;
        lbIndex = (lbIndex + dir + lbPhotos.length) % lbPhotos.length;
        showLightboxPhoto();
        whenLightboxReady((img) => img.animate(
            [{ opacity: 0, translate: `${dir * 60}px 0` }, { opacity: 1, translate: '0 0' }],
            { duration: 320, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
        ));
    }

    function closeLightbox() {
        const box = $('#photo-lightbox');
        if (box) box.classList.remove('active');
        resetZoom(false);
        lbPhotos = [];
        lbIndex = -1;
    }

    // ── CLASIFICACIÓN ────────────────────────────────────────
    // Orden: más retos primero; a igualdad, quien lo alcanzó antes
    // (su última foto más antigua) — es decir, quien va ganando.
    function buildRanking(users, photos) {
        const map = new Map();
        const entry = (name, registered) => {
            const k = normalizeName(name);
            if (!k) return null;
            let e = map.get(k);
            if (!e) {
                e = { name: String(name), progress: 0, last: '', registered: registered || '', done: new Set() };
                map.set(k, e);
            }
            return e;
        };
        users.forEach(u => entry(u && u.name, u && u.registered));
        photos.forEach(p => {
            const e = entry(p && p.user);
            if (!e) return;
            // Cuenta retos DISTINTOS: repetir la foto de un reto
            // (o subirlas varias veces) no suma progreso.
            const rid = p && p.reto != null && p.reto !== '' ? String(p.reto) : null;
            if (rid !== null && e.done.has(rid)) return;
            if (rid !== null) e.done.add(rid);
            e.progress++;
            const created = p.createdAt || '';
            if (created > e.last) e.last = created;
        });

        const arr = [...map.values()];
        arr.forEach(e => {
            e.progress = Math.min(CHALLENGES.length, e.progress);
            delete e.done;
        });
        arr.sort((a, b) => {
            if (b.progress !== a.progress) return b.progress - a.progress;
            if (a.last && b.last && a.last !== b.last) return a.last < b.last ? -1 : 1;
            return String(a.registered).localeCompare(String(b.registered));
        });
        return arr;
    }

    // La clasificación se pagina (en el overlay y en la pantalla
    // final) y cada fila es pulsable: abre el perfil con las fotos
    // que ha subido esa persona.
    let lbList = null;
    let lbPage = 1;
    const LB_PAGE_SIZE = 8;

    async function loadLeaderboard() {
        // Sin datos en memoria se muestra la carga una sola vez; con
        // datos ya cargados se pinta al instante para no parpadear.
        const cached = !!lbList;
        renderLeaderboard(!cached, false, false);
        try {
            // La lista de invitados es privada: participan quienes ya han
            // subido alguna foto y quien está usando este dispositivo
            const gRes = await api(apiUrl('/api/gallery'));
            const photos = gRes.ok ? await gRes.json() : [];
            lbList = buildRanking(
                state.username ? [{ name: state.username }] : [],
                Array.isArray(photos) ? photos : []
            );
            // Siempre se arranca en el Top 1: el salto a tu puesto se
            // hace con el botón «Ir a mi posición».
            lbPage = 1;
            renderLeaderboard(false, false, !cached);
        } catch (e) {
            renderLeaderboard(false, true, false);
        }
    }

    function renderLeaderboard(loading, error, animate) {
        const list = lbList;
        const mine = state.username ? normalizeName(state.username) : '';
        let html = '';
        let subtitle = 'Quién va primero en la gincana';
        let pagerHtml = '';
        let jumpHtml = '';
        let myRank = 0;
        let myPage = 1;

        if (loading) {
            html = siluetas(6, 'silueta-fila');
        } else if (error) {
            html = '<p class="lb-empty">No se pudo cargar la clasificación.</p>';
        } else if (!list || list.length === 0) {
            html = '<p class="lb-empty">Todavía no hay participantes.</p>';
        } else {
            const pages = Math.max(1, Math.ceil(list.length / LB_PAGE_SIZE));
            if (lbPage > pages) lbPage = pages;
            if (lbPage < 1) lbPage = 1;
            const start = (lbPage - 1) * LB_PAGE_SIZE;

            list.forEach((e, i) => { if (mine && normalizeName(e.name) === mine) myRank = i + 1; });
            myPage = myRank ? Math.floor((myRank - 1) / LB_PAGE_SIZE) + 1 : 1;

            html = list.slice(start, start + LB_PAGE_SIZE).map((e, k) => {
                const i = start + k;
                const isMe = mine && normalizeName(e.name) === mine;
                const posCls = i < 3 ? ' pos-' + (i + 1) : '';
                const pct = Math.round((e.progress / CHALLENGES.length) * 100);
                const done = e.progress >= CHALLENGES.length;
                return `
                    <div class="lb-row ${isMe ? 'me' : ''}" data-name="${escapeHtml(e.name)}" role="button" tabindex="0" title="Ver el perfil de ${escapeHtml(e.name)}">
                        <span class="lb-pos${posCls}">${i + 1}</span>
                        <span class="lb-name">${escapeHtml(e.name)}${isMe ? '<span class="lb-you">TÚ</span>' : ''}</span>
                        <span class="lb-prog">${e.progress}/${CHALLENGES.length}${done ? ' · ✓' : ''}</span>
                        <span class="lb-bar"><i style="width:${pct}%"></i></span>
                    </div>
                `;
            }).join('');

            if (pages > 1) {
                pagerHtml = `
                    <button class="pager-btn" data-dir="prev" aria-label="Página anterior" ${lbPage === 1 ? 'disabled' : ''}>&lsaquo;</button>
                    <span class="pager-info">${lbPage} / ${pages}</span>
                    <button class="pager-btn" data-dir="next" aria-label="Página siguiente" ${lbPage === pages ? 'disabled' : ''}>&rsaquo;</button>
                `;
            }

            // Acceso directo a tu puesto (la vista por defecto es el Top 1)
            jumpHtml = myRank ? `
                <button type="button" class="lb-jump${lbPage === myPage ? ' is-here' : ''}" data-jump="me">
                    ${lbPage === myPage ? '★ Estás en tu puesto' : 'Ir a mi posición · ' + myRank + 'º'}
                </button>` : '';

            subtitle = (mine && myRank)
                ? `Tu puesto: ${myRank}º de ${list.length} · ${list.length} participantes`
                : (mine
                    ? `${list.length} participantes · tú todavía sin fotos`
                    : `${list.length} participantes`);
        }

        ['lb-list-overlay', 'lb-list-complete'].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.innerHTML = html
                + (pagerHtml ? `<div class="party-pager lb-pager">${pagerHtml}</div>` : '')
                + jumpHtml;

            // Entrada de las filas: una sola vez y con fundido suave
            if (animate && !loading && !error) {
                el.classList.remove('lb-animate');
                void el.offsetWidth;
                el.classList.add('lb-animate');
                clearTimeout(el._lbAnimT);
                el._lbAnimT = setTimeout(() => el.classList.remove('lb-animate'), 900);
            }

            // Paginación de la clasificación
            el.querySelectorAll('.lb-pager .pager-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    lbPage += btn.dataset.dir === 'next' ? 1 : -1;
                    renderLeaderboard(false, false, true);
                });
            });

            // «Ir a mi posición»: salta a la página con tu fila y la centra
            const jump = el.querySelector('.lb-jump[data-jump="me"]');
            if (jump) jump.addEventListener('click', () => {
                lbPage = myPage;
                renderLeaderboard(false, false, true);
                requestAnimationFrame(() => {
                    const row = el.querySelector('.lb-row.me');
                    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                });
            });

            // Tocar una fila abre el perfil de esa persona
            el.querySelectorAll('.lb-row[data-name]').forEach(row => {
                const open = () => openProfile(row.dataset.name);
                row.addEventListener('click', open);
                row.addEventListener('keydown', (ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); }
                });
            });
        });
        ['lb-sub-overlay', 'lb-sub-complete'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = subtitle;
        });
    }

    function openLeaderboard() {
        const ov = $('#leaderboard-overlay');
        if (!ov) return;
        // La vista por defecto es el Top 1: el panel se reinicia arriba
        const panel = ov.querySelector('.leaderboard-panel');
        if (panel) panel.scrollTop = 0;
        ov.classList.add('active');
        loadLeaderboard();
    }

    function closeLeaderboard() {
        const ov = $('#leaderboard-overlay');
        if (ov) ov.classList.remove('active');
    }

    // ── PERFIL DE PARTICIPANTE ───────────────────────────────
    // Se abre tocando una fila de la clasificación: muestra sus
    // datos y todas las fotos que ha subido (toca una → grande)
    async function openProfile(name) {
        const modal = $('#profile-modal');
        if (!modal) return;
        const key = normalizeName(name);
        const photosBox = $('#profile-photos');
        // Acciones propias (descargar, clasificacion, salir) solo en mi perfil
        const isMe = !!state.username && key === normalizeName(state.username);
        const acts = $('#profile-actions');
        if (acts) acts.hidden = !isMe;
        const sumBtn = $('#profile-summary');
        if (sumBtn) sumBtn.hidden = !(isMe && state.completedChallenges.length >= CHALLENGES.length);

        $('#profile-name').textContent = name;
        $('#profile-avatar').textContent = (String(name).trim().charAt(0) || '?').toUpperCase();
        $('#profile-meta').textContent = 'Cargando…';
        $('#profile-bar-fill').style.width = '0%';
        $('#profile-photos-title').textContent = `Fotos de ${name}`;
        photosBox.innerHTML = siluetas(6, 'silueta-foto');
        modal.classList.add('active');

        try {
            // Reutiliza la galería ya cargada; si no, la trae ahora
            let photos = partyPhotos;
            if (!photos || photos.length === 0) {
                const res = await api(apiUrl('/api/gallery'));
                const data = res.ok ? await res.json() : [];
                photos = Array.isArray(data) ? data : [];
                partyPhotos = photos;
            }
            const mine = photos.filter(p => (normalizeName(p.user) || 'invitado') === key);

            const entry = lbList ? lbList.find(e => normalizeName(e.name) === key) : null;
            const progress = entry ? entry.progress : null;
            $('#profile-meta').textContent = (progress != null
                ? `${mine.length} ${mine.length === 1 ? 'foto subida' : 'fotos subidas'} · ${progress}/${CHALLENGES.length} retos`
                : `${mine.length} ${mine.length === 1 ? 'foto subida' : 'fotos subidas'}`);
            // Sin dato de progreso, mejor sin barra que con una a cero
            $('#profile-bar-fill').parentElement.hidden = progress == null;
            $('#profile-bar-fill').style.width =
                (progress != null ? Math.round((progress / CHALLENGES.length) * 100) : 0) + '%';

            if (mine.length === 0) {
                photosBox.innerHTML = '<p class="lb-empty">Todavía no ha subido fotos.</p>';
                return;
            }
            photosBox.innerHTML = mine.map((p, k) => {
                const i = partyPhotos.indexOf(p);
                const ch = p.reto != null ? CHALLENGES.find(c => c.id === p.reto) : null;
                return `
                    <figure class="party-photo" data-i="${i}" style="animation-delay:${(k * 0.045).toFixed(3)}s">
                        <img src="${escapeHtml(thumbUrl(p.thumb || p.url))}" alt="${escapeHtml(ch ? ch.title : 'Foto')}" ${IMG_ATTRS}>
                        <figcaption class="party-badge">${ch ? escapeHtml(ch.title) : 'Foto'}</figcaption>
                    </figure>
                `;
            }).join('');
            photosBox.querySelectorAll('.party-photo').forEach(fig => {
                fig.addEventListener('click', () => {
                    const photo = partyPhotos[parseInt(fig.dataset.i, 10)];
                    openLightbox(photo, mine);
                });
            });
        } catch (e) {
            photosBox.innerHTML = '<p class="lb-empty">No se pudieron cargar las fotos.</p>';
        }
    }

    function closeProfile() {
        const m = $('#profile-modal');
        if (m) m.classList.remove('active');
    }

    // ── CONFETTI ─────────────────────────────────────────────
    function createConfetti() {
        const container = $('#confetti-container');
        container.innerHTML = '';
        const colors = ['#b8956a', '#ffffff', '#f7bcd2', '#f4c2c2', '#d4c5f9'];

        for (let i = 0; i < 50; i++) {
            const piece = document.createElement('div');
            piece.className = 'confetti-piece';
            piece.style.left = Math.random() * 100 + '%';
            piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            piece.style.animationDuration = (Math.random() * 2 + 2) + 's';
            piece.style.animationDelay = Math.random() * 1.5 + 's';
            piece.style.width = (Math.random() * 6 + 4) + 'px';
            piece.style.height = (Math.random() * 6 + 4) + 'px';
            piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
            container.appendChild(piece);
        }
        setTimeout(() => { container.innerHTML = ''; }, 5000);
    }

    // ── TOAST ────────────────────────────────────────────────
    let toastTimer = null;

    function showToast(message, duration = 2500, type = '') {
        const toast = $('#toast');
        toast.textContent = message;
        toast.className = 'toast' + (type ? ' ' + type : '');
        clearTimeout(toastTimer);
        requestAnimationFrame(() => toast.classList.add('show'));
        toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
    }

    // Se resuelve cuando la tipografía de la boda está lista
    let headingFont = Promise.resolve();

    // ── EVENT CONFIG ─────────────────────────────────────────
    async function loadEventConfig() {
        try {
            const res = await api(apiUrl('/api/config'));
            if (!res.ok) return; // sin config → usa defaults hardcoded
            const cfg = await res.json();
            applyEventConfig(cfg);
        } catch (e) { /* red caída o KV sin configurar → la app funciona con defaults */ }
    }

    function applyEventConfig(cfg) {
        if (!cfg) return;

        // Reemplazar retos si la configuración los define
        if (Array.isArray(cfg.challenges) && cfg.challenges.length > 0) {
            CHALLENGES = cfg.challenges.map((c, i) => ({
                id: c.id || i + 1,
                emoji: c.emoji || '📸',
                title: c.title || '',
                description: c.description || '',
                tips: Array.isArray(c.tips) ? c.tips : [],
                filename: c.filename || ('Reto_' + String(i + 1).padStart(2, '0'))
            }));
        }

        // Color accent
        const accent = cfg.accentColor;
        if (accent) {
            document.documentElement.style.setProperty('--accent', accent);
            // Derivar variables relacionadas
            const r = parseInt(accent.slice(1,3),16);
            const g = parseInt(accent.slice(3,5),16);
            const b = parseInt(accent.slice(5,7),16);
            document.documentElement.style.setProperty('--accent-glow', `rgba(${r},${g},${b},0.25)`);
            document.documentElement.style.setProperty('--accent-soft', `rgba(${r},${g},${b},0.12)`);
            document.documentElement.style.setProperty('--accent-dark', `rgb(${Math.max(0,r-30)},${Math.max(0,g-30)},${Math.max(0,b-30)})`);
        }

        // Bloques a juego con el fondo; sin ellos, los de siempre
        const blocks = Array.isArray(cfg.blockColors) ? cfg.blockColors : [];
        [0, 1].forEach(i => {
            const name = `--bloque-${i + 1}`;
            if (/^#[0-9a-f]{6}$/i.test(blocks[i] || '')) document.documentElement.style.setProperty(name, blocks[i]);
            else document.documentElement.style.removeProperty(name);
        });

        // Tipografía del título
        const font = cfg.fontHeading;
        if (font) {
            document.documentElement.style.setProperty('--font-display', `'${font}', serif`);
            if (font !== 'Bodoni Moda' && !document.querySelector(`link[data-font="${CSS.escape(font)}"]`)) {
                const link = document.createElement('link');
                link.dataset.font = font;
                headingFont = new Promise(done => {
                    link.onload = () => document.fonts.load(`600 1em '${font}'`).then(done, done);
                    link.onerror = done;
                });
                link.rel = 'stylesheet';
                link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font)}:wght@400;500;600&display=swap`;
                document.head.appendChild(link);
            }
        }

        // Fondo
        const bgEl = document.getElementById('app-bg');
        if (bgEl) {
            const image = cfg.bgImage || `/${/^fondo\d+$/.test(cfg.bgPreset) ? cfg.bgPreset : 'fondo2'}.jpg`;
            const tint = /^#[0-9a-f]{6}$/i.test(cfg.bgColor || '') ? cfg.bgColor : '';
            bgEl.style.setProperty('--fondo', `url("${new URL(image, location.origin).href}")`);
            bgEl.style.setProperty('--tinte', tint || 'transparent');
            bgEl.classList.toggle('tenido', !!tint);
        }

        // Mensaje de bienvenida
        const welcomeEl = document.getElementById('welcome-subtitle') || document.querySelector('.welcome-subtitle');
        if (welcomeEl && cfg.welcomeMessage) welcomeEl.textContent = cfg.welcomeMessage;

        // Título del evento
        if (cfg.names) {
            document.title = cfg.names + ' · Gincana Fotográfica';
            const titleEl = document.getElementById('event-title') || document.querySelector('.event-title');
            if (titleEl) titleEl.textContent = cfg.names;
        }
    }

    // ── PREVIEW postMessage (admin split-pane) ───────────────
    let previewChallenges = '';
    window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || !IS_PREVIEW) return;
        if (!e.data || e.data.type !== 'PREVIEW_CONFIG') return;
        const cfg = e.data.config;
        const centered = CHALLENGES[centeredCardIndex()];
        applyEventConfig(cfg);
        // Se enseña la pantalla a la que afecta la pestaña abierta en el editor
        navigateTo(cfg.screen);
        if (!state.username) state.username = 'Invitado';
        // Al mover un color llegan muchos avisos por segundo: las tarjetas solo
        // se repintan si han cambiado los retos
        const challenges = JSON.stringify(cfg.challenges);
        if (challenges === previewChallenges) return;
        previewChallenges = challenges;
        reorderCards(() => renderCarousel(cfg.focusId || (centered && centered.id)));
    });

    // ── BOOT ─────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', async function () {
        // Se espera a la boda (con su tipografía) para enseñar ya la pantalla
        // definitiva. Si la red tarda, se entra y los cambios llegan después.
        const pause = (ms) => new Promise(done => setTimeout(done, ms));
        let entered = false;
        const config = loadEventConfig().then(() => {
            if (entered && document.querySelector('#screen-challenges.active')) renderCarousel();
        });
        await Promise.race([config.then(() => Promise.race([headingFont, pause(700)])), pause(5000)]);
        entered = true;
        document.documentElement.classList.remove('cargando');
        init();
    });
})();
