// Escáner de códigos de barras y autocompletado (Open Food / Products / Beauty Facts)
function mostrarEstadoAutoRegistro(tipo, mensaje) {
    const box = document.getElementById('registro-auto-status');
    if (!box) return;
    if (!mensaje) {
        box.classList.add('hidden');
        return;
    }
    const estilos = {
        loading: 'bg-sky-50 border-sky-200 text-sky-800',
        ok: 'bg-emerald-50 border-emerald-200 text-emerald-800',
        warn: 'bg-amber-50 border-amber-200 text-amber-800'
    };
    const iconos = {
        loading: 'fa-solid fa-spinner fa-spin',
        ok: 'fa-solid fa-circle-check',
        warn: 'fa-solid fa-circle-info'
    };
    box.className = `rounded-2xl p-2.5 text-xs font-bold flex items-center gap-2 border ${estilos[tipo] || estilos.warn}`;
    box.innerHTML = `<i class="${iconos[tipo] || iconos.warn}"></i><span>${escaparHtml(mensaje)}</span>`;
    box.classList.remove('hidden');
}

function desbloquearCamposRegistro() {
    document.getElementById('registro-preview-auto')?.classList.add('hidden');
    document.getElementById('registro-campo-nombre')?.classList.remove('hidden');
    document.getElementById('registro-campo-foto')?.classList.remove('hidden');
    document.getElementById('nuevo-nombre')?.focus();
}

function resetearEstadoAutoRegistro() {
    mostrarEstadoAutoRegistro(null, '');
    document.getElementById('registro-preview-auto')?.classList.add('hidden');
    document.getElementById('registro-campo-nombre')?.classList.remove('hidden');
    document.getElementById('registro-campo-foto')?.classList.remove('hidden');
}

async function consultarProductoEnCatalogoGlobal(rawCodigo) {
    const cod = String(rawCodigo || '').trim();
    if (!cod || cod.length < 6) {
        mostrarEstadoAutoRegistro('warn', 'Escribe o escanea un código de barras válido.');
        return;
    }

    const yaExiste = buscarProductoPorCodigo(cod);
    if (yaExiste) {
        mostrarEstadoAutoRegistro('warn', `Este código ya existe (${yaExiste.nombre}). Abriendo para editar precio y stock.`);
        mostrarToast("Producto ya registrado", "fa-circle-info", "text-amber-600");
        mostrarDetallesProducto(yaExiste.codigo);
        abrirModalEdicion(yaExiste.codigo);
        return;
    }

    if (lookupAbortController) lookupAbortController.abort();
    lookupAbortController = new AbortController();
    const signal = lookupAbortController.signal;

    quitarFotoCapturada();
    const inputNom = document.getElementById('nuevo-nombre');
    if (inputNom) inputNom.value = '';
    resetearEstadoAutoRegistro();
    mostrarEstadoAutoRegistro('loading', `Buscando ${cod} en catálogo de productos...`);

    const candidatos = variantesCodigo(cod).filter(v => /^\d{8,14}$/.test(v));
    const apis = [
        'https://world.openfoodfacts.org/api/v2/product',
        'https://world.openproductsfacts.org/api/v2/product',
        'https://world.openbeautyfacts.org/api/v2/product'
    ];
    const fields = 'product_name,product_name_es,brands,quantity,image_front_small_url,image_front_url,image_url';

    let encontrado = null;
    let codigoUsado = cod;

    for (const base of apis) {
        for (const cand of candidatos) {
            try {
                const res = await fetch(`${base}/${encodeURIComponent(cand)}.json?fields=${fields}`, { signal });
                if (!res.ok) continue;
                const data = await res.json();
                if (data && data.status === 1 && data.product) {
                    const p = data.product;
                    const nombreBase = (p.product_name_es || p.product_name || '').trim();
                    const marca = (p.brands || '').split(',')[0].trim();
                    const cantidad = (p.quantity || '').trim();
                    const imagen = p.image_front_small_url || p.image_front_url || p.image_url || '';

                    if (nombreBase || imagen) {
                        let nombreFinal = nombreBase || marca || 'Producto sin nombre';
                        if (marca && !normalizarTexto(nombreFinal).includes(normalizarTexto(marca))) {
                            nombreFinal = `${marca} ${nombreFinal}`;
                        }
                        if (cantidad && !normalizarTexto(nombreFinal).includes(normalizarTexto(cantidad))) {
                            nombreFinal = `${nombreFinal} ${cantidad}`;
                        }
                        encontrado = { nombre: nombreFinal.trim(), imagen };
                        codigoUsado = cand;
                        break;
                    }
                }
            } catch (err) {
                if (err.name === 'AbortError') return;
            }
        }
        if (encontrado) break;
    }

    if (encontrado) {
        document.getElementById('nuevo-codigo').value = codigoUsado;
        document.getElementById('nuevo-nombre').value = encontrado.nombre;

        if (encontrado.imagen) {
            fotoCapturadaBase64 = encontrado.imagen;
            const prevImg = document.getElementById('preview-foto-img');
            const prevCont = document.getElementById('preview-foto-container');
            if (prevImg && prevCont) {
                prevImg.src = encontrado.imagen;
                prevCont.classList.remove('hidden');
            }
        }

        const autoImg = document.getElementById('registro-auto-img');
        const autoNom = document.getElementById('registro-auto-nombre-preview');
        const autoCard = document.getElementById('registro-preview-auto');
        if (autoNom) autoNom.innerText = encontrado.nombre;
        if (autoImg) {
            if (encontrado.imagen) {
                autoImg.src = encontrado.imagen;
                autoImg.classList.remove('hidden');
            } else {
                autoImg.classList.add('hidden');
            }
        }
        if (autoCard) autoCard.classList.remove('hidden');

        if (modoMama) {
            document.getElementById('registro-campo-nombre')?.classList.add('hidden');
            document.getElementById('registro-campo-foto')?.classList.add('hidden');
        }

        mostrarEstadoAutoRegistro('ok', '¡Producto encontrado! Solo ingresa el precio y el stock.');
        setTimeout(() => document.getElementById('nuevo-precio')?.focus(), 150);
    } else {
        mostrarEstadoAutoRegistro('warn', 'No está en el catálogo global. Escribe el nombre, precio y stock.');
        setTimeout(() => document.getElementById('nuevo-nombre')?.focus(), 150);
    }
}


function ejecutarEscaneoMenu() {
    cambiarTab('verificar');
    abrirCamara('verificar');
}

async function abrirCamara(destino) {
    if (isCameraTransitioning) return;
    isCameraTransitioning = true;

    try {
        desbloquearAudioContext();
        destinoEscaneo = destino;
        flashlightOn = false;
        isProcessingScan = false;
        currentZoomLevel = 1.0;

        const btnTorch = document.getElementById('btn-torch');
        if (btnTorch) btnTorch.classList.remove('bg-amber-400', 'text-slate-900');

        const btnZoom = document.getElementById('btn-zoom');
        if (btnZoom) {
            btnZoom.innerText = '1x';
            btnZoom.classList.remove('bg-emerald-500', 'text-slate-900');
        }

        document.getElementById('modal-scanner').classList.remove('hidden');
        const scanView = document.getElementById("scanner-view");

        if (html5QrCode) {
            try {
                if (html5QrCode.isScanning) await html5QrCode.stop();
                await html5QrCode.clear();
            } catch (e) {}
            html5QrCode = null;
        }
        if (scanView) scanView.innerHTML = '';

        const config = {
            fps: 22,
            qrbox: function(viewfinderWidth, viewfinderHeight) {
                const w = Math.floor(viewfinderWidth * 0.94);
                const h = Math.floor(Math.min(150, viewfinderHeight * 0.45));
                return { width: Math.min(w, 360), height: Math.max(h, 95) };
            },
            aspectRatio: 1.0,
            formatsToSupport: [
                Html5QrcodeSupportedFormats.EAN_13,
                Html5QrcodeSupportedFormats.EAN_8,
                Html5QrcodeSupportedFormats.UPC_A,
                Html5QrcodeSupportedFormats.UPC_E,
                Html5QrcodeSupportedFormats.CODE_128,
                Html5QrcodeSupportedFormats.CODE_39,
                Html5QrcodeSupportedFormats.ITF,
                Html5QrcodeSupportedFormats.QR_CODE
            ]
        };

        html5QrCode = new Html5Qrcode("scanner-view");
        await html5QrCode.start({ facingMode: "environment" }, config, onScanSuccess, () => {});
    } catch (err) {
        mostrarToast("Verifica los permisos de cámara", "fa-camera", "text-amber-500");
        await cerrarCamara();
    } finally {
        isCameraTransitioning = false;
    }
}

async function toggleZoom() {
    if (!html5QrCode || !html5QrCode.isScanning) return;
    const videoEl = document.querySelector("#scanner-view video");
    currentZoomLevel = currentZoomLevel === 1.0 ? 2.0 : 1.0;
    const btnZoom = document.getElementById('btn-zoom');

    if (btnZoom) {
        btnZoom.innerText = `${currentZoomLevel}x`;
        if (currentZoomLevel > 1.0) btnZoom.classList.add('bg-emerald-500', 'text-slate-900');
        else btnZoom.classList.remove('bg-emerald-500', 'text-slate-900');
    }

    try {
        await html5QrCode.applyVideoConstraints({ advanced: [{ zoom: currentZoomLevel }] });
    } catch (e) {
        if (videoEl) {
            videoEl.style.transform = currentZoomLevel > 1 ? `scale(${currentZoomLevel})` : '';
            videoEl.style.transformOrigin = "center center";
            videoEl.style.transition = "transform 0.18s ease";
        }
    }
}

async function toggleFlashlight() {
    if (!html5QrCode || !html5QrCode.isScanning) return;
    try {
        flashlightOn = !flashlightOn;
        await html5QrCode.applyVideoConstraints({ advanced: [{ torch: flashlightOn }] });
        const btn = document.getElementById('btn-torch');
        if (flashlightOn) btn.classList.add('bg-amber-400', 'text-slate-900');
        else btn.classList.remove('bg-amber-400', 'text-slate-900');
    } catch (e) {
        mostrarToast("Flash no disponible", "fa-bolt-slash", "text-slate-400");
    }
}

async function cerrarCamara() {
    if (isCameraTransitioning) return;
    isCameraTransitioning = true;
    try {
        if (html5QrCode) {
            if (html5QrCode.isScanning) await html5QrCode.stop().catch(() => {});
            await html5QrCode.clear().catch(() => {});
        }
    } catch (e) {}
    finally {
        html5QrCode = null;
        const scanView = document.getElementById('scanner-view');
        if (scanView) scanView.innerHTML = '';
        document.getElementById('modal-scanner').classList.add('hidden');
        isCameraTransitioning = false;
    }
}

async function onScanSuccess(codigo) {
    if (isProcessingScan) return;
    isProcessingScan = true;
    vibrarYSonar();
    await cerrarCamara();
    const cod = String(codigo).trim();

    if (destinoEscaneo === 'registro') {
        document.getElementById('nuevo-codigo').value = cod;
        consultarProductoEnCatalogoGlobal(cod);
        return;
    }

    const match = buscarProductoPorCodigo(cod);
    if (match) {
        const autoCarrito = document.getElementById('check-auto-carrito')?.checked;
        if (autoCarrito) {
            agregarAlCarrito(match.codigo, 1);
            mostrarToast(`+1 ${match.nombre} en cesta`, "fa-basket-shopping", "text-emerald-700");
        }
        mostrarDetallesProducto(match.codigo);
    } else {
        mostrarToast("Código nuevo detectado", "fa-barcode", "text-emerald-700");
        document.getElementById('nuevo-codigo').value = cod;
        cambiarTab('registro');
        consultarProductoEnCatalogoGlobal(cod);
    }
}

