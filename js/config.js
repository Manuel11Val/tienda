// Estado global, utilidades, audio y captura de fotos
// ================= GENERADOR DE ICONO NATIVO IOS =================
function generarIconoIOS() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const rr = (x, y, w, h, r) => {
        ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    };
    rr(0, 0, 512, 512, 112);
    const bg = ctx.createLinearGradient(0, 0, 512, 512);
    bg.addColorStop(0, '#667e68'); bg.addColorStop(0.55, '#405b47'); bg.addColorStop(1, '#293f31');
    ctx.fillStyle = bg; ctx.fill();
    ctx.save();
    rr(4, 4, 504, 504, 108); ctx.clip();
    const sheen = ctx.createLinearGradient(0, 0, 0, 240);
    sheen.addColorStop(0, 'rgba(255,255,255,.23)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen; ctx.fillRect(0, 0, 512, 240);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.24)'; ctx.lineWidth = 3;
    rr(5, 5, 502, 502, 106); ctx.stroke();

    // Bolsa minimalista
    ctx.lineWidth = 17; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f7f4e9'; ctx.fillStyle = '#f7f4e9';
    ctx.beginPath();
    ctx.moveTo(151, 207); ctx.quadraticCurveTo(151, 192, 168, 192);
    ctx.lineTo(344, 192); ctx.quadraticCurveTo(361, 192, 361, 209);
    ctx.lineTo(379, 365); ctx.quadraticCurveTo(381, 383, 360, 383);
    ctx.lineTo(152, 383); ctx.quadraticCurveTo(132, 383, 134, 364);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(205, 207); ctx.lineTo(205, 170);
    ctx.quadraticCurveTo(205, 125, 256, 125); ctx.quadraticCurveTo(307, 125, 307, 170);
    ctx.lineTo(307, 207); ctx.stroke();

    // Etiqueta B&R
    ctx.fillStyle = '#f7f4e9';
    ctx.beginPath(); ctx.roundRect(185, 238, 142, 91, 18); ctx.fill();
    ctx.fillStyle = '#405b47';
    ctx.font = 'bold 44px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('B&R', 256, 280);

    const iconDataUrl = canvas.toDataURL('image/png');
    document.getElementById('ios-touch-icon').href = iconDataUrl;
    document.getElementById('ios-favicon').href = iconDataUrl;
    const miniCanvas = document.getElementById('app-mini-icon');
    if (miniCanvas) {
        const miniCtx = miniCanvas.getContext('2d');
        miniCtx.imageSmoothingEnabled = true; miniCtx.imageSmoothingQuality = 'high';
        miniCtx.clearRect(0, 0, 32, 32); miniCtx.drawImage(canvas, 0, 0, 32, 32);
    }
}
generarIconoIOS();

const API_URL = "https://script.google.com/macros/s/AKfycbxxYR9UR6hvRh8TVK_cpLKVlGR68fRS95F5LmcffYf4f49DU9xZkcAxZzyx1nab71a7/exec";

let inventario = JSON.parse(localStorage.getItem('bodega_sheets_cache')) || {};
let html5QrCode = null;
let productoSeleccionado = null;
let destinoEscaneo = 'verificar';
let flashlightOn = false;
let isProcessingScan = false;
let isCameraTransitioning = false;
let fotoCapturadaBase64 = null;
let fotoEdicionBase64 = null;
let codigoAEliminarPendiente = null;
let currentZoomLevel = 1.0;

// Estado del Carrito y Registro de Ventas
let carrito = [];
let metodoPagoActual = 'Efectivo';
let historialVentas = JSON.parse(localStorage.getItem('bodega_historial_ventas')) || [];
let ultimoTicketEmitido = null;
let ventaAAnularPendiente = null;
let modoMama = localStorage.getItem('bodega_modo_mama') !== 'false';
let lookupAbortController = null;

let toastTimeout = null;
function mostrarToast(mensaje, icono = "fa-circle-check", color = "text-emerald-600") {
    const toast = document.getElementById('toast-capsule');
    document.getElementById('toast-msg').innerText = mensaje;
    document.getElementById('toast-icon').className = `fa-solid ${icono} ${color}`;

    toast.classList.remove('-translate-y-28', 'opacity-0');
    toast.classList.add('translate-y-2', 'opacity-100');

    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.add('-translate-y-28', 'opacity-0');
        toast.classList.remove('translate-y-2', 'opacity-100');
    }, 2600);
}

function normalizarTexto(txt) {
    return String(txt || '').trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function escaparHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escaparJsAttr(str) {
    return escaparHtml(String(str ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}

function variantesCodigo(cod) {
    const limpio = String(cod || '').trim();
    if (!limpio) return [];
    const sinEspacios = limpio.replace(/\s+/g, '');
    const variantes = new Set([limpio, sinEspacios]);
    if (/^\d+$/.test(sinEspacios)) {
        const sinCeros = sinEspacios.replace(/^0+/, '') || '0';
        variantes.add(sinCeros);
        if (sinEspacios.length === 12) variantes.add('0' + sinEspacios);
        if (sinEspacios.length === 13 && sinEspacios.startsWith('0')) variantes.add(sinEspacios.slice(1));
    }
    return Array.from(variantes);
}

function buscarProductoPorCodigo(cod) {
    const vars = variantesCodigo(cod).map(v => normalizarTexto(v));
    if (!vars.length) return null;
    const lista = Object.values(inventario);
    for (const v of vars) {
        const exacto = lista.find(p => normalizarTexto(p.codigo) === v);
        if (exacto) return exacto;
    }
    return lista.find(p => {
        const pVars = variantesCodigo(p.codigo).map(x => normalizarTexto(x));
        return pVars.some(pv => vars.includes(pv));
    }) || null;
}


function parsearNumero(val) {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (!val) return 0;
    let str = String(val).replace(/[^0-9.,-]/g, '').trim();
    if (str.includes(',') && !str.includes('.')) str = str.replace(',', '.');
    else if (str.includes(',') && str.includes('.')) str = str.replace(',', '');
    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
}

let globalAudioCtx = null;
let isAudioUnlocked = false;

function desbloquearAudioContext() {
    if (isAudioUnlocked && globalAudioCtx && globalAudioCtx.state === 'running') return;
    try {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtxClass) return;
        if (!globalAudioCtx) globalAudioCtx = new AudioCtxClass();
        if (globalAudioCtx.state === 'suspended') {
            globalAudioCtx.resume().then(() => { isAudioUnlocked = true; });
        } else {
            isAudioUnlocked = true;
        }
    } catch (e) {}
}
window.addEventListener('touchstart', desbloquearAudioContext, { once: true, passive: true });
window.addEventListener('click', desbloquearAudioContext, { once: true, passive: true });

function vibrarYSonar() {
    desbloquearAudioContext();
    try {
        if (globalAudioCtx) {
            const osc = globalAudioCtx.createOscillator();
            const gain = globalAudioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(1920, globalAudioCtx.currentTime);
            gain.gain.setValueAtTime(0.22, globalAudioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, globalAudioCtx.currentTime + 0.09);
            osc.connect(gain);
            gain.connect(globalAudioCtx.destination);
            osc.start();
            osc.stop(globalAudioCtx.currentTime + 0.09);
        }
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([45, 30, 45]);
}

function capturarYProcesarFoto(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const maxDim = 240; // Optimizado <15KB para celdas de Sheets
            let w = img.width, h = img.height;

            if (w > h) {
                if (w > maxDim) { h *= maxDim / w; w = maxDim; }
            } else {
                if (h > maxDim) { w *= maxDim / h; h = maxDim; }
            }

            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            fotoCapturadaBase64 = canvas.toDataURL('image/jpeg', 0.5);
            document.getElementById('preview-foto-img').src = fotoCapturadaBase64;
            document.getElementById('preview-foto-container').classList.remove('hidden');
            document.getElementById('label-tomar-foto').innerText = "Foto tomada ✓";
            mostrarToast("Foto lista para registrar", "fa-camera", "text-emerald-600");
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function quitarFotoCapturada() {
    fotoCapturadaBase64 = null;
    document.getElementById('input-foto-camara').value = '';
    document.getElementById('preview-foto-container').classList.add('hidden');
    document.getElementById('label-tomar-foto').innerText = "Tomar Foto con Cámara";
}

function capturarFotoEdicion(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const maxDim = 240;
            let w = img.width, h = img.height;

            if (w > h) {
                if (w > maxDim) { h *= maxDim / w; w = maxDim; }
            } else {
                if (h > maxDim) { w *= maxDim / h; h = maxDim; }
            }

            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            fotoEdicionBase64 = canvas.toDataURL('image/jpeg', 0.5);
            document.getElementById('preview-edit-foto-img').src = fotoEdicionBase64;
            document.getElementById('preview-edit-foto-container').classList.remove('hidden');
            document.getElementById('label-editar-foto').innerText = "Nueva foto lista ✓";
            mostrarToast("Foto actualizada", "fa-camera", "text-emerald-600");
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function quitarFotoEdicion() {
    fotoEdicionBase64 = 'REMOVED';
    document.getElementById('input-edit-foto-camara').value = '';
    document.getElementById('preview-edit-foto-container').classList.add('hidden');
    document.getElementById('label-editar-foto').innerText = "Tomar Foto con Cámara";
}

