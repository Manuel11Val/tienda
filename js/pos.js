// Punto de venta: búsqueda, carrito, cobro, voucher y caja del día
function buscarPorCodigoManual() {
    const rawVal = document.getElementById('input-buscar-codigo').value.trim();
    if (!rawVal) return;
    const q = normalizarTexto(rawVal);

    let match = buscarProductoPorCodigo(rawVal) ||
                Object.values(inventario).find(p => normalizarTexto(p.codigo).includes(q)) ||
                Object.values(inventario).find(p => coincideBusquedaFlexible(p, rawVal));

    if (match) {
        mostrarDetallesProducto(match.codigo);
    } else {
        mostrarToast("No encontrado, buscando en catálogo...", "fa-magnifying-glass", "text-slate-600");
        document.getElementById('nuevo-codigo').value = rawVal;
        cambiarTab('registro');
        if (/^\d{6,14}$/.test(rawVal)) {
            consultarProductoEnCatalogoGlobal(rawVal);
        } else {
            resetearEstadoAutoRegistro();
            setTimeout(() => document.getElementById('nuevo-nombre').focus(), 300);
        }
    }
}

function alEscribirBusqueda(val) {
    const btnLimpiar = document.getElementById('btn-limpiar-busqueda');
    const panel = document.getElementById('resultados-busqueda-rapida');
    const query = normalizarTexto(val.trim());

    if (val && val.trim().length > 0) {
        btnLimpiar.classList.remove('hidden');
        btnLimpiar.classList.add('flex');
    } else {
        btnLimpiar.classList.add('hidden');
        btnLimpiar.classList.remove('flex');
    }

    if (!panel) return;
    if (!query) { panel.classList.add('hidden'); panel.innerHTML = ''; return; }

    const encontrados = Object.values(inventario).filter(p => coincideBusquedaFlexible(p, val)).slice(0, 6);

    if (!encontrados.length) {
        panel.innerHTML = `<div class="px-4 py-3.5 text-sm text-[#434d46] font-semibold">No hay coincidencias. Pulsa <b class="text-[#1a201c]">Buscar</b> para registrarlo.</div>`;
        panel.classList.remove('hidden');
        return;
    }

    panel.innerHTML = encontrados.map(p => `
        <button type="button" role="option" onclick="seleccionarResultadoBusqueda('${escaparJsAttr(p.codigo)}')" class="w-full min-h-[56px] flex items-center gap-3 text-left px-3.5 py-2.5 border-b border-[#ebede6] last:border-b-0 hover:bg-[#f3f9f5] active:bg-[#e6f2eb] transition-colors cursor-pointer">
            ${p.foto ? `<img src="${escaparHtml(p.foto)}" alt="" class="w-11 h-11 rounded-xl object-cover bg-[#ebede6] border border-[#dfe3d9] shrink-0" onerror="this.style.display='none'">` : `<span class="w-11 h-11 rounded-xl bg-[#f4f5f0] border border-[#dfe3d9] flex items-center justify-center text-[#5a655d] shrink-0"><i class="fa-solid fa-box" aria-hidden="true"></i></span>`}
            <span class="min-w-0 flex-1"><span class="block text-sm font-bold text-[#1a201c] truncate">${escaparHtml(p.nombre)}</span><span class="block text-xs text-[#5a655d] font-mono truncate">${escaparHtml(p.codigo)}</span></span>
            <span class="text-base font-bold text-[#1b3a2b] tabular-nums font-display whitespace-nowrap">S/ ${Number(p.precio || 0).toFixed(2)}</span>
        </button>`).join('');
    panel.classList.remove('hidden');
}

function seleccionarResultadoBusqueda(codigo) {
    document.getElementById('resultados-busqueda-rapida').classList.add('hidden');
    mostrarDetallesProducto(codigo);
}

function limpiarBusqueda() {
    const input = document.getElementById('input-buscar-codigo');
    input.value = '';
    alEscribirBusqueda('');
    input.focus();
}

function mostrarDetallesProducto(codigo) {
    productoSeleccionado = codigo;
    const sugerencias = document.getElementById('resultados-busqueda-rapida');
    if (sugerencias) sugerencias.classList.add('hidden');
    const item = inventario[codigo];
    if (!item) return;

    document.getElementById('card-codigo').innerText = `CÓDIGO: ${codigo}`;
    document.getElementById('card-categoria').innerText = item.categoria;
    document.getElementById('card-nombre').innerText = item.nombre;
    document.getElementById('card-precio').innerText = `S/ ${item.precio.toFixed(2)}`;
    document.getElementById('card-stock').innerText = `${item.stock} un.`;
    document.getElementById('card-costo').innerText = `Costo: S/ ${(item.precioCosto || 0).toFixed(2)}`;

    const alertaStock = document.getElementById('card-alerta-stock');
    if (item.stock <= (item.stockMin || 2)) alertaStock.classList.remove('hidden');
    else alertaStock.classList.add('hidden');

    const imgEl = document.getElementById('card-img');
    if (item.foto) {
        imgEl.src = item.foto;
        imgEl.classList.remove('hidden');
    } else {
        imgEl.classList.add('hidden');
    }

    document.getElementById('card-producto').classList.remove('hidden');
    document.getElementById('card-vacio').classList.add('hidden');
}

function agregarAlCarritoDesdeCard() {
    if (!productoSeleccionado) return;
    agregarAlCarrito(productoSeleccionado, 1);
    mostrarToast("Añadido a la cesta", "fa-cart-shopping", "text-emerald-700");
}

function agregarAlCarrito(codigo, cantidad = 1) {
    const item = inventario[codigo];
    if (!item) return;

    const existente = carrito.find(p => p.codigo === codigo);
    if (existente) {
        existente.cantidad += cantidad;
    } else {
        carrito.push({
            codigo: item.codigo,
            nombre: item.nombre,
            precio: item.precio,
            precioCosto: item.precioCosto || 0,
            cantidad: cantidad
        });
    }

    actualizarVistasCarrito();
}

function abrirModalVentaManual() {
    document.getElementById('manual-nombre').value = '';
    document.getElementById('manual-precio').value = '';
    document.getElementById('manual-cantidad').value = '1';
    document.getElementById('modal-venta-manual').classList.remove('hidden');
}

function cerrarModalVentaManual() {
    document.getElementById('modal-venta-manual').classList.add('hidden');
}

function agregarItemManualAlCarrito(e) {
    e.preventDefault();
    const nombre = document.getElementById('manual-nombre').value.trim();
    const precio = parseFloat(document.getElementById('manual-precio').value);
    const cantidad = parseInt(document.getElementById('manual-cantidad').value) || 1;

    carrito.push({
        codigo: 'MANUAL-' + Date.now().toString().slice(-4),
        nombre: nombre,
        precio: precio,
        precioCosto: 0,
        cantidad: cantidad,
        esManual: true
    });

    cerrarModalVentaManual();
    actualizarVistasCarrito();
    mostrarToast("Artículo libre añadido", "fa-scale-balanced", "text-emerald-700");
}

function actualizarVistasCarrito() {
    const totalItems = carrito.reduce((acc, p) => acc + p.cantidad, 0);
    const totalMonto = carrito.reduce((acc, p) => acc + (p.cantidad * p.precio), 0);

    const bCount = document.getElementById('badge-cart-count');
    const hTotal = document.getElementById('header-cart-total');
    if (hTotal) hTotal.innerText = `S/ ${totalMonto.toFixed(2)}`;

    if (totalItems > 0) {
        if (bCount) {
            bCount.innerText = totalItems;
            bCount.classList.remove('hidden');
        }
    } else {
        if (bCount) bCount.classList.add('hidden');
    }

    const banner = document.getElementById('banner-carrito-flotante');
    if (banner) {
        if (totalItems > 0) {
            banner.classList.remove('hidden');
            document.getElementById('banner-carrito-items').innerText = `${totalItems} producto${totalItems > 1 ? 's' : ''}`;
            document.getElementById('banner-carrito-total').innerText = `S/ ${totalMonto.toFixed(2)}`;
        } else {
            banner.classList.add('hidden');
        }
    }

    renderizarModalCarrito();
}

function abrirModalCarrito() {
    actualizarVistasCarrito();
    document.getElementById('modal-carrito').classList.remove('hidden');
    calcularVuelto();
}

function cerrarModalCarrito() {
    document.getElementById('modal-carrito').classList.add('hidden');
}

function renderizarModalCarrito() {
    const contenedor = document.getElementById('carrito-lista-items');
    const grandTotalEl = document.getElementById('carrito-gran-total');
    if (!contenedor || !grandTotalEl) return;

    if (carrito.length === 0) {
        contenedor.innerHTML = `
            <div class="text-center py-8 px-4 text-[#5a655d]">
                <div class="w-12 h-12 rounded-2xl bg-[#f4f5f0] border border-[#dfe3d9] flex items-center justify-center mx-auto mb-2.5 text-[#5a655d] text-xl">
                    <i class="fa-solid fa-basket-shopping" aria-hidden="true"></i>
                </div>
                <p class="text-sm font-bold text-[#1a201c]">La cesta está vacía</p>
                <p class="text-xs text-[#5a655d] mt-1">Escanea o añade productos para comenzar a cobrar.</p>
            </div>`;
        grandTotalEl.innerText = "S/ 0.00";
        return;
    }

    let html = '';
    let total = 0;

    carrito.forEach((item, index) => {
        const subtotal = item.precio * item.cantidad;
        total += subtotal;
        const nomSeguro = escaparHtml(item.nombre);

        html += `
            <div class="bg-white p-3 rounded-2xl flex items-center justify-between gap-2.5 border border-[#dfe3d9]">
                <div class="flex-1 min-w-0">
                    <h5 class="text-sm font-bold text-[#1a201c] truncate">${nomSeguro}</h5>
                    <span class="text-xs text-[#234d38] font-bold tabular-nums">S/ ${item.precio.toFixed(2)} c/u</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="modificarCantidadCarrito(${index}, -1)" aria-label="Quitar uno de ${nomSeguro}" class="w-9 h-9 rounded-xl bg-[#f4f5f0] hover:bg-[#ebede6] border border-[#c8cec0] text-[#1a201c] font-bold text-base flex items-center justify-center cursor-pointer active:scale-90">-</button>
                    <span class="text-sm font-bold w-6 text-center text-[#1a201c] tabular-nums">${item.cantidad}</span>
                    <button type="button" onclick="modificarCantidadCarrito(${index}, 1)" aria-label="Sumar uno de ${nomSeguro}" class="w-9 h-9 rounded-xl bg-[#f4f5f0] hover:bg-[#ebede6] border border-[#c8cec0] text-[#1a201c] font-bold text-base flex items-center justify-center cursor-pointer active:scale-90">+</button>
                </div>
                <span class="text-sm font-bold text-[#1a201c] w-16 text-right tabular-nums shrink-0">S/ ${subtotal.toFixed(2)}</span>
                <button type="button" onclick="eliminarItemCarrito(${index})" aria-label="Eliminar ${nomSeguro} de la cesta" class="w-9 h-9 rounded-xl text-[#b91c1c] hover:bg-[#fef2f2] flex items-center justify-center text-sm active:scale-90 cursor-pointer shrink-0">
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                </button>
            </div>
        `;
    });

    contenedor.innerHTML = html;
    grandTotalEl.innerText = `S/ ${total.toFixed(2)}`;
    calcularVuelto();
}

function modificarCantidadCarrito(index, delta) {
    if (!carrito[index]) return;
    carrito[index].cantidad += delta;
    if (carrito[index].cantidad <= 0) {
        carrito.splice(index, 1);
    }
    actualizarVistasCarrito();
}

function eliminarItemCarrito(index) {
    if (!carrito[index]) return;
    carrito.splice(index, 1);
    actualizarVistasCarrito();
}

function vaciarCarrito() {
    carrito = [];
    actualizarVistasCarrito();
    mostrarToast("Cesta vaciada", "fa-trash-can", "text-slate-500");
}

function seleccionarMetodoPago(metodo) {
    metodoPagoActual = metodo;
    document.querySelectorAll('.metodo-pago-btn').forEach(btn => {
        btn.className = 'metodo-pago-btn min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold bg-white text-[#434d46] border border-[#c8cec0] cursor-pointer transition-all';
    });
    const sel = document.getElementById(`metodo-${metodo}`);
    if (sel) sel.className = 'metodo-pago-btn min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold bg-[#234d38] text-white shadow-xs cursor-pointer transition-all';

    const seccionVuelto = document.getElementById('seccion-vuelto');
    if (metodo === 'Efectivo') seccionVuelto.classList.remove('hidden');
    else seccionVuelto.classList.add('hidden');
}

function calcularVuelto() {
    if (metodoPagoActual !== 'Efectivo') return;
    const total = carrito.reduce((acc, p) => acc + (p.cantidad * p.precio), 0);
    const pagaCon = parseFloat(document.getElementById('input-pago-con')?.value || 0);
    const display = document.getElementById('display-vuelto');
    if (!display) return;

    if (pagaCon >= total && total > 0) {
        const vuelto = pagaCon - total;
        display.innerText = `S/ ${vuelto.toFixed(2)}`;
        display.className = "text-xl font-bold text-[#1b3a2b] tabular-nums font-display";
    } else if (pagaCon > 0 && pagaCon < total) {
        display.innerText = `Falta S/ ${(total - pagaCon).toFixed(2)}`;
        display.className = "text-sm font-bold text-[#b91c1c] tabular-nums";
    } else {
        display.innerText = "S/ 0.00";
        display.className = "text-xl font-bold text-[#5a655d] tabular-nums font-display";
    }
}

function ponerPagoRapido(monto) {
    const input = document.getElementById('input-pago-con');
    if (input) {
        input.value = monto;
        calcularVuelto();
    }
}

async function cobrarYFinalizarVenta() {
    if (carrito.length === 0) {
        mostrarToast("La cesta está vacía", "fa-triangle-exclamation", "text-amber-500");
        return;
    }

    const total = carrito.reduce((acc, p) => acc + (p.cantidad * p.precio), 0);
    const costoTotal = carrito.reduce((acc, p) => acc + (p.cantidad * (p.precioCosto || 0)), 0);
    const ganancia = total - costoTotal;
    const rawPago = document.getElementById('input-pago-con')?.value?.trim();
    const pagaCon = rawPago ? parseFloat(rawPago) : total;
    if (metodoPagoActual === 'Efectivo' && rawPago && (isNaN(pagaCon) || pagaCon < total)) {
        mostrarToast(`Monto insuficiente (falta S/ ${Math.max(0, total - (pagaCon || 0)).toFixed(2)})`, "fa-triangle-exclamation", "text-rose-600");
        document.getElementById('input-pago-con')?.focus();
        return;
    }
    const vuelto = Math.max(0, pagaCon - total);

    const ahora = new Date();
    const ticketId = 'T-' + ahora.getTime().toString().slice(-6);

    const nuevaVenta = {
        id: ticketId,
        fecha: normalizarCadenaFecha(ahora.toLocaleDateString('es-PE')),
        hora: ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
        items: JSON.parse(JSON.stringify(carrito)),
        total: total,
        costoTotal: costoTotal,
        ganancia: ganancia,
        metodoPago: metodoPagoActual,
        estado: 'Completada',
        pagaCon: pagaCon,
        vuelto: vuelto
    };

    // 1. Descontar stock de inventario local y Sheets
    carrito.forEach(item => {
        if (!item.esManual && inventario[item.codigo]) {
            inventario[item.codigo].stock = Math.max(0, inventario[item.codigo].stock - item.cantidad);
            enviarSheets({
                accion: "actualizarStock",
                codigo: item.codigo,
                delta: -item.cantidad
            });
        }
    });

    // 2. Guardar en historial de caja local
    historialVentas.unshift(nuevaVenta);
    localStorage.setItem('bodega_historial_ventas', JSON.stringify(historialVentas));
    localStorage.setItem('bodega_sheets_cache', JSON.stringify(inventario));

    // 3. Enviar registro de venta a Sheets (Con nombres y códigos separados)
    enviarSheets({
        accion: "registrarVenta",
        venta: {
            id: nuevaVenta.id,
            fecha: nuevaVenta.fecha,
            hora: nuevaVenta.hora,
            total: nuevaVenta.total,
            ganancia: nuevaVenta.ganancia,
            metodoPago: nuevaVenta.metodoPago,
            detalle: nuevaVenta.items.map(i => `${i.nombre} (x${i.cantidad})`).join(', '),
            codigos: nuevaVenta.items.map(i => `${i.codigo || 'SIN-CODIGO'} (x${i.cantidad})`).join(', ')
        }
    });

    ultimoTicketEmitido = nuevaVenta;
    cerrarModalCarrito();
    carrito = [];
    actualizarVistasCarrito();
    actualizarBadge();
    renderizarInventario();

    if (productoSeleccionado && inventario[productoSeleccionado]) {
        mostrarDetallesProducto(productoSeleccionado);
    }

    mostrarToast(`Venta #${nuevaVenta.id} completada`, "fa-circle-check", "text-emerald-700");
    abrirModalTicket(nuevaVenta);
}

function abrirModalTicket(venta) {
    ultimoTicketEmitido = venta;
    const montoEl = document.getElementById('ticket-gran-monto');
    const badgeIcon = document.getElementById('ticket-badge-icono');
    const badgeEstado = document.getElementById('ticket-badge-estado');
    const subFecha = document.getElementById('ticket-subtitulo-fecha');
    const cuerpo = document.getElementById('ticket-cuerpo');

    if (montoEl) montoEl.innerText = `S/ ${Number(venta.total).toFixed(2)}`;
    if (subFecha) subFecha.innerText = `${venta.fecha} • ${venta.hora}`;

    if (venta.metodoPago === 'Yape') {
        if (badgeIcon) {
            badgeIcon.className = "w-12 h-12 rounded-full bg-purple-500/15 text-purple-600 flex items-center justify-center mx-auto text-xl shadow-inner border border-purple-500/20";
            badgeIcon.innerHTML = '<i class="fa-solid fa-mobile-screen"></i>';
        }
        if (badgeEstado) {
            badgeEstado.innerText = "¡Yape Recibido!";
            badgeEstado.className = "inline-block text-[10px] font-bold uppercase tracking-wider text-purple-700 bg-purple-100/90 px-3 py-1 rounded-full";
        }
    } else if (venta.metodoPago === 'Tarjeta') {
        if (badgeIcon) {
            badgeIcon.className = "w-12 h-12 rounded-full bg-blue-500/15 text-blue-600 flex items-center justify-center mx-auto text-xl shadow-inner border border-blue-500/20";
            badgeIcon.innerHTML = '<i class="fa-solid fa-credit-card"></i>';
        }
        if (badgeEstado) {
            badgeEstado.innerText = "¡Pago con Tarjeta!";
            badgeEstado.className = "inline-block text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100/90 px-3 py-1 rounded-full";
        }
    } else {
        if (badgeIcon) {
            badgeIcon.className = "w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center mx-auto text-xl shadow-inner border border-emerald-500/20";
            badgeIcon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
        }
        if (badgeEstado) {
            badgeEstado.innerText = "¡Pago en Efectivo!";
            badgeEstado.className = "inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-3 py-1 rounded-full";
        }
    }

    let itemsHtml = (venta.items || []).map(it => `
        <div class="flex justify-between items-center py-1.5 border-b border-slate-200/70 last:border-b-0" style="padding-top: 5px; padding-bottom: 5px;">
            <div class="min-w-0 pr-3">
                <div class="font-bold text-slate-800 text-[12px] truncate" style="line-height: 1.6; letter-spacing: 0px; padding-top: 2px;">${escaparHtml(it.nombre)}</div>
                <div class="text-[10px] text-slate-500 font-semibold" style="line-height: 1.4;">${Number(it.cantidad || 1)}x S/ ${Number(it.precio || 0).toFixed(2)}</div>
            </div>
            <div class="font-extrabold text-slate-900 text-xs shrink-0" style="line-height: 1.6; letter-spacing: 0px;">S/ ${(Number(it.precio || 0) * Number(it.cantidad || 1)).toFixed(2)}</div>
        </div>
    `).join('');

    cuerpo.innerHTML = `
        <div class="flex justify-between items-center text-[11px] pb-1.5 border-b border-slate-200/60 font-semibold text-slate-500" style="line-height: 1.5;">
            <span>N° de Operación</span>
            <span class="font-mono font-bold text-slate-800">${venta.id}</span>
        </div>
        <div class="flex justify-between items-center text-[11px] pb-1.5 border-b border-slate-200/60 font-semibold text-slate-500" style="line-height: 1.5;">
            <span>Método de pago</span>
            <span class="font-bold ${venta.metodoPago === 'Yape' ? 'text-purple-700' : (venta.metodoPago === 'Tarjeta' ? 'text-blue-700' : 'text-emerald-700')}">${venta.metodoPago}</span>
        </div>

        <div class="pt-1 space-y-0.5">
            <span class="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Detalle de Artículos</span>
            ${itemsHtml}
        </div>

        ${venta.metodoPago === 'Efectivo' && venta.pagaCon > venta.total ? `
        <div class="border-t border-slate-200/60 pt-2 flex justify-between text-[11px] font-bold text-slate-600" style="line-height: 1.5;">
            <span>Pagó con: S/ ${Number(venta.pagaCon).toFixed(2)}</span>
            <span class="text-emerald-700 font-extrabold">Vuelto: S/ ${Number(venta.vuelto || 0).toFixed(2)}</span>
        </div>` : ''}
    `;

    document.getElementById('modal-ticket').classList.remove('hidden');
}

async function generarBlobVoucher() {
    const voucherElement = document.getElementById('ticket-card-exportable');
    if (!voucherElement) return null;

    const canvas = await html2canvas(voucherElement, {
        scale: 3, // Calidad nítida HD
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        onclone: (clonedDoc) => {
            const el = clonedDoc.getElementById('ticket-card-exportable');
            if (el) {
                el.style.fontFamily = "Arial, sans-serif";
                el.style.letterSpacing = "0px";
                el.style.transform = "none";
                el.style.boxShadow = "none";

                const allNodes = el.querySelectorAll('*');
                allNodes.forEach(node => {
                    node.style.letterSpacing = "0px";
                    if (node.tagName === 'DIV' || node.tagName === 'SPAN' || node.tagName === 'P') {
                        node.style.lineHeight = "1.55";
                    }
                });
            }
        }
    });

    return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
}

async function compartirTicketComoImagen() {
    if (!ultimoTicketEmitido) return;
    const btn = document.getElementById('btn-compartir-voucher');
    const originalHTML = btn.innerHTML;

    try {
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Generando imagen...`;

        const blob = await generarBlobVoucher();
        if (!blob) throw new Error("No se pudo generar la imagen");

        const fileName = `Voucher-${ultimoTicketEmitido.id}.png`;
        const file = new File([blob], fileName, { type: 'image/png' });

        // 1. En móviles (iOS/Android): Compartir archivo PNG nativamente directo a WhatsApp
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
                files: [file],
                title: `Voucher #${ultimoTicketEmitido.id} - Bodega & Ropa`,
                text: `Comprobante de compra #${ultimoTicketEmitido.id} (S/ ${Number(ultimoTicketEmitido.total).toFixed(2)})`
            });
            mostrarToast("Voucher compartido", "fa-circle-check", "text-emerald-600");
        } else {
            // 2. En computadora: Copiar imagen al portapapeles y descargar respaldo
            let copiado = false;
            try {
                if (navigator.clipboard && window.ClipboardItem) {
                    await navigator.clipboard.write([
                        new ClipboardItem({ 'image/png': blob })
                    ]);
                    copiado = true;
                }
            } catch (clipErr) {
                copiado = false;
            }

            const link = document.createElement('a');
            link.download = fileName;
            link.href = URL.createObjectURL(blob);
            link.click();

            if (copiado) {
                mostrarToast("¡Imagen copiada! Pégala (Ctrl+V) en WhatsApp", "fa-copy", "text-emerald-600");
            } else {
                mostrarToast("Imagen descargada. Abriendo WhatsApp...", "fa-image", "text-emerald-600");
            }

            setTimeout(() => {
                compartirTicketWhatsAppTexto();
            }, 800);
        }
    } catch (error) {
        if (error.name !== 'AbortError') {
            mostrarToast("Enviando como mensaje...", "fa-brands fa-whatsapp", "text-emerald-600");
            compartirTicketWhatsAppTexto();
        }
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
    }
}

async function descargarTicketImagen() {
    if (!ultimoTicketEmitido) return;
    try {
        const blob = await generarBlobVoucher();
        if (!blob) return;

        const link = document.createElement('a');
        link.download = `Voucher-${ultimoTicketEmitido.id}.png`;
        link.href = URL.createObjectURL(blob);
        link.click();
        mostrarToast("Imagen guardada en tu dispositivo", "fa-download", "text-emerald-600");
    } catch (e) {
        mostrarToast("Error al guardar imagen", "fa-triangle-exclamation", "text-rose-500");
    }
}

function compartirTicketWhatsAppTexto() {
    if (!ultimoTicketEmitido) return;
    const v = ultimoTicketEmitido;
    const emojiPago = v.metodoPago === 'Yape' ? '💜' : (v.metodoPago === 'Tarjeta' ? '💳' : '💵');

    let msg = `*VOUCHER DE VENTA - BODEGA & ROPA* ✅\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `*Monto Total:* S/ ${Number(v.total).toFixed(2)}\n`;
    msg += `*Operación:* ${v.id}\n`;
    msg += `*Fecha:* ${v.fecha} - ${v.hora}\n`;
    msg += `*Método:* ${emojiPago} ${v.metodoPago}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `*Artículos:*\n`;
    (v.items || []).forEach(i => {
        msg += `• ${i.nombre} (${i.cantidad} un.) = S/ ${(Number(i.precio || 0) * Number(i.cantidad || 1)).toFixed(2)}\n`;
    });
    if (v.metodoPago === 'Efectivo' && v.vuelto > 0) {
        msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
        msg += `Pagó con: S/ ${Number(v.pagaCon).toFixed(2)} | *Vuelto: S/ ${Number(v.vuelto).toFixed(2)}*\n`;
    }
    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `¡Muchas gracias por su preferencia! ✨`;

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
}

function cerrarModalTicket() {
    document.getElementById('modal-ticket').classList.add('hidden');
}

function renderizarCajaYHistorial() {
    const ventasHoy = historialVentas.filter(v => esFechaDeHoy(v.fecha));
    const ventasValidasHoy = ventasHoy.filter(v => v.estado !== 'ANULADA');

    const totalRecaudado = ventasValidasHoy.reduce((acc, v) => acc + Number(v.total || 0), 0);
    const totalGanancia = ventasValidasHoy.reduce((acc, v) => acc + Number(v.ganancia || 0), 0);
    const totalArticulos = ventasValidasHoy.reduce((acc, v) => acc + (v.items || []).reduce((a, i) => a + Number(i.cantidad || 0), 0), 0);

    const pagoEfectivo = ventasValidasHoy.filter(v => v.metodoPago === 'Efectivo').reduce((acc, v) => acc + Number(v.total || 0), 0);
    const pagoYape = ventasValidasHoy.filter(v => v.metodoPago === 'Yape').reduce((acc, v) => acc + Number(v.total || 0), 0);
    const pagoTarjeta = ventasValidasHoy.filter(v => v.metodoPago === 'Tarjeta').reduce((acc, v) => acc + Number(v.total || 0), 0);

    document.getElementById('caja-total-recaudado').innerText = `S/ ${totalRecaudado.toFixed(2)}`;
    document.getElementById('caja-total-tickets').innerText = ventasValidasHoy.length;
    document.getElementById('caja-total-ganancia').innerText = `S/ ${totalGanancia.toFixed(2)}`;
    document.getElementById('caja-total-articulos').innerText = `${totalArticulos} un.`;

    document.getElementById('caja-pago-efectivo').innerText = `S/ ${pagoEfectivo.toFixed(2)}`;
    document.getElementById('caja-pago-yape').innerText = `S/ ${pagoYape.toFixed(2)}`;
    document.getElementById('caja-pago-tarjeta').innerText = `S/ ${pagoTarjeta.toFixed(2)}`;
    document.getElementById('caja-contador-ventas-sub').innerText = `${ventasValidasHoy.length} activas (${ventasHoy.length} total)`;

    const lista = document.getElementById('lista-historial-ventas');
    if (!lista) return;

    if (ventasHoy.length === 0) {
        lista.innerHTML = `
            <div class="text-center py-8 px-4 text-[#5a655d]">
                <div class="w-12 h-12 rounded-2xl bg-[#f4f5f0] border border-[#dfe3d9] flex items-center justify-center mx-auto mb-2.5 text-[#5a655d] text-xl">
                    <i class="fa-solid fa-receipt" aria-hidden="true"></i>
                </div>
                <p class="text-sm font-bold text-[#1a201c]">Aún no hay ventas hoy</p>
                <p class="text-xs text-[#5a655d] mt-1">Cuando cobres desde la pestaña Venta, aparecerán aquí.</p>
            </div>`;
        return;
    }

    lista.innerHTML = ventasHoy.map(v => {
        const esAnulada = v.estado === 'ANULADA';
        const detalleTexto = escaparHtml((v.items || []).map(it => `${it.nombre} x${it.cantidad}`).join(', ') || v.detalle || 'Venta');
        const idAttr = escaparJsAttr(v.id);
        const idHtml = escaparHtml(v.id);
        const horaHtml = escaparHtml(v.hora);
        const metodoHtml = escaparHtml(v.metodoPago);

        return `
        <div class="bg-white p-3.5 rounded-2xl flex items-center justify-between gap-3 border transition-colors ${esAnulada ? 'border-[#fecaca] bg-[#fef2f2]/60 opacity-80' : 'border-[#dfe3d9] hover:border-[#c3dfd0] hover:bg-[#f3f9f5]/40'}">
            <!-- Área clickeable para abrir el detalle y voucher de la venta -->
            <button type="button" class="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer" onclick="verDetalleVentaHistorial('${idAttr}')" title="Ver o reenviar comprobante">
                <span class="w-10 h-10 rounded-xl ${esAnulada ? 'bg-[#fee2e2] text-[#b91c1c]' : 'bg-[#e6f2eb] text-[#1b3a2b]'} flex items-center justify-center text-sm shrink-0">
                    <i class="fa-solid ${esAnulada ? 'fa-ban' : 'fa-receipt'}" aria-hidden="true"></i>
                </span>
                <span class="min-w-0 block">
                    <span class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm font-bold ${esAnulada ? 'line-through text-[#5a655d]' : 'text-[#1a201c]'} truncate">Venta #${idHtml} (${horaHtml})</span>
                        ${esAnulada ? '<span class="text-[11px] font-bold text-[#b91c1c] bg-[#fee2e2] px-2 py-0.5 rounded-md">Anulada</span>' : '<span class="text-[11px] font-bold text-[#1b3a2b] bg-[#e6f2eb] px-2 py-0.5 rounded-md">Ver ticket</span>'}
                    </span>
                    <span class="block text-xs text-[#5a655d] truncate font-medium mt-0.5">
                        ${detalleTexto}
                    </span>
                </span>
            </button>

            <div class="flex items-center gap-2.5 shrink-0">
                <div class="text-right cursor-pointer" onclick="verDetalleVentaHistorial('${idAttr}')">
                    <span class="text-base font-bold tabular-nums font-display ${esAnulada ? 'line-through text-[#5a655d]' : 'text-[#1b3a2b]'} block">S/ ${Number(v.total).toFixed(2)}</span>
                    <span class="text-[11px] font-bold text-[#434d46] bg-[#f4f5f0] border border-[#dfe3d9] px-2 py-0.5 rounded-md">${metodoHtml}</span>
                </div>
                ${!esAnulada ? `
                <button type="button" onclick="event.stopPropagation(); abrirModalAnularVenta('${idAttr}')" aria-label="Anular venta ${idHtml}" title="Anular venta y reponer stock" class="w-10 h-10 rounded-xl btn-danger-soft flex items-center justify-center text-sm cursor-pointer">
                    <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
                </button>` : ''}
            </div>
        </div>
    `;
    }).join('');
}

function verDetalleVentaHistorial(ticketId) {
    const v = historialVentas.find(x => x.id === ticketId);
    if (!v) return;
    abrirModalTicket(v);
}

function abrirModalAnularVenta(ticketId) {
    const v = historialVentas.find(x => x.id === ticketId);
    if (!v) return;
    ventaAAnularPendiente = v;

    document.getElementById('anular-venta-subtitulo').innerText = `Operación #${v.id} • Monto: S/ ${Number(v.total).toFixed(2)}`;
    const contenedorItems = document.getElementById('anular-venta-detalle-items');
    contenedorItems.innerHTML = (v.items || []).map(it => `<div>• ${it.nombre} <b class="text-emerald-700">(+${it.cantidad} un.)</b></div>`).join('');

    document.getElementById('modal-anular-venta').classList.remove('hidden');
}

function cerrarModalAnularVenta() {
    ventaAAnularPendiente = null;
    document.getElementById('modal-anular-venta').classList.add('hidden');
}

async function ejecutarAnulacionVentaConfirmada() {
    if (!ventaAAnularPendiente) return;
    const venta = ventaAAnularPendiente;
    cerrarModalAnularVenta();

    // 1. Marcar como ANULADA localmente
    venta.estado = 'ANULADA';
    localStorage.setItem('bodega_historial_ventas', JSON.stringify(historialVentas));

    // 2. Reponer stock de los productos vendidos
    (venta.items || []).forEach(it => {
        let producto = null;
        if (it.codigo && inventario[it.codigo]) {
            producto = inventario[it.codigo];
        } else {
            producto = Object.values(inventario).find(p => normalizarTexto(p.nombre) === normalizarTexto(it.nombre));
        }

        if (producto) {
            producto.stock += it.cantidad;
            enviarSheets({
                accion: "actualizarStock",
                codigo: producto.codigo,
                delta: it.cantidad
            });
        }
    });

    localStorage.setItem('bodega_sheets_cache', JSON.stringify(inventario));

    // 3. Notificar anulación a Sheets
    enviarSheets({
        accion: "anularVenta",
        ticketId: venta.id
    });

    actualizarBadge();
    renderizarInventario();
    renderizarCajaYHistorial();
    if (productoSeleccionado && inventario[productoSeleccionado]) {
        mostrarDetallesProducto(productoSeleccionado);
    }

    mostrarToast(`Venta #${venta.id} anulada y stock repuesto`, "fa-rotate-left", "text-amber-600");
}

function abrirModalConfirmarReinicioCaja() {
    document.getElementById('modal-confirmar-reinicio-caja').classList.remove('hidden');
}

function cerrarModalConfirmarReinicioCaja() {
    document.getElementById('modal-confirmar-reinicio-caja').classList.add('hidden');
}

function ejecutarReinicioCajaConfirmado() {
    historialVentas = [];
    localStorage.setItem('bodega_historial_ventas', JSON.stringify(historialVentas));
    cerrarModalConfirmarReinicioCaja();
    renderizarCajaYHistorial();
    mostrarToast("Caja diaria reiniciada", "fa-arrows-rotate", "text-slate-700");
}

function exportarReporteVentas() {
    const hoy = new Date().toLocaleDateString('es-PE');
    const ventasHoy = historialVentas.filter(v => esFechaDeHoy(v.fecha));
    const ventasValidas = ventasHoy.filter(v => v.estado !== 'ANULADA');
    const total = ventasValidas.reduce((acc, v) => acc + Number(v.total || 0), 0);

    let txt = `*CIERRE DE CAJA DIARIO - MI TIENDA*\nFecha: ${hoy}\nTotal Recaudado: S/ ${total.toFixed(2)}\nVentas: ${ventasValidas.length}\n------------------\n`;
    ventasValidas.forEach(v => {
        txt += `#${v.id} (${v.hora}) - S/ ${Number(v.total).toFixed(2)} [${v.metodoPago}]\n`;
    });

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(txt)}`;
    window.open(url, '_blank');
}

