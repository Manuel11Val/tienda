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
            if (btnM) btnM.className = 'flex-1 py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 text-emerald-800 bg-emerald-100/90 rounded-[18px] transition-all duration-200 font-black shadow-xs cursor-pointer';
            if (btnD) btnD.className = 'px-3.5 py-1.5 rounded-xl text-xs font-black transition-all bg-white shadow-xs text-emerald-800 flex items-center gap-1.5 cursor-pointer';
        } else {
            if (vista) vista.classList.add('hidden');
            if (btnM) btnM.className = 'flex-1 py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 text-slate-400 hover:text-slate-600 rounded-[18px] transition-all duration-200 font-bold cursor-pointer';
            if (btnD) btnD.className = 'px-3.5 py-1.5 rounded-xl text-xs font-black transition-all text-slate-600 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer';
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
        listaM.innerHTML = `<p class="text-center text-xs text-slate-400 py-12 font-medium">¡Excelente! No hay productos con stock bajo.</p>`;
        return;
    }

    keys.forEach(cod => {
        const item = inventario[cod];
        listaM.innerHTML += `
            <div class="glass-card p-3.5 rounded-2xl flex items-center justify-between gap-3 border border-rose-200">
                <div class="flex-1 min-w-0 cursor-pointer" onclick="mostrarDetallesProducto('${cod}'); cambiarTab('verificar')">
                    <h4 class="font-black text-slate-900 text-sm truncate">${item.nombre}</h4>
                    <span class="text-xs font-black text-rose-600">Stock Crítico: ${item.stock} un.</span>
                </div>
                <button onclick="abrirModalEdicion('${cod}')" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                    Reponer
                </button>
            </div>`;
    });
    mostrarToast("Filtrando: Pocas unidades", "fa-triangle-exclamation", "text-rose-500");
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
        const emptyMsg = `<p class="text-center text-xs text-slate-400 py-12 font-medium">Inventario vacío. Sincroniza desde Sheets.</p>`;
        listaM.innerHTML = emptyMsg;
        listaD.innerHTML = `<tr><td colspan="8" class="text-center py-12 text-slate-400 text-xs">${emptyMsg}</td></tr>`;
        return;
    }

    const rowsM = [];
    const rowsD = [];

    keys.forEach(cod => {
        const item = inventario[cod];
        const coincideTexto = coincideBusquedaFlexible(item, textoFiltro);
        const coincideCat = filtroCat === 'TODOS' || normalizarTexto(item.categoria) === normalizarTexto(filtroCat);

        if (coincideTexto && coincideCat) {
            const badgeClass = item.stock <= item.stockMin ? 'bg-rose-500/15 text-rose-600 font-black' : 'bg-slate-100 text-slate-700 font-bold';
            const codAttr = escaparJsAttr(cod);
            const codHtml = escaparHtml(cod);
            const nomHtml = escaparHtml(item.nombre);
            const catHtml = escaparHtml(item.categoria);
            const fotoHtml = item.foto ? escaparHtml(item.foto) : '';

            rowsM.push(`
                <div class="glass-card p-3.5 rounded-2xl flex items-center justify-between gap-3 active:scale-[0.99] transition-transform">
                    ${fotoHtml ? `<img src="${fotoHtml}" class="w-12 h-12 rounded-xl object-cover border border-white/80 shadow-sm" onerror="this.style.display='none'">` : '<div class="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-300 text-sm"><i class="fa-solid fa-box"></i></div>'}
                    
                    <div class="flex-1 min-w-0 cursor-pointer" onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')">
                        <h4 class="font-black text-slate-900 text-sm truncate">${nomHtml}</h4>
                        <div class="flex items-center gap-2 mt-0.5">
                            <span class="text-[10px] font-mono text-slate-400 font-bold">${codHtml}</span>
                            <span class="text-xs font-black text-emerald-700">S/ ${Number(item.precio || 0).toFixed(2)}</span>
                        </div>
                    </div>

                    <div class="flex items-center gap-1.5">
                        <span class="text-xs px-2.5 py-1 rounded-xl ${badgeClass}">${item.stock} un.</span>
                        
                        <button onclick="abrirModalEdicion('${codAttr}')" class="w-8 h-8 rounded-xl bg-white/80 active:scale-90 border border-white flex items-center justify-center text-slate-600 shadow-sm cursor-pointer">
                            <i class="fa-solid fa-pen text-xs"></i>
                        </button>

                        ${modoMama ? '' : `<button onclick="pedirConfirmacionEliminar('${codAttr}')" class="w-8 h-8 rounded-xl bg-red-50 active:scale-90 border border-red-100 flex items-center justify-center text-red-500 shadow-sm cursor-pointer">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>`}
                    </div>
                </div>
            `);

            rowsD.push(`
                <tr class="hover:bg-emerald-50/40 transition-colors">
                    <td class="p-4">
                        ${fotoHtml ? `<img src="${fotoHtml}" class="w-10 h-10 rounded-xl object-cover border border-white shadow-sm" onerror="this.style.display='none'">` : '<div class="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-300"><i class="fa-solid fa-box text-xs"></i></div>'}
                    </td>
                    <td class="p-4 font-mono font-bold text-xs text-slate-500">${codHtml}</td>
                    <td class="p-4 font-bold text-xs text-emerald-800">
                        <span class="bg-emerald-50 border border-emerald-200/50 px-2.5 py-1 rounded-lg">${catHtml}</span>
                    </td>
                    <td class="p-4 font-black text-slate-900 hover:text-emerald-700 cursor-pointer" onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')">${nomHtml}</td>
                    <td class="p-4 font-bold text-slate-500">S/ ${Number(item.precioCosto || 0).toFixed(2)}</td>
                    <td class="p-4 font-black text-emerald-700">S/ ${Number(item.precio || 0).toFixed(2)}</td>
                    <td class="p-4">
                        <span class="text-xs px-3 py-1 rounded-xl ${badgeClass}">${item.stock} un.</span>
                    </td>
                    <td class="p-4 text-center">
                        <div class="flex items-center justify-center gap-1.5">
                            <button onclick="mostrarDetallesProducto('${codAttr}'); cambiarTab('verificar')" title="Ver en POS" class="w-8 h-8 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700 shadow-sm cursor-pointer">
                                <i class="fa-solid fa-barcode text-xs"></i>
                            </button>
                            <button onclick="abrirModalEdicion('${codAttr}')" title="Editar" class="w-8 h-8 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700 shadow-sm cursor-pointer">
                                <i class="fa-solid fa-pen text-xs"></i>
                            </button>
                            ${modoMama ? '' : `<button onclick="pedirConfirmacionEliminar('${codAttr}')" title="Eliminar" class="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 flex items-center justify-center text-red-600 shadow-sm cursor-pointer">
                                <i class="fa-solid fa-trash-can text-xs"></i>
                            </button>`}
                        </div>
                    </td>
                </tr>
            `);
        }
    });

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

actualizarBadge();
actualizarIndicadorCola();
procesarColaSync();
renderizarInventario();
cargarInventarioDesdeSheets();
cargarVentasDesdeSheets();
actualizarVistasCarrito();
renderizarCajaYHistorial();
