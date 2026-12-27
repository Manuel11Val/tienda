// Sincronización offline y Google Sheets (inventario y ventas)
let colaSync = JSON.parse(localStorage.getItem('bodega_cola_sync')) || [];
let isProcesandoCola = false;

function actualizarIndicadorCola() {
    const badge = document.getElementById('badge-cola');
    const count = document.getElementById('badge-cola-count');
    if (!badge || !count) return;

    if (colaSync.length > 0) {
        count.innerText = `${colaSync.length} pend.`;
        badge.classList.remove('hidden');
        badge.classList.add('flex');
    } else {
        badge.classList.add('hidden');
        badge.classList.remove('flex');
    }
}

async function enviarSheets(payload) {
    const operacion = {
        id: Date.now() + Math.random().toString(36).substr(2, 6),
        payload: payload,
        intentos: 0
    };
    colaSync.push(operacion);
    localStorage.setItem('bodega_cola_sync', JSON.stringify(colaSync));
    actualizarIndicadorCola();
    procesarColaSync();
}

async function procesarColaSync() {
    if (isProcesandoCola || colaSync.length === 0) return;
    if (navigator.onLine === false) return;

    isProcesandoCola = true;
    let sincronizados = 0;

    while (colaSync.length > 0) {
        const item = colaSync[0];
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000);

            await fetch(API_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(item.payload),
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            colaSync.shift();
            localStorage.setItem('bodega_cola_sync', JSON.stringify(colaSync));
            actualizarIndicadorCola();
            sincronizados++;
        } catch (error) {
            item.intentos = (item.intentos || 0) + 1;
            localStorage.setItem('bodega_cola_sync', JSON.stringify(colaSync));
            break;
        }
    }

    isProcesandoCola = false;
    actualizarIndicadorCola();
    if (sincronizados > 0 && colaSync.length === 0) {
        mostrarToast(`Sincronizado en Sheets (${sincronizados})`, "fa-cloud-arrow-up", "text-emerald-700");
    }
}

window.addEventListener('online', () => {
    mostrarToast("Conexión restablecida", "fa-wifi", "text-emerald-600");
    procesarColaSync();
    cargarInventarioDesdeSheets();
    cargarVentasDesdeSheets();
});

function coincideBusquedaFlexible(item, textoBusqueda) {
    if (!textoBusqueda) return true;
    const terminos = normalizarTexto(textoBusqueda).split(/\s+/).filter(Boolean);
    if (terminos.length === 0) return true;
    const cuerpo = normalizarTexto(`${item.codigo || ''} ${item.nombre || ''} ${item.categoria || ''}`);
    return terminos.every(term => cuerpo.includes(term));
}

async function cargarInventarioDesdeSheets(manual = false) {
    await procesarColaSync();
    if (colaSync.length > 0) {
        if (manual) mostrarToast("Hay cambios pendientes por subir; esperando conexión", "fa-clock", "text-amber-600");
        actualizarBadge();
        renderizarInventario();
        return;
    }
    const dot = document.getElementById('status-dot');
    const refreshIcon = document.getElementById('sync-refresh-icon');
    const progressBar = document.getElementById('sync-progress-bar');

    dot.className = "w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse";
    if (refreshIcon) refreshIcon.classList.add('fa-spin', 'text-emerald-700');
    if (progressBar) {
        progressBar.style.width = '35%';
        progressBar.classList.remove('opacity-0');
    }

    try {
        const response = await fetch(API_URL);
        if (progressBar) progressBar.style.width = '80%';
        const data = await response.json();

        inventario = {};
        data.forEach(item => {
            const keys = Object.keys(item);
            const getVal = (nom) => {
                const k = keys.find(x => normalizarTexto(x).includes(normalizarTexto(nom)));
                return k ? item[k] : '';
            };

            const cod = String(getVal('codig') || '').trim();
            if (cod) {
                inventario[cod] = {
                    codigo: cod,
                    categoria: getVal('categor') || 'General',
                    nombre: getVal('product') || getVal('nombr') || 'Sin nombre',
                    precioCosto: parsearNumero(getVal('costo')),
                    precio: parsearNumero(getVal('venta')),
                    stock: parseInt(parsearNumero(getVal('stock actual') || getVal('stock'))),
                    stockMin: parseInt(parsearNumero(getVal('minimo')) || 2),
                    foto: getVal('foto') || getVal('imagen') || null
                };
            }
        });

        localStorage.setItem('bodega_sheets_cache', JSON.stringify(inventario));
        actualizarBadge();
        renderizarInventario();

        dot.className = "w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-400";
        if (progressBar) {
            progressBar.style.width = '100%';
            setTimeout(() => {
                progressBar.classList.add('opacity-0');
                progressBar.style.width = '0%';
            }, 400);
        }
        if (manual) mostrarToast("Catálogo sincronizado", "fa-circle-check", "text-emerald-600");
    } catch (e) {
        dot.className = "w-2.5 h-2.5 rounded-full bg-slate-400";
        if (progressBar) {
            progressBar.classList.add('opacity-0');
            progressBar.style.width = '0%';
        }
        mostrarToast("Trabajando con datos locales", "fa-database", "text-slate-600");
        actualizarBadge();
    } finally {
        if (refreshIcon) refreshIcon.classList.remove('fa-spin', 'text-emerald-700');
    }
}

// ================= SINCRONIZACIÓN DE VENTAS DESDE SHEETS =================
function normalizarCadenaFecha(fStr) {
    if (!fStr) return '';
    const str = String(fStr).trim();
    if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 3) {
            const d = parts[0].padStart(2, '0');
            const m = parts[1].padStart(2, '0');
            let y = parts[2];
            if (y.length === 2) y = '20' + y;
            return `${d}/${m}/${y}`;
        }
    } else if (str.includes('-')) {
        const parts = str.split('T')[0].split('-');
        if (parts.length === 3) {
            if (parts[0].length === 4) {
                return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
            }
        }
    }
    return str;
}

function esFechaDeHoy(fStr) {
    const normalizada = normalizarCadenaFecha(fStr);
    const hoy = normalizarCadenaFecha(new Date().toLocaleDateString('es-PE'));
    return normalizada === hoy;
}

async function cargarVentasDesdeSheets() {
    try {
        const response = await fetch(`${API_URL}?tipo=ventas`);
        const ventasCloud = await response.json();
        if (Array.isArray(ventasCloud) && ventasCloud.length > 0) {
            const ventasMapeadas = ventasCloud.map(v => {
                const items = (v.detalle || '').split(',').map(part => {
                    const match = part.trim().match(/^(.*?)\s*\(x(\d+)\)$/);
                    if (match) {
                        return { nombre: match[1], cantidad: parseInt(match[2]), precio: 0 };
                    }
                    return { nombre: part.trim(), cantidad: 1, precio: 0 };
                }).filter(it => it.nombre);

                return {
                    id: String(v.id || '').replace(/^'/, ''),
                    fecha: normalizarCadenaFecha(v.fecha),
                    hora: v.hora || '',
                    total: Number(v.total || 0),
                    ganancia: Number(v.ganancia || 0),
                    metodoPago: v.metodoPago || 'Efectivo',
                    detalle: v.detalle || '',
                    estado: v.estado || 'Completada',
                    items: items.length ? items : [{ nombre: v.detalle || 'Venta', cantidad: 1, precio: Number(v.total || 0) }],
                    pagaCon: Number(v.total || 0),
                    vuelto: 0
                };
            });

            // Fusionar manteniendo el estado más reciente y evitando duplicados
            const mapById = new Map();
            ventasMapeadas.forEach(v => mapById.set(v.id, v));
            historialVentas.forEach(v => {
                if (!mapById.has(v.id)) {
                    mapById.set(v.id, v);
                } else {
                    const cloud = mapById.get(v.id);
                    if (v.estado === 'ANULADA') cloud.estado = 'ANULADA';
                }
            });

            historialVentas = Array.from(mapById.values());
            localStorage.setItem('bodega_historial_ventas', JSON.stringify(historialVentas));
            renderizarCajaYHistorial();
        }
    } catch (err) {
        console.warn("No se pudieron consultar las ventas desde Sheets:", err);
    }
}

