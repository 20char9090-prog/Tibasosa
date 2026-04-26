// ==================== DATOS GLOBALES ====================
var datos = { clientes: [], transacciones: [] };

// ==================== HELPERS ====================
function generarId() {
  return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function fmt(n) {
  return '$' + parseFloat(n).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function calcularSaldo(clienteId) {
  var saldo = 0;
  datos.transacciones.forEach(function(t) {
    if (t.clienteId === clienteId) {
      saldo += t.tipo === 'consumo' ? parseFloat(t.monto) : -parseFloat(t.monto);
    }
  });
  return saldo;
}

function toast(msg, tipo) {
  var el = document.getElementById('toast');
  el.className = 'toast ' + (tipo || 'success') + ' show';
  el.innerHTML = '<i class="fas fa-' + (tipo === 'error' ? 'times-circle' : tipo === 'warning' ? 'exclamation-triangle' : 'check-circle') + '"></i> ' + msg;
  setTimeout(function() { el.classList.remove('show'); }, 3000);
}

function fechaActual() {
  var now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function getCliente(id) {
  return datos.clientes.find(function(c) { return c.id === id; }) || null;
}

// ==================== PERSISTENCIA ====================
function cargarDatos() {
  try {
    var d = localStorage.getItem('cafeteriaDatos');
    if (d) datos = JSON.parse(d);
  } catch(e) {
    datos = { clientes: [], transacciones: [] };
  }
}

function guardarDatos() {
  try {
    localStorage.setItem('cafeteriaDatos', JSON.stringify(datos));
  } catch(e) {
    toast('Error al guardar datos', 'error');
  }
  actualizarUI();
}

// ==================== NAVEGACIÓN ====================
function showTab(event, id) {
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  document.querySelectorAll('.section').forEach(function(s) { s.classList.remove('active'); });
  if (event && event.currentTarget) event.currentTarget.classList.add('active');
  document.getElementById(id).classList.add('active');
}

// ==================== CLIENTES ====================
function guardarCliente() {
  var nombre = document.getElementById('cliNombre').value.trim();
  if (!nombre) { toast('El nombre del cliente es obligatorio', 'error'); return; }

  datos.clientes.push({
    id: generarId(),
    nombre: nombre,
    telefono: document.getElementById('cliTel').value.trim(),
    direccion: document.getElementById('cliDir').value.trim(),
    fechaRegistro: new Date().toISOString()
  });

  guardarDatos();
  document.getElementById('cliNombre').value = '';
  document.getElementById('cliTel').value = '';
  document.getElementById('cliDir').value = '';
  toast('Cliente "' + nombre + '" registrado exitosamente');
}

function renderClientes() {
  var container = document.getElementById('listaClientes');
  var q = (document.getElementById('buscarCliente').value || '').toLowerCase();

  var filtrados = datos.clientes.filter(function(c) {
    return c.nombre.toLowerCase().includes(q) || (c.telefono && c.telefono.includes(q));
  });

  if (!filtrados.length) {
    container.innerHTML = '<div class="empty" style="grid-column:1/-1"><i class="fas fa-users"></i><h3>No hay clientes registrados</h3><p>Comienza agregando un nuevo cliente arriba</p></div>';
    return;
  }

  container.innerHTML = filtrados.map(function(c) {
    var saldo = calcularSaldo(c.id);
    var txs = datos.transacciones.filter(function(t) { return t.clienteId === c.id; });
    var ultima = txs.length ? new Date(txs[txs.length - 1].fecha).toLocaleDateString('es-CO') : 'Sin movimientos';
    var claseCard = saldo > 0 ? 'deuda' : 'pagado';
    var claseSaldo = saldo > 0 ? 'rojo' : 'verde';
    var badge = saldo <= 0
      ? '<span class="badge badge-ok">Al día</span>'
      : saldo > 100000
        ? '<span class="badge badge-high">Deuda Alta</span>'
        : '<span class="badge badge-partial">Pendiente</span>';

    return '<div class="cliente-card ' + claseCard + '">' +
      '<div class="cli-head"><div class="cli-name">' + c.nombre + '</div>' + badge + '</div>' +
      '<div class="cli-info">' +
        '<div><i class="fas fa-phone"></i> ' + (c.telefono || 'Sin teléfono') + '</div>' +
        '<div><i class="fas fa-map-marker-alt"></i> ' + (c.direccion || 'Sin dirección') + '</div>' +
        '<div><i class="fas fa-clock"></i> Último movimiento: ' + ultima + '</div>' +
      '</div>' +
      '<div class="cli-saldo-label">Saldo Pendiente</div>' +
      '<div class="cli-saldo ' + claseSaldo + '">' + fmt(saldo) + '</div>' +
      '<div class="cli-actions">' +
        '<button class="btn btn-primary" onclick="verEstadoCuenta(\'' + c.id + '\')"><i class="fas fa-file-alt"></i> Ver Cuenta</button>' +
        '<button class="btn btn-success" onclick="irAAbono(\'' + c.id + '\')"><i class="fas fa-hand-holding-usd"></i> Abonar</button>' +
        '<button class="btn btn-danger" onclick="eliminarCliente(\'' + c.id + '\')"><i class="fas fa-trash"></i></button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function eliminarCliente(clienteId) {
  var c = getCliente(clienteId);
  if (!c) return;
  var saldo = calcularSaldo(clienteId);
  var msg = saldo > 0
    ? '⚠️ Este cliente tiene saldo pendiente de ' + fmt(saldo) + '. ¿Eliminar igualmente?'
    : '¿Está seguro de eliminar a ' + c.nombre + '?';
  if (!confirm(msg)) return;

  datos.clientes = datos.clientes.filter(function(x) { return x.id !== clienteId; });
  datos.transacciones = datos.transacciones.filter(function(t) { return t.clienteId !== clienteId; });
  guardarDatos();
  toast('Cliente eliminado');
}

// ==================== SELECTS ====================
function renderSelects() {
  var opciones = '<option value="">-- Seleccione un cliente --</option>' +
    datos.clientes.map(function(c) {
      return '<option value="' + c.id + '">' + c.nombre + '</option>';
    }).join('');
  document.getElementById('selConsumo').innerHTML = opciones;
  document.getElementById('selAbono').innerHTML = opciones;
}

// ==================== CONSUMOS ====================
function guardarConsumo() {
  var clienteId = document.getElementById('selConsumo').value;
  if (!clienteId) { toast('Debe seleccionar un cliente', 'error'); return; }

  var monto = parseFloat(document.getElementById('montoConsumo').value);
  if (!monto || monto <= 0) { toast('Ingrese un monto válido', 'error'); return; }

  var desc = document.getElementById('descConsumo').value.trim();
  if (!desc) { toast('Ingrese una descripción', 'error'); return; }

  var fecha = document.getElementById('fechaConsumo').value;
  if (!fecha) { toast('Ingrese una fecha', 'error'); return; }

  datos.transacciones.push({ id: generarId(), clienteId: clienteId, tipo: 'consumo', descripcion: desc, monto: monto, fecha: fecha });
  guardarDatos();
  document.getElementById('selConsumo').value = '';
  document.getElementById('montoConsumo').value = '';
  document.getElementById('descConsumo').value = '';
  document.getElementById('fechaConsumo').value = fechaActual();
  toast('Consumo registrado por ' + fmt(monto));
}

// ==================== ABONOS ====================
function irAAbono(clienteId) {
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  document.getElementById('tab-abonos').classList.add('active');
  showTab(null, 'abonos');
  setTimeout(function() {
    document.getElementById('selAbono').value = clienteId;
    mostrarSaldoCliente(clienteId);
  }, 50);
}

function mostrarSaldoCliente(clienteId) {
  var info = document.getElementById('saldoClienteInfo');
  if (!clienteId) { info.style.display = 'none'; return; }
  var saldo = calcularSaldo(clienteId);
  var c = getCliente(clienteId);
  if (!c) { info.style.display = 'none'; return; }
  info.style.display = 'block';
  info.querySelector('.saldo-info').innerHTML =
    '<strong>' + c.nombre + '</strong> — Saldo pendiente: <strong style="color:' + (saldo > 0 ? 'var(--danger)' : 'var(--success)') + '">' + fmt(saldo) + '</strong>';
}

document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('selAbono').addEventListener('change', function() {
    mostrarSaldoCliente(this.value);
  });
});

function guardarAbono() {
  var clienteId = document.getElementById('selAbono').value;
  if (!clienteId) { toast('Debe seleccionar un cliente', 'error'); return; }

  var monto = parseFloat(document.getElementById('montoAbono').value);
  if (!monto || monto <= 0) { toast('Ingrese un monto válido', 'error'); return; }

  var fecha = document.getElementById('fechaAbono').value;
  if (!fecha) { toast('Ingrese una fecha', 'error'); return; }

  var saldo = calcularSaldo(clienteId);
  if (monto > saldo && saldo > 0) {
    if (!confirm('El abono (' + fmt(monto) + ') supera el saldo pendiente (' + fmt(saldo) + '). ¿Continuar?')) return;
  }

  var desc = document.getElementById('descAbono').value.trim() || 'Abono';
  datos.transacciones.push({ id: generarId(), clienteId: clienteId, tipo: 'abono', descripcion: desc, monto: monto, fecha: fecha });
  guardarDatos();

  var nuevoSaldo = calcularSaldo(clienteId);
  document.getElementById('selAbono').value = '';
  document.getElementById('montoAbono').value = '';
  document.getElementById('descAbono').value = '';
  document.getElementById('fechaAbono').value = fechaActual();
  document.getElementById('saldoClienteInfo').style.display = 'none';
  toast('Abono registrado. Saldo restante: ' + fmt(nuevoSaldo));
}

// ==================== TRANSACCIONES ====================
function renderTransacciones() {
  var tbody = document.getElementById('txBody');
  var q = (document.getElementById('buscarTx').value || '').toLowerCase();

  var filtradas = datos.transacciones.filter(function(t) {
    var c = getCliente(t.clienteId);
    return t.descripcion.toLowerCase().includes(q) || (c && c.nombre.toLowerCase().includes(q));
  }).sort(function(a, b) { return new Date(b.fecha) - new Date(a.fecha); });

  if (!filtradas.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px"><i class="fas fa-receipt" style="font-size:2rem;color:var(--accent);display:block;margin-bottom:10px"></i>No hay transacciones</td></tr>';
    return;
  }

  tbody.innerHTML = filtradas.map(function(t) {
    var c = getCliente(t.clienteId);
    var fecha = new Date(t.fecha).toLocaleString('es-CO');
    var signo = t.tipo === 'consumo' ? '+' : '-';
    var claseMonto = t.tipo === 'consumo' ? 'monto-debe' : 'monto-haber';
    return '<tr>' +
      '<td>' + fecha + '</td>' +
      '<td>' + (c ? c.nombre : '<em style="color:var(--text-muted)">Cliente eliminado</em>') + '</td>' +
      '<td><span class="tx-tipo ' + t.tipo + '">' + t.tipo.toUpperCase() + '</span></td>' +
      '<td>' + t.descripcion + '</td>' +
      '<td class="' + claseMonto + '">' + signo + fmt(t.monto) + '</td>' +
      '<td><div class="td-actions">' +
        '<button class="btn btn-warning" onclick="editarTx(\'' + t.id + '\')"><i class="fas fa-edit"></i></button>' +
        '<button class="btn btn-danger" onclick="eliminarTx(\'' + t.id + '\')"><i class="fas fa-trash"></i></button>' +
      '</div></td>' +
    '</tr>';
  }).join('');
}

function eliminarTx(id) {
  if (!confirm('¿Eliminar esta transacción? Esta acción no se puede deshacer.')) return;
  datos.transacciones = datos.transacciones.filter(function(t) { return t.id !== id; });
  guardarDatos();
  toast('Transacción eliminada', 'warning');
}

function editarTx(id) {
  var t = datos.transacciones.find(function(x) { return x.id === id; });
  if (!t) return;
  document.getElementById('editId').value = t.id;
  document.getElementById('editDesc').value = t.descripcion;
  document.getElementById('editMonto').value = t.monto;
  document.getElementById('editFecha').value = t.fecha;
  document.getElementById('modalEdit').classList.add('active');
}

function guardarEdit() {
  var id = document.getElementById('editId').value;
  var t = datos.transacciones.find(function(x) { return x.id === id; });
  if (!t) return;
  t.descripcion = document.getElementById('editDesc').value.trim();
  t.monto = parseFloat(document.getElementById('editMonto').value);
  t.fecha = document.getElementById('editFecha').value;
  guardarDatos();
  closeModal('modalEdit');
  toast('Transacción actualizada');
}

// ==================== ESTADÍSTICAS ====================
function actualizarEstadisticas() {
  var totalClientes = datos.clientes.length;
  var activas = 0;
  var totalConsumos = 0;
  var totalAbonos = 0;

  datos.clientes.forEach(function(c) {
    if (calcularSaldo(c.id) > 0) activas++;
  });

  datos.transacciones.forEach(function(t) {
    if (t.tipo === 'consumo') totalConsumos += parseFloat(t.monto);
    else totalAbonos += parseFloat(t.monto);
  });

  var saldo = totalConsumos - totalAbonos;

  document.getElementById('statClientes').textContent = totalClientes;
  document.getElementById('statActivas').textContent = activas;
  document.getElementById('statCobrar').textContent = fmt(Math.max(0, saldo));

  document.getElementById('rTotalConsumos').textContent = fmt(totalConsumos);
  document.getElementById('rTotalAbonos').textContent = fmt(totalAbonos);
  document.getElementById('rSaldo').textContent = fmt(Math.max(0, saldo));
  document.getElementById('rDeudores').textContent = activas;
}

// ==================== ESTADO DE CUENTA ====================
function verEstadoCuenta(clienteId) {
  var c = getCliente(clienteId);
  if (!c) return;

  var txs = datos.transacciones.filter(function(t) { return t.clienteId === clienteId; })
    .sort(function(a, b) { return new Date(b.fecha) - new Date(a.fecha); });

  var totalConsumos = 0, totalAbonos = 0;
  txs.forEach(function(t) {
    if (t.tipo === 'consumo') totalConsumos += parseFloat(t.monto);
    else totalAbonos += parseFloat(t.monto);
  });
  var saldo = totalConsumos - totalAbonos;

  var html = '<div class="ec-header">' +
    '<h3><i class="fas fa-user"></i> ' + c.nombre + '</h3>' +
    '<p><i class="fas fa-phone"></i> ' + (c.telefono || 'Sin teléfono') + '</p>' +
    '<p><i class="fas fa-map-marker-alt"></i> ' + (c.direccion || 'Sin dirección') + '</p>' +
    '</div>' +
    '<div class="ec-summary">' +
      '<div class="ec-item"><div class="label">Total Consumos</div><div class="val">' + fmt(totalConsumos) + '</div></div>' +
      '<div class="ec-item"><div class="label">Total Abonos</div><div class="val verde">' + fmt(totalAbonos) + '</div></div>' +
      '<div class="ec-item"><div class="label">Saldo Pendiente</div><div class="val ' + (saldo > 0 ? 'rojo' : 'verde') + '">' + fmt(saldo) + '</div></div>' +
    '</div>' +
    '<h4 style="margin-bottom:12px;color:var(--primary)"><i class="fas fa-history"></i> Historial de Movimientos</h4>' +
    '<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Monto</th></tr></thead><tbody>';

  if (txs.length) {
    html += txs.map(function(t) {
      return '<tr>' +
        '<td>' + new Date(t.fecha).toLocaleString('es-CO') + '</td>' +
        '<td><span class="tx-tipo ' + t.tipo + '">' + t.tipo.toUpperCase() + '</span></td>' +
        '<td>' + t.descripcion + '</td>' +
        '<td class="' + (t.tipo === 'consumo' ? 'monto-debe' : 'monto-haber') + '">' +
          (t.tipo === 'consumo' ? '+' : '-') + fmt(t.monto) + '</td>' +
      '</tr>';
    }).join('');
  } else {
    html += '<tr><td colspan="4" style="text-align:center;padding:20px">Sin movimientos</td></tr>';
  }

  html += '</tbody></table></div>';
  document.getElementById('contenidoCuenta').innerHTML = html;
  document.getElementById('modalCuenta').classList.add('active');
}

// ==================== MODALES ====================
function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

function closeModalOutside(event, id) {
  if (event.target === document.getElementById(id)) closeModal(id);
}

// ==================== UI GLOBAL ====================
function actualizarUI() {
  renderClientes();
  renderSelects();
  renderTransacciones();
  actualizarEstadisticas();
}

// ==================== INIT ====================
function inicializar() {
  cargarDatos();
  var f = fechaActual();
  document.getElementById('fechaConsumo').value = f;
  document.getElementById('fechaAbono').value = f;
  actualizarUI();
}

inicializar();
