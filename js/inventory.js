// Catálogo, registro, edición, Modo Mamá e inicialización
function toggleModoMama() {
    modoMama = !modoMama;
    localStorage.setItem('bodega_modo_mama', String(modoMama));
    aplicarModoMamaEnEdicion();
    renderizarInventario();
}

function aplicarModoMamaEnEdicion() {
    const btn = document.getElementById('btn-toggle-modo-mama');
    const gNombre = document.getElementById('edit-grupo-nombre');
    const gFoto = document.getElementById('edit-grupo-foto');
    const btnDel = document.getElementById('edit-btn-eliminar');
    if (btn) btn.innerText = modoMama ? 'Desbloquear todo' : 'Activar Modo Mamá';
    if (gNombre) gNombre.classList.toggle('hidden', modoMama);
    if (gFoto) gFoto.classList.toggle('hidden', modoMama);
    if (btnDel) btnDel.classList.toggle('hidden', modoMama);
}


function actualizarBadge() {
    const total = Object.keys(inventario).length;
    document.getElementById('badge-total').innerText = `${total} prod.`;
    const mTotal = document.getElementById('metric-total');
    if (mTotal) mTotal.innerText = total;

    const bajos = Object.values(inventario).filter(p => p.stock <= (p.stockMin || 2)).length;
    const mBajos = document.getElementById('metric-bajos');
    if (mBajos) mBajos.innerText = bajos;
}

const TABS = ['verificar', 'inventario', 'caja', 'registro'];

function cambiarTab(tab) {
    const targetIndex = TABS.indexOf(tab);
    if (targetIndex === -1) return;

    TABS.forEach((t) => {
        const vista = document.getElementById(`tab-${t}`);
        const btnM = document.getElementById(`btn-tab-${t}`);
        const btnD = document.getElementById(`btn-desktop-${t}`);

        if (t === tab) {
            if (vista) vista.classList.remove('hidden');
            if (btnM) {
                btnM.className = 'flex-1 min-h-[48px] py-1.5 px-1 flex flex-col items-center justify-center gap-1 text-[#1b3a2b] bg-[#e6f2eb] rounded-xl transition-all duration-200 font-bold cursor-pointer';
                btnM.setAttribute('aria-current', 'page');
            }
            if (btnD) {
                btnD.className = 'min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-all bg-white shadow-xs text-[#1b3a2b] flex items-center gap-2 cursor-pointer';
                btnD.setAttribute('aria-current', 'page');
            }
        } else {
            if (vista) vista.classList.add('hidden');
            if (btnM) {
                btnM.className = 'flex-1 min-h-[48px] py-1.5 px-1 flex flex-col items-center justify-center gap-1 text-[#5a655d] hover:text-[#1a201c] rounded-xl transition-all duration-200 font-semibold cursor-pointer';
                btnM.removeAttribute('aria-current');
            }
            if (btnD) {
                btnD.className = 'min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-all text-[#434d46] hover:text-[#1a201c] hover:bg-white/60 flex items-center gap-2 cursor-pointer';
                btnD.removeAttribute('aria-current');
            }
        }
    });

    if (navigator.vibrate) navigator.vibrate(20);
    if (tab === 'inventario') renderizarInventario();
    if (tab === 'caja') renderizarCajaYHistorial();
}


function filtrarPocoStock() {
    cambiarTab('inventario');
    const input = document.getElementById('filtro-buscar');
    if (input) input.value = '';
    const listaM = document.getElementById('lista-inventario-mobile');
    const listaD = document.getElementById('lista-inventario-desktop');
    listaM.innerHTML = '';
    listaD.innerHTML = '';

    const keys = Object.keys(inventario).filter(k => inventario[k].stock <= (inventario[k].stockMin || 2));
    if (!keys.length) {
        const msg = `<div class="text-center py-12 px-4 text-[#5a655d]"><p class="text-sm font-bold text-[#1a201c]">¡Todo en orden!</p><p class="text-xs mt-1">No hay productos con stock bajo en este momento.</p></div>`;
        listaM.innerHTML = msg;
        listaD.innerHTML = `<tr><td colspan="8">${msg}</td></tr>`;
        return;
    }

    const rowsM = [];
    const rowsD = [];
    keys.forEach(cod => {
        const item = inventario[cod];
        const codAttr = escaparJsAttr(cod);
        const codHtml = escaparHtml(cod);
        const nomHtml = escaparHtml(item.nombre);
        const catHtml = escaparHtml(item.categoria);
        const fotoHtml = item.foto ? escaparHtml(item.foto) : '';

        rowsM.push(`
            <div class="glass-card p-3.5 rounded-2xl flex items-center justify-between gap-3 border border-[#fecaca] bg-[#fef2f2]/40">
                <button type="button" class="flex-1 min-w-0 text-left cursor-pointer" onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')">
                    <span class="block font-bold text-[#1a201c] text-sm truncate">${nomHtml}</span>
                    <span class="block text-xs font-bold text-[#b91c1c] tabular-nums mt-0.5">Stock crítico: ${item.stock} un.</span>
                </button>
                <button type="button" onclick="abrirModalEdicion('${codAttr}')" class="min-h-[42px] px-4 py-2 rounded-xl btn-primary text-xs cursor-pointer shrink-0">
                    Reponer
                </button>
            </div>`);

        rowsD.push(`
            <tr class="bg-[#fef2f2]/35 hover:bg-[#fef2f2]/70 transition-colors">
                <td class="p-3.5">${fotoHtml ? `<img src="${fotoHtml}" alt="" class="w-10 h-10 rounded-xl object-cover border border-[#dfe3d9]" onerror="this.style.display='none'">` : '<div class="w-10 h-10 rounded-xl bg-[#f4f5f0] border border-[#dfe3d9] flex items-center justify-center text-[#5a655d]"><i class="fa-solid fa-box text-xs" aria-hidden="true"></i></div>'}</td>
                <td class="p-3.5 font-mono font-semibold text-xs text-[#5a655d]">${codHtml}</td>
                <td class="p-3.5 text-xs font-bold text-[#1b3a2b]"><span class="bg-[#e6f2eb] border border-[#c3dfd0] px-2.5 py-1 rounded-lg">${catHtml}</span></td>
                <td class="p-3.5 font-bold text-[#1a201c] hover:text-[#234d38] cursor-pointer" onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')">${nomHtml}</td>
                <td class="p-3.5 text-right font-semibold text-[#5a655d] tabular-nums">S/ ${Number(item.precioCosto || 0).toFixed(2)}</td>
                <td class="p-3.5 text-right font-bold text-[#1b3a2b] tabular-nums">S/ ${Number(item.precio || 0).toFixed(2)}</td>
                <td class="p-3.5 text-right"><span class="text-xs px-2.5 py-1 rounded-lg bg-[#fee2e2] text-[#b91c1c] font-bold tabular-nums">${item.stock} un.</span></td>
                <td class="p-3.5 text-center"><button type="button" onclick="abrirModalEdicion('${codAttr}')" class="min-h-[38px] px-3.5 py-1.5 rounded-xl btn-primary text-xs cursor-pointer">Reponer</button></td>
            </tr>`);
    });
    listaM.innerHTML = rowsM.join('');
    listaD.innerHTML = rowsD.join('');
    mostrarToast("Filtrando: Pocas unidades", "fa-triangle-exclamation", "text-rose-600");
}

async function sumarStockDirecto(cantidad) {
    if (productoSeleccionado && inventario[productoSeleccionado]) {
        inventario[productoSeleccionado].stock += cantidad;
        localStorage.setItem('bodega_sheets_cache', JSON.stringify(inventario));
        mostrarDetallesProducto(productoSeleccionado);
        actualizarBadge();
        mostrarToast(`Stock sumado (+${cantidad})`, "fa-plus", "text-emerald-700");
        enviarSheets({ accion: "actualizarStock", codigo: productoSeleccionado, delta: cantidad });
    }
}

function confirmarEliminarProductoModal() {
    const cod = document.getElementById('edit-codigo').value;
    if (cod) pedirConfirmacionEliminar(cod);
}

function pedirConfirmacionEliminar(codigo) {
    const item = inventario[codigo];
    if (!item) return;
    codigoAEliminarPendiente = codigo;
    document.getElementById('confirmar-eliminar-nombre').innerText = item.nombre;
    document.getElementById('modal-confirmar-eliminar').classList.remove('hidden');
}

function cerrarConfirmarEliminar() {
    codigoAEliminarPendiente = null;
    document.getElementById('modal-confirmar-eliminar').classList.add('hidden');
}

async function ejecutarEliminacionConfirmada() {
    const codigo = codigoAEliminarPendiente;
    if (!codigo) return;
    cerrarConfirmarEliminar();

    delete inventario[codigo];
    localStorage.setItem('bodega_sheets_cache', JSON.stringify(inventario));
    actualizarBadge();
    renderizarInventario();

    if (productoSeleccionado === codigo) {
        document.getElementById('card-producto').classList.add('hidden');
        document.getElementById('card-vacio').classList.remove('hidden');
        productoSeleccionado = null;
    }

    cerrarModalEdicion();
    mostrarToast("Producto eliminado", "fa-trash-can", "text-rose-500");
    await enviarSheets({ accion: "eliminarProducto", codigo: codigo });
}

function abrirModalEdicion(codigo) {
    const item = inventario[codigo];
    if (!item) return;

    document.getElementById('edit-codigo').value = codigo;
    document.getElementById('edit-titulo').innerText = item.nombre;
    document.getElementById('edit-nombre').value = item.nombre;
    document.getElementById('edit-precio').value = item.precio;
    document.getElementById('edit-stock').value = item.stock;

    fotoEdicionBase64 = null;
    const previewContainer = document.getElementById('preview-edit-foto-container');
    const previewImg = document.getElementById('preview-edit-foto-img');
    const labelFoto = document.getElementById('label-editar-foto');

    if (item.foto) {
        previewImg.src = item.foto;
        previewContainer.classList.remove('hidden');
        labelFoto.innerText = "Cambiar Foto con Cámara";
    } else {
        previewContainer.classList.add('hidden');
        labelFoto.innerText = "Tomar Foto con Cámara";
    }

    document.getElementById('modal-edicion').classList.remove('hidden');
    aplicarModoMamaEnEdicion();
}

function cerrarModalEdicion() {
    document.getElementById('modal-edicion').classList.add('hidden');
}

function ajustarStockDesdeEdicion(delta) {
    const input = document.getElementById('edit-stock');
    input.value = parseInt(input.value || 0) + delta;
}

async function guardarCambiosEdicion(e) {
    e.preventDefault();
    const codigo = document.getElementById('edit-codigo').value;
    const nuevoNombre = document.getElementById('edit-nombre').value;
    const nuevoPrecio = parseFloat(document.getElementById('edit-precio').value);
    const nuevoStock = parseInt(document.getElementById('edit-stock').value);

    let nuevaFoto = inventario[codigo].foto;
    if (fotoEdicionBase64 === 'REMOVED') nuevaFoto = null;
    else if (fotoEdicionBase64) nuevaFoto = fotoEdicionBase64;

    inventario[codigo].nombre = nuevoNombre;
    inventario[codigo].precio = nuevoPrecio;
    inventario[codigo].stock = nuevoStock;
    inventario[codigo].foto = nuevaFoto;

    localStorage.setItem('bodega_sheets_cache', JSON.stringify(inventario));
    cerrarModalEdicion();
    renderizarInventario();

    if (productoSeleccionado === codigo) mostrarDetallesProducto(codigo);
    mostrarToast("Cambios guardados", "fa-cloud-arrow-up", "text-emerald-700");

    enviarSheets({
        accion: "editarProducto",
        codigo: codigo,
        nombre: nuevoNombre,
        precio: nuevoPrecio,
        stock: nuevoStock,
        foto: nuevaFoto
    });
}

async function guardarNuevoProducto(e) {
    e.preventDefault();
    const codigo = document.getElementById('nuevo-codigo').value.trim();
    const existente = buscarProductoPorCodigo(codigo);
    if (existente) {
        mostrarToast("Este producto ya existe — edita su precio o stock", "fa-circle-info", "text-amber-600");
        mostrarDetallesProducto(existente.codigo);
        abrirModalEdicion(existente.codigo);
        return;
    }

    const btn = document.getElementById('btn-guardar-nuevo');
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Guardando...`;

    const categoria = document.getElementById('nuevo-categoria').value;
    const nombre = document.getElementById('nuevo-nombre').value.trim();
    const precio = parseFloat(document.getElementById('nuevo-precio').value);
    const precioCosto = parseFloat(document.getElementById('nuevo-costo').value || 0);
    const stock = parseInt(document.getElementById('nuevo-stock').value);
    const foto = fotoCapturadaBase64 || null;

    inventario[codigo] = {
        codigo,
        categoria,
        nombre,
        precioCosto,
        precio,
        stock,
        stockMin: 2,
        foto
    };

    localStorage.setItem('bodega_sheets_cache', JSON.stringify(inventario));
    actualizarBadge();

    await enviarSheets({
        accion: "crearProducto",
        codigo: codigo,
        categoria: categoria,
        nombre: nombre,
        precioCosto: precioCosto,
        precio: precio,
        stock: stock,
        stockMin: 2,
        foto: foto
    });

    btn.disabled = false;
    btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Guardar en Sheets`;

    document.getElementById('nuevo-codigo').value = '';
    document.getElementById('nuevo-nombre').value = '';
    document.getElementById('nuevo-precio').value = '';
    document.getElementById('nuevo-costo').value = '';
    document.getElementById('nuevo-stock').value = '';
    quitarFotoCapturada();
    resetearEstadoAutoRegistro();

    mostrarToast("Registrado en Sheets", "fa-circle-check", "text-emerald-600");
    mostrarDetallesProducto(codigo);
    cambiarTab('verificar');
}

function renderizarInventario() {
    const listaM = document.getElementById('lista-inventario-mobile');
    const listaD = document.getElementById('lista-inventario-desktop');
    const textoFiltro = document.getElementById('filtro-buscar').value;
    const filtroCat = document.getElementById('filtro-categoria').value;

    listaM.innerHTML = '';
    listaD.innerHTML = '';

    const keys = Object.keys(inventario);
    if (keys.length === 0) {
        const emptyMsg = `
            <div class="text-center py-12 px-4">
                <div class="w-12 h-12 rounded-2xl bg-[#f4f5f0] border border-[#dfe3d9] flex items-center justify-center mx-auto mb-2.5 text-[#5a655d] text-xl">
                    <i class="fa-solid fa-boxes-stacked" aria-hidden="true"></i>
                </div>
                <p class="text-sm font-bold text-[#1a201c]">Catálogo vacío</p>
                <p class="text-xs text-[#5a655d] mt-1">Sincroniza con Google Sheets o registra tu primer producto.</p>
                <button type="button" onclick="cambiarTab('registro')" class="mt-4 min-h-[42px] px-4 py-2 rounded-xl btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer">
                    <i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar producto
                </button>
            </div>`;
        listaM.innerHTML = emptyMsg;
        listaD.innerHTML = `<tr><td colspan="8">${emptyMsg}</td></tr>`;
        return;
    }

    const rowsM = [];
    const rowsD = [];

    keys.forEach(cod => {
        const item = inventario[cod];
        const coincideTexto = coincideBusquedaFlexible(item, textoFiltro);
        const coincideCat = filtroCat === 'TODOS' || normalizarTexto(item.categoria) === normalizarTexto(filtroCat);

        if (coincideTexto && coincideCat) {
            const badgeClass = item.stock <= item.stockMin ? 'bg-[#fee2e2] text-[#b91c1c] font-bold' : 'bg-[#f4f5f0] text-[#1a201c] font-bold border border-[#dfe3d9]';
            const codAttr = escaparJsAttr(cod);
            const codHtml = escaparHtml(cod);
            const nomHtml = escaparHtml(item.nombre);
            const catHtml = escaparHtml(item.categoria);
            const fotoHtml = item.foto ? escaparHtml(item.foto) : '';

            rowsM.push(`
                <div class="glass-card p-3 rounded-2xl flex items-center justify-between gap-3">
                    ${fotoHtml ? `<img src="${fotoHtml}" alt="" class="w-12 h-12 rounded-xl object-cover border border-[#dfe3d9] shrink-0" onerror="this.style.display='none'">` : '<div class="w-12 h-12 rounded-xl bg-[#f4f5f0] border border-[#dfe3d9] flex items-center justify-center text-[#5a655d] text-sm shrink-0"><i class="fa-solid fa-box" aria-hidden="true"></i></div>'}
                    
                    <button type="button" class="flex-1 min-w-0 text-left cursor-pointer" onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')">
                        <span class="block font-bold text-[#1a201c] text-sm truncate">${nomHtml}</span>
                        <span class="flex items-center gap-2 mt-0.5 min-w-0">
                            <span class="text-xs font-mono text-[#5a655d] truncate min-w-0">${codHtml}</span>
                            <span class="text-sm font-bold text-[#1b3a2b] tabular-nums font-display whitespace-nowrap shrink-0">S/ ${Number(item.precio || 0).toFixed(2)}</span>
                        </span>
                    </button>

                    <div class="flex items-center gap-1.5 shrink-0">
                        <span class="text-xs px-2.5 py-1 rounded-lg tabular-nums ${badgeClass}">${item.stock} un.</span>
                        
                        <button type="button" onclick="abrirModalEdicion('${codAttr}')" aria-label="Editar ${nomHtml}" class="w-10 h-10 rounded-xl btn-secondary flex items-center justify-center text-[#434d46] cursor-pointer">
                            <i class="fa-solid fa-pen text-xs" aria-hidden="true"></i>
                        </button>

                        ${modoMama ? '' : `<button type="button" onclick="pedirConfirmacionEliminar('${codAttr}')" aria-label="Eliminar ${nomHtml}" class="w-10 h-10 rounded-xl btn-danger-soft flex items-center justify-center cursor-pointer">
                            <i class="fa-solid fa-trash-can text-xs" aria-hidden="true"></i>
                        </button>`}
                    </div>
                </div>
            `);

            rowsD.push(`
                <tr class="hover:bg-[#f3f9f5]/70 transition-colors">
                    <td class="p-3.5">
                        ${fotoHtml ? `<img src="${fotoHtml}" alt="" class="w-10 h-10 rounded-xl object-cover border border-[#dfe3d9]" onerror="this.style.display='none'">` : '<div class="w-10 h-10 rounded-xl bg-[#f4f5f0] border border-[#dfe3d9] flex items-center justify-center text-[#5a655d]"><i class="fa-solid fa-box text-xs" aria-hidden="true"></i></div>'}
                    </td>
                    <td class="p-3.5 font-mono font-semibold text-xs text-[#5a655d]">${codHtml}</td>
                    <td class="p-3.5 font-bold text-xs text-[#1b3a2b]">
                        <span class="bg-[#e6f2eb] border border-[#c3dfd0] px-2.5 py-1 rounded-lg">${catHtml}</span>
                    </td>
                    <td class="p-3.5 font-bold text-[#1a201c] hover:text-[#234d38] cursor-pointer" onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')">${nomHtml}</td>
                    <td class="p-3.5 text-right font-semibold text-[#5a655d] tabular-nums">S/ ${Number(item.precioCosto || 0).toFixed(2)}</td>
                    <td class="p-3.5 text-right font-bold text-[#1b3a2b] tabular-nums">S/ ${Number(item.precio || 0).toFixed(2)}</td>
                    <td class="p-3.5 text-right">
                        <span class="text-xs px-2.5 py-1 rounded-lg tabular-nums ${badgeClass}">${item.stock} un.</span>
                    </td>
                    <td class="p-3.5 text-center">
                        <div class="flex items-center justify-center gap-1.5">
                            <button type="button" onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')" aria-label="Ver ${nomHtml} en punto de venta" title="Ver en POS" class="w-9 h-9 rounded-xl btn-secondary flex items-center justify-center text-[#434d46] cursor-pointer">
                                <i class="fa-solid fa-barcode text-xs" aria-hidden="true"></i>
                            </button>
                            <button type="button" onclick="abrirModalEdicion('${codAttr}')" aria-label="Editar ${nomHtml}" title="Editar" class="w-9 h-9 rounded-xl btn-secondary flex items-center justify-center text-[#434d46] cursor-pointer">
                                <i class="fa-solid fa-pen text-xs" aria-hidden="true"></i>
                            </button>
                            ${modoMama ? '' : `<button type="button" onclick="pedirConfirmacionEliminar('${codAttr}')" aria-label="Eliminar ${nomHtml}" title="Eliminar" class="w-9 h-9 rounded-xl btn-danger-soft flex items-center justify-center cursor-pointer">
                                <i class="fa-solid fa-trash-can text-xs" aria-hidden="true"></i>
                            </button>`}
                        </div>
                    </td>
                </tr>
            `);
        }
    });

    if (rowsM.length === 0) {
        const noMatch = `<div class="text-center py-10 px-4 text-[#5a655d]"><p class="text-sm font-bold text-[#1a201c]">Sin resultados</p><p class="text-xs mt-1">Prueba con otro nombre o cambia la categoría.</p></div>`;
        listaM.innerHTML = noMatch;
        listaD.innerHTML = `<tr><td colspan="8">${noMatch}</td></tr>`;
        return;
    }

    listaM.innerHTML = rowsM.join('');
    listaD.innerHTML = rowsD.join('');
}

(function inicializarPullToRefresh() {
    let startY = 0;
    let currentY = 0;
    let pulling = false;
    let isRefreshing = false;
    const threshold = 70;

    const ptrCapsule = document.getElementById('ptr-capsule');
    const ptrSpinner = document.getElementById('ptr-spinner');
    const ptrText = document.getElementById('ptr-text');

    if (!ptrCapsule || !ptrSpinner || !ptrText) return;

    window.addEventListener('touchstart', (e) => {
        if (window.scrollY <= 2 && !isRefreshing) {
            startY = e.touches[0].clientY;
            pulling = true;
            ptrCapsule.style.transition = 'none';
        }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        if (!pulling || isRefreshing) return;

        currentY = e.touches[0].clientY;
        const diff = currentY - startY;

        if (diff > 0 && window.scrollY <= 2) {
            const pullDistance = Math.min(diff * 0.42, 110);
            ptrCapsule.style.opacity = Math.min(pullDistance / 40, 1);
            ptrCapsule.style.transform = `translateY(${pullDistance - 80}px)`;

            const rotation = (pullDistance / threshold) * 200;
            ptrSpinner.style.transform = `rotate(${rotation}deg)`;

            if (pullDistance >= threshold) {
                ptrText.innerText = "Suelta para actualizar";
                ptrSpinner.classList.add('text-emerald-500');
            } else {
                ptrText.innerText = "Desliza para actualizar";
                ptrSpinner.classList.remove('text-emerald-500');
            }
        }
    }, { passive: true });

    window.addEventListener('touchend', async () => {
        if (!pulling) return;
        pulling = false;

        const diff = currentY - startY;
        const pullDistance = Math.min(diff * 0.42, 110);

        ptrCapsule.style.transition = 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)';

        if (pullDistance >= threshold && !isRefreshing) {
            isRefreshing = true;
            ptrCapsule.style.transform = 'translateY(10px)';
            ptrCapsule.style.opacity = '1';
            ptrSpinner.classList.add('fa-spin');
            ptrText.innerText = "Actualizando catálogo...";

            if (navigator.vibrate) navigator.vibrate(30);

            try {
                await Promise.all([
                    cargarInventarioDesdeSheets(true),
                    cargarVentasDesdeSheets()
                ]);
            } catch (e) {
                console.error(e);
            } finally {
                setTimeout(() => {
                    ptrCapsule.style.transform = 'translateY(-80px)';
                    ptrCapsule.style.opacity = '0';
                    ptrSpinner.classList.remove('fa-spin');
                    ptrSpinner.style.transform = 'rotate(0deg)';
                    isRefreshing = false;
                }, 500);
            }
        } else {
            ptrCapsule.style.transform = 'translateY(-80px)';
            ptrCapsule.style.opacity = '0';
            ptrSpinner.style.transform = 'rotate(0deg)';
        }

        startY = 0;
        currentY = 0;
    }, { passive: true });
})();

// Cerrar modales activos con tecla Escape para mejor accesibilidad
window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const modales = [
        ['modal-scanner', () => cerrarCamara()],
        ['modal-confirmar-eliminar', () => cerrarConfirmarEliminar()],
        ['modal-confirmar-reinicio-caja', () => cerrarModalConfirmarReinicioCaja()],
        ['modal-anular-venta', () => cerrarModalAnularVenta()],
        ['modal-venta-manual', () => cerrarModalVentaManual()],
        ['modal-ticket', () => cerrarModalTicket()],
        ['modal-edicion', () => cerrarModalEdicion()],
        ['modal-carrito', () => cerrarModalCarrito()]
    ];
    for (const [id, cerrar] of modales) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden')) {
            cerrar();
            break;
        }
    }
});

actualizarBadge();
actualizarIndicadorCola();
procesarColaSync();
renderizarInventario();
cargarInventarioDesdeSheets();
cargarVentasDesdeSheets();
actualizarVistasCarrito();
renderizarCajaYHistorial();
