import { Fragment, useEffect } from 'react';
import { PageLogic, usePageLogic } from '../lib/pageLogic.js';
import { sx } from '../lib/sx.js';
import Sidebar from '../components/Sidebar.jsx';
import { usuarioNombre, usuarioRol, usuarioIniciales } from '../lib/usuario.js';
import { listarConversaciones, crearConversacion, obtenerMensajes, enviarMensaje, buscarUsuarios, obtenerPerfil, subirArchivo, urlArchivo, listarGrupos, crearGrupo, obtenerMensajesGrupo, enviarMensajeGrupo } from '../lib/api.js';
import './Chat.css';

function formatearHora(fecha) {
  const d = new Date(fecha);
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatearFecha(fecha) {
  const d = new Date(fecha);
  const hoy = new Date();
  const ayer = new Date(hoy);
  ayer.setDate(ayer.getDate() - 1);

  if (d.toDateString() === hoy.toDateString()) return 'Hoy';
  if (d.toDateString() === ayer.toDateString()) return 'Ayer';
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function iniciales(nombre) {
  const partes = nombre.trim().split(/\s+/);
  return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
}

function avatarEstilo(tipo, size) {
  const estilos = {
    ceedi: 'background: #FF051E; color: #FFFFFF',
    prof: 'background: #FFFFFF; color: #8A1428; border: 1.5px solid #FF836C'
  };
  return `flex: none; width: ${size}px; height: ${size}px; box-sizing: border-box; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; ${estilos[tipo] || estilos.prof}`;
}

class Logic extends PageLogic {
  constructor(props) {
    super(props);
    this.state = {
      conversaciones: [],
      grupos: [],
      mensajes: {},
      sel: null,
      selTipo: null,
      q: '',
      filtro: 'todas',
      borrador: '',
      estado: 'revision',
      leidos: {},
      nuevos: [],
      crear: false,
      nNombre: '',
      nCorreo: '',
      nRol: 'Colaboradora CEEDi',
      errC: '',
      plegado: false,
      forzados: {},
      eliminadas: [],
      eliminar: null,
      avisoConv: '',
      deshacerAccion: null,
      detalle: null,
      cargandoConversaciones: false,
      cargandoMensajes: false,
      error: '',
      yoId: null,
      buscandoUsuarios: false,
      busquedaUsuarios: '',
      usuariosEncontrados: [],
      mostrarBuscador: false,
      archivosPendientes: [],
      subiendoArchivo: false,
      mostrarCrearGrupo: false,
      grupoNombre: '',
      grupoMiembros: [],
      buscandoMiembros: false,
      busquedaMiembros: '',
      miembrosEncontrados: []
    };
  }

  async buscarUsuarios(query) {
    if (!query || query.length < 2) {
      this.setState({ usuariosEncontrados: [], busquedaUsuarios: query });
      return;
    }
    this.setState({ buscandoUsuarios: true, busquedaUsuarios: query });
    try {
      const data = await buscarUsuarios(query);
      this.setState({ usuariosEncontrados: data || [], buscandoUsuarios: false });
    } catch (e) {
      this.setState({ usuariosEncontrados: [], buscandoUsuarios: false, error: e.message || 'Error al buscar usuarios' });
    }
  }

  async crearConversacionConUsuario(userId) {
    try {
      const conv = await crearConversacion(userId);
      if (conv?.id) {
        this.setState({ mostrarBuscador: false, busquedaUsuarios: '', usuariosEncontrados: [], sel: conv.id });
        await this.cargarMensajes(conv.id);
        await this.cargarConversaciones();
      }
    } catch (e) {
      this.setState({ error: e.message || 'Error al crear conversación' });
    }
  }

  abrirBuscador() {
    this.setState({ mostrarBuscador: true, busquedaUsuarios: '', usuariosEncontrados: [] });
  }

  cerrarBuscador() {
    this.setState({ mostrarBuscador: false, busquedaUsuarios: '', usuariosEncontrados: [] });
  }

  async cargarConversaciones() {
    this.setState({ cargandoConversaciones: true, error: '' });
    try {
      // Obtener ID del usuario actual
      const perfil = await obtenerPerfil();
      const yoId = perfil?.id;
      
      const data = await listarConversaciones();
      const conversaciones = data.map(c => {
        const otro = c.user_a?.id === yoId ? c.user_b : c.user_a;
        return {
          id: c.id,
          otroId: otro?.id,
          nombre: otro?.name || 'Usuario',
          rol: (otro?.role === 'ceedi' || otro?.role === 'tecnico') ? 'Colaborador CEEDi' : 'Docente UAO',
          tipo: (otro?.role === 'ceedi' || otro?.role === 'tecnico') ? 'ceedi' : 'prof',
          correo: otro?.email || '',
          dependencia: 'Centro de Excelencia en Docencia (CEEDi)',
          ext: '11452',
          comunes: 'Diseño Web, Gestión de Proyectos',
          hora: c.last_message_at ? formatearHora(c.last_message_at) : 'Ahora',
          grupo: c.last_message_at ? (new Date(c.last_message_at).toDateString() === new Date().toDateString() ? 'Hoy' : 'Anteriores') : 'Hoy',
          fecha: c.last_message_at ? formatearFecha(c.last_message_at) : 'Hoy',
          nuevos: 0,
          tema: c.last_message_text ? (c.last_message_text.length > 40 ? c.last_message_text.slice(0, 40) + '...' : c.last_message_text) : 'Conversación nueva',
          href: '#/mis-trayectorias',
          last_message_at: c.last_message_at
        };
      });
      this.setState({ conversaciones, yoId, cargandoConversaciones: false });
      if (conversaciones.length > 0 && !this.state.sel) {
        this.setState({ sel: conversaciones[0].id, selTipo: 'conversacion' });
        await this.cargarMensajes(conversaciones[0].id);
      }
      // Cargar grupos también
      await this.cargarGrupos();
    } catch (e) {
      this.setState({ error: e.message || 'Error al cargar conversaciones', cargandoConversaciones: false });
    }
  }

  async cargarGrupos() {
    try {
      const data = await listarGrupos();
      const grupos = (data || []).map(g => ({
        id: g.id,
        nombre: g.name,
        integrantes: g.members || [],
        totalIntegrantes: (g.members || []).length,
        hora: g.last_message_at ? formatearHora(g.last_message_at) : 'Ahora',
        grupo: g.last_message_at ? (new Date(g.last_message_at).toDateString() === new Date().toDateString() ? 'Hoy' : 'Anteriores') : 'Hoy',
        fecha: g.last_message_at ? formatearFecha(g.last_message_at) : 'Hoy',
        nuevos: 0,
        tema: g.last_message_text ? (g.last_message_text.length > 40 ? g.last_message_text.slice(0, 40) + '...' : g.last_message_text) : 'Grupo nuevo',
        href: '#/mis-trayectorias',
        last_message_at: g.last_message_at
      }));
      this.setState({ grupos });
    } catch (e) {
      // Silencioso, no fallar si grupos no existen aún
    }
  }

  async cargarMensajesGrupo(groupId) {
    if (this.state.cargandoMensajes) return;
    this.setState({ cargandoMensajes: true });
    try {
      const data = await obtenerMensajesGrupo(groupId);
      const yoId = this.state.yoId;
      const mensajes = data.map(m => ({
        yo: m.sender_id === yoId,
        senderName: m.sender_name || '',
        hora: formatearHora(m.sent_at),
        texto: m.message_text || '',
        adjunto: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0].split('/').pop() : null,
        path: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0] : null,
        peso: ''
      }));
      this.setState({ mensajes: { ...this.state.mensajes, [groupId]: mensajes }, cargandoMensajes: false });
    } catch (e) {
      this.setState({ error: e.message || 'Error al cargar mensajes', cargandoMensajes: false });
    }
  }

  async abrirGrupo(id) {
    const l = { ...this.state.leidos, [id]: true };
    this.setState({ sel: id, selTipo: 'grupo', borrador: '', leidos: l });
    await this.cargarMensajesGrupo(id);
  }

  abrirCrearGrupo() {
    this.setState({ mostrarCrearGrupo: true, grupoNombre: '', grupoMiembros: [], busquedaMiembros: '', miembrosEncontrados: [] });
  }

  cerrarCrearGrupo() {
    this.setState({ mostrarCrearGrupo: false, grupoNombre: '', grupoMiembros: [], busquedaMiembros: '', miembrosEncontrados: [] });
  }

  async buscarMiembros(query) {
    if (!query || query.length < 2) {
      this.setState({ miembrosEncontrados: [], busquedaMiembros: query });
      return;
    }
    this.setState({ buscandoMiembros: true, busquedaMiembros: query });
    try {
      const data = await buscarUsuarios(query);
      // Filtrar los ya seleccionados
      const yaSeleccionados = this.state.grupoMiembros.map(m => m.id);
      const filtrados = (data || []).filter(u => !yaSeleccionados.includes(u.id));
      this.setState({ miembrosEncontrados: filtrados, buscandoMiembros: false });
    } catch (e) {
      this.setState({ miembrosEncontrados: [], buscandoMiembros: false });
    }
  }

  agregarMiembro(usuario) {
    this.setState({ grupoMiembros: [...this.state.grupoMiembros, usuario], busquedaMiembros: '', miembrosEncontrados: [] });
  }

  quitarMiembro(index) {
    const miembros = [...this.state.grupoMiembros];
    miembros.splice(index, 1);
    this.setState({ grupoMiembros: miembros });
  }

  async guardarGrupo(ev) {
    ev.preventDefault();
    const nombre = (this.state.grupoNombre || '').trim();
    if (!nombre) { this.setState({ error: 'Escribe un nombre para el grupo.' }); return; }
    if (this.state.grupoMiembros.length < 1) { this.setState({ error: 'Agrega al menos un integrante.' }); return; }
    try {
      const memberIds = this.state.grupoMiembros.map(m => m.id);
      await crearGrupo(nombre, memberIds);
      this.setState({ mostrarCrearGrupo: false, grupoNombre: '', grupoMiembros: [], error: '' });
      await this.cargarGrupos();
    } catch (e) {
      this.setState({ error: e.message || 'Error al crear grupo' });
    }
  }

  async cargarMensajes(conversationId) {
    if (this.state.cargandoMensajes) return;
    this.setState({ cargandoMensajes: true });
    try {
      const data = await obtenerMensajes(conversationId);
      const yoId = this.state.yoId;
      const mensajes = data.map(m => ({
        yo: m.sender_id === yoId,
        hora: formatearHora(m.sent_at),
        texto: m.message_text || '',
        adjunto: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0].split('/').pop() : null,
        path: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0] : null,
        peso: ''
      }));
      this.setState({ mensajes: { ...this.state.mensajes, [conversationId]: mensajes }, cargandoMensajes: false });
    } catch (e) {
      this.setState({ error: e.message || 'Error al cargar mensajes', cargandoMensajes: false });
    }
  }

  async seleccionarArchivo(ev) {
    const files = Array.from(ev.target.files || []);
    if (files.length === 0) return;
    this.setState({ subiendoArchivo: true, error: '' });
    const subidos = [];
    try {
      for (const file of files) {
        const result = await subirArchivo(file);
        subidos.push({ path: result.path, name: result.name, size: result.size, type: result.type });
      }
      this.setState({ archivosPendientes: [...this.state.archivosPendientes, ...subidos], subiendoArchivo: false });
    } catch (e) {
      this.setState({ error: e.message || 'Error al subir archivo', subiendoArchivo: false });
    }
    ev.target.value = '';
  }

  quitarArchivo(index) {
    const archivos = [...this.state.archivosPendientes];
    archivos.splice(index, 1);
    this.setState({ archivosPendientes: archivos });
  }

  async enviar(ev) {
    ev.preventDefault();
    const texto = (this.state.borrador || '').trim();
    const archivos = this.state.archivosPendientes || [];
    if ((!texto && archivos.length === 0) || !this.state.sel) return;

    const selId = this.state.sel;
    const esGrupo = this.state.selTipo === 'grupo';
    const filePaths = archivos.map(a => a.path);
    const mensajesActuales = this.state.mensajes[selId] || [];
    const nuevoMensaje = { yo: true, hora: 'Ahora', texto, adjunto: archivos[0]?.name || null, path: archivos[0]?.path || null, peso: '' };

    this.setState({ borrador: '', archivosPendientes: [], mensajes: { ...this.state.mensajes, [selId]: [...mensajesActuales, nuevoMensaje] } });

    try {
      if (esGrupo) {
        await enviarMensajeGrupo(selId, texto, filePaths);
        const data = await obtenerMensajesGrupo(selId);
        const yoId = this.state.yoId;
        const mensajes = data.map(m => ({
          yo: m.sender_id === yoId,
          senderName: m.sender_name || '',
          hora: formatearHora(m.sent_at),
          texto: m.message_text || '',
          adjunto: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0].split('/').pop() : null,
          path: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0] : null,
          peso: ''
        }));
        this.setState({ mensajes: { ...this.state.mensajes, [selId]: mensajes } });
      } else {
        await enviarMensaje(selId, texto, filePaths);
        const data = await obtenerMensajes(selId);
        const yoId = this.state.yoId;
        const mensajes = data.map(m => ({
          yo: m.sender_id === yoId,
          hora: formatearHora(m.sent_at),
          texto: m.message_text || '',
          adjunto: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0].split('/').pop() : null,
          path: m.file_paths && m.file_paths.length > 0 ? m.file_paths[0] : null,
          peso: ''
        }));
        this.setState({ mensajes: { ...this.state.mensajes, [selId]: mensajes } });
      }
    } catch (e) {
      this.setState({ error: e.message || 'Error al enviar mensaje' });
    }
  }

  async abrirConversacion(id) {
    const l = { ...this.state.leidos, [id]: true };
    const fz = { ...this.state.forzados, [id]: false };
    this.setState({ sel: id, selTipo: 'conversacion', borrador: '', leidos: l, forzados: fz });
    await this.cargarMensajes(id);
  }

  renderValsPagina() {
    const self = this;
    const { conversaciones, grupos, mensajes, sel, selTipo, q, filtro, leidos, forzados, eliminadas, plegado, crear, nNombre, nCorreo, nRol, errC, detalle, nuevoContacto, buscandoUsuarios, busquedaUsuarios, usuariosEncontrados, mostrarBuscador, archivosPendientes, subiendoArchivo, mostrarCrearGrupo, grupoNombre, grupoMiembros, buscandoMiembros, busquedaMiembros, miembrosEncontrados } = this.state;

    const ini = iniciales;
    const av = avatarEstilo;

    const qLower = (q || '').toLowerCase();

    const todos = conversaciones
      .filter(c => eliminadas.indexOf(c.id) < 0)
      .map(c => {
        const ms = mensajes[c.id] || [];
        const nuevos = (forzados[c.id]) ? Math.max(1, c.nuevos || 0) : (leidos[c.id] ? 0 : (c.nuevos || 0));
        return { ...c, ms, nuevos };
      })
      .filter(c => {
        if (!c.ms.length && c.id !== sel) return false;
        if (filtro === 'sinleer' && !(c.nuevos > 0)) return false;
        if (!qLower) return true;
        const t = c.nombre + ' ' + c.tema + ' ' + c.ms.map(m => m.texto).join(' ');
        return t.toLowerCase().indexOf(qLower) >= 0;
      });

    const item = (c) => {
      const on = c.id === sel;
      const ultimo = c.ms[c.ms.length - 1];
      const hay = c.nuevos > 0 && (!on || !!forzados[c.id]);
      return {
        nombre: c.nombre, rol: c.rol, tema: c.tema, hora: c.hora, ini: ini(c.nombre),
        resumen: ultimo ? (ultimo.yo ? 'Tú: ' : '') + ultimo.texto : 'Aún no hay mensajes',
        resumenEstilo: 'flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; ' + (hay ? 'font-weight: 700' : ''),
        nuevos: c.nuevos, hayNuevos: hay, nuevosTexto: c.nuevos + ' mensajes sin leer',
        actual: on ? 'true' : 'false',
        avatar: av(c.tipo, 40),
        fila: 'display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 12px; border-radius: 12px; font-family: inherit; text-align: left; color: #8A1428; cursor: pointer; ' + (on ? 'background: #FBF5EC; border: 1.5px solid #FF051E' : 'background: #FFFFFF; border: 1.5px solid transparent'),
        abrir: () => self.abrirConversacion(c.id),
        sinNuevos: !hay,
        leidoLabel: (hay ? 'Marcar como leída' : 'Marcar como no leída') + ' la conversación con ' + c.nombre,
        leidoTitulo: hay ? 'Marcar como leída' : 'Marcar como no leída',
        alternarLeido: () => {
          const l0 = { ...self.state.leidos }, f0 = { ...self.state.forzados };
          const l = { ...l0 }, fz = { ...f0 };
          if (hay) { l[c.id] = true; fz[c.id] = false; } else { l[c.id] = false; fz[c.id] = true; }
          self.setState({ leidos: l, forzados: fz, avisoConv: hay ? 'Marcaste la conversación como leída.' : 'Marcaste la conversación como no leída.', deshacerAccion: { tipo: 'leido', leidos: l0, forzados: f0 } });
        },
        pedirEliminar: () => self.setState({ eliminar: c.id })
      };
    };

    const gruposChat = ['Hoy', 'Anteriores'].map(g => ({
      titulo: g,
      items: todos.filter(c => c.grupo === g).map(item)
    })).filter(g => g.items.length);

    const sinLeer = todos.filter(c => c.nuevos > 0).length;
    const filtros = [
      { id: 'todas', texto: 'Todas' },
      { id: 'sinleer', texto: 'Sin leer (' + sinLeer + ')' }
    ].map(f => {
      const on = self.state.filtro === f.id;
      return {
        texto: f.texto, on: on ? 'true' : 'false',
        estilo: 'min-height: 36px; padding: 0 14px; border-radius: 999px; font-family: inherit; font-size: 14px; cursor: pointer; ' + (on ? 'background: #8A1428; color: #FBF5EC; border: 1.5px solid #8A1428; font-weight: 700' : 'background: #FFFFFF; color: #8A1428; border: 1.5px solid #F1E4D3; font-weight: 600'),
        elegir: () => self.setState({ filtro: f.id })
      };
    });

    // Items de grupos
    const itemsGrupo = (g) => {
      const on = g.id === sel && selTipo === 'grupo';
      const ultimo = (mensajes[g.id] || [])[(mensajes[g.id] || []).length - 1];
      return {
        id: g.id, nombre: g.nombre, rol: `${g.totalIntegrantes} integrantes`, tema: g.tema, hora: g.hora, ini: ini(g.nombre),
        resumen: ultimo ? (ultimo.yo ? 'Tú: ' : '') + ultimo.texto : 'Aún no hay mensajes',
        resumenEstilo: 'flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px',
        nuevos: 0, hayNuevos: false, nuevosTexto: '',
        actual: on ? 'true' : 'false',
        avatar: 'flex: none; width: 40px; height: 40px; box-sizing: border-box; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; background: #8A1428; color: #FBF5EC',
        fila: 'display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 12px; border-radius: 12px; font-family: inherit; text-align: left; color: #8A1428; cursor: pointer; ' + (on ? 'background: #FBF5EC; border: 1.5px solid #FF051E' : 'background: #FFFFFF; border: 1.5px solid transparent'),
        abrir: () => self.abrirGrupo(g.id),
        sinNuevos: true,
        leidoLabel: '', leidoTitulo: '',
        alternarLeido: () => {},
        pedirEliminar: () => {}
      };
    };

    const gruposRender = ['Hoy', 'Anteriores'].map(g => ({
      titulo: g,
      items: (grupos || []).filter(c => c.grupo === g).map(itemsGrupo)
    })).filter(g => g.items.length);

    const actual = selTipo === 'grupo'
      ? (grupos || []).find(g => g.id === sel)
      : (todos.find(c => c.id === sel) || todos[0]);
    const porEliminar = todos.find(c => c.id === this.state.eliminar);

    const msgs = actual ? (mensajes[actual.id] || []) : [];
    const prev = null;
    const esGrupoT = selTipo === 'grupo';
    const mensajesRender = msgs.map((m, idx) => {
      const yo = !!m.yo;
      const muestra = !yo && (idx === 0 || msgs[idx - 1].yo);
      return {
        autor: yo ? 'Tú' : (m.senderName || actual?.nombre),
        mostrarNombre: esGrupoT && !yo && !!m.senderName,
        hora: m.hora, texto: m.texto,
        ini: ini(actual?.nombre),
        muestraAvatar: muestra,
        hayAdjunto: !!m.adjunto, adjunto: m.adjunto || '', peso: m.peso || '', path: m.path || '',
        avatar: av(actual?.tipo, 36),
        fila: 'display: flex; align-items: flex-start; gap: 10px; ' + (yo ? 'justify-content: flex-end' : (muestra ? '' : 'padding-left: 46px')),
        columna: 'max-width: 560px; display: flex; flex-direction: column; gap: 4px; ' + (yo ? 'align-items: flex-end' : 'align-items: flex-start'),
        burbuja: 'padding: 12px 16px; ' + (yo ? 'background: #8A1428; color: #FBF5EC; border-radius: 16px 4px 16px 16px' : 'background: #FFFFFF; color: #8A1428; border: 1px solid #F1E4D3; border-radius: 4px 16px 16px 16px')
      };
    });

    const estados = {
      revision: ['En revisión', 'El CEEDi está revisando tus insumos.', 'background: #FBF5EC; color: #8A1428; border: 1.5px solid #FF836C', '#FF836C'],
      cambios: ['Cambios solicitados', 'Ajusta los puntos señalados en la conversación.', 'background: #FFFFFF; color: #AC0B32; border: 1.5px solid #AC0B32', '#AC0B32'],
      aprobacion: ['Enviada para aprobación', 'Te avisaremos cuando quede aprobada.', 'background: #FF051E; color: #FFFFFF', '#FFFFFF'],
      resuelta: ['Resuelta', 'Esta revisión quedó cerrada.', 'background: #8A1428; color: #FBF5EC', '#FBF5EC']
    };
    const e = estados[this.state.estado];

    const contactos = todos.map(c => {
      const abierto = c.id === detalle;
      return {
        id: c.id, nombre: c.nombre, rol: c.rol, ini: ini(c.nombre), avatar: av(c.tipo, 40), esGrupo: false, integrantes: [],
        correo: c.correo, mailto: 'mailto:' + c.correo, dependencia: c.dependencia, ext: c.ext, comunes: c.comunes,
        abierto: abierto, expandido: abierto ? 'true' : 'false', panelId: 'ct-' + c.id,
        estilo: abierto ? 'background: #FBF5EC; border: 1.5px solid #FF051E' : 'background: #FFFFFF; border: 1.5px solid transparent',
        flecha: 'flex: none; transition: transform .2s ease; transform: rotate(' + (abierto ? '180' : '0') + 'deg)',
        alternar: () => self.setState({ detalle: self.state.detalle === c.id ? null : c.id }),
        verDesdeRiel: () => self.setState({ plegado: false, detalle: c.id }),
        escribir: () => { const l = { ...self.state.leidos }; l[c.id] = true; const el = self.state.eliminadas.filter(x => x !== c.id); self.setState({ sel: c.id, selTipo: 'conversacion', borrador: '', leidos: l, eliminadas: el }); }
      };
    });

    const contactosGrupo = (grupos || []).map(g => {
      const abierto = g.id === detalle;
      return {
        id: g.id, nombre: g.nombre, rol: `${g.totalIntegrantes} integrantes`, ini: ini(g.nombre), esGrupo: true, integrantes: g.integrantes || [],
        avatar: 'flex: none; width: 40px; height: 40px; box-sizing: border-box; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; background: #8A1428; color: #FBF5EC',
        abierto: abierto, expandido: abierto ? 'true' : 'false', panelId: 'ct-' + g.id,
        estilo: abierto ? 'background: #FBF5EC; border: 1.5px solid #FF051E' : 'background: #FFFFFF; border: 1.5px solid transparent',
        flecha: 'flex: none; transition: transform .2s ease; transform: rotate(' + (abierto ? '180' : '0') + 'deg)',
        alternar: () => self.setState({ detalle: self.state.detalle === g.id ? null : g.id }),
        verDesdeRiel: () => self.setState({ plegado: false, detalle: g.id }),
        escribir: () => { self.setState({ sel: g.id, selTipo: 'grupo', borrador: '' }); self.cargarMensajesGrupo(g.id); }
      };
    });

    return {
      cargandoConversaciones: this.state.cargandoConversaciones,
      error: this.state.error,
      hayEliminar: !!porEliminar,
      nombreEliminar: porEliminar ? porEliminar.nombre : '',
      cancelarEliminar: () => self.setState({ eliminar: null }),
      confirmarEliminar: () => {
        const id = self.state.eliminar, prevSel = self.state.sel;
        const elim = self.state.eliminadas.concat([id]);
        let nuevoSel = prevSel;
        if (prevSel === id) { const resto = todos.filter(c => c.id !== id); nuevoSel = resto.length ? resto[0].id : prevSel; }
        self.setState({ eliminadas: elim, eliminar: null, sel: nuevoSel, avisoConv: 'Eliminaste la conversación con ' + porEliminar.nombre + '.', deshacerAccion: { tipo: 'eliminar', id: id, sel: prevSel } });
      },
      hayAvisoConv: !!this.state.avisoConv,
      avisoConv: this.state.avisoConv,
      cerrarAvisoConv: () => self.setState({ avisoConv: '', deshacerAccion: null }),
      deshacerConv: () => {
        const d = self.state.deshacerAccion; if (!d) return;
        if (d.tipo === 'eliminar') self.setState({ eliminadas: self.state.eliminadas.filter(x => x !== d.id), sel: d.sel, avisoConv: '', deshacerAccion: null });
        else self.setState({ leidos: d.leidos, forzados: d.forzados, avisoConv: '', deshacerAccion: null });
      },
      q: this.state.q,
      buscar: (ev) => self.setState({ q: ev.target.value }),
      filtros: filtros,
      total: todos.length,
      grupos: gruposChat,
      gruposRender: gruposRender,
      totalGrupos: (grupos || []).length,
      sinResultados: gruposChat.length === 0,
      tema: actual?.tema, temaHref: actual?.href, fechaConv: actual?.fecha,
      conNombre: actual?.nombre, conRol: actual?.rol, conIni: actual ? ini(actual.nombre) : '', conAvatar: actual ? (selTipo === 'grupo' ? 'flex: none; width: 44px; height: 44px; box-sizing: border-box; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; background: #8A1428; color: #FBF5EC' : av(actual.tipo, 44)) : '',
      yoAvatar: 'flex: none; width: 44px; height: 44px; border-radius: 50%; background: #FF836C; color: #8A1428; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800',
      mensajes: mensajesRender,
      borrador: this.state.borrador,
      escribir: (ev) => self.setState({ borrador: ev.target.value }),
      enviar: (ev) => self.enviar(ev),
      totalContactos: todos.length + (grupos || []).length,
      contactosPlegados: !!this.state.plegado,
      contactosAbiertos: !this.state.plegado,
      clasePaneles: 'paneles' + (this.state.plegado ? ' plegado' : ''),
      alternarContactos: () => self.setState({ plegado: !self.state.plegado }),
      crearDesdeRiel: () => { self.setState({ plegado: false }); self.abrirCrearGrupo(); },
      contactos: [...contactos, ...contactosGrupo],
      crearVisible: this.state.crear,
      crearAbierto: this.state.crear ? 'true' : 'false',
      abrirCrear: () => self.setState({ crear: !self.state.crear, errC: '' }),
      cerrarCrear: () => self.setState({ crear: false, errC: '', nNombre: '', nCorreo: '' }),
      nNombre: this.state.nNombre, nCorreo: this.state.nCorreo,
      cNombre: (ev) => self.setState({ nNombre: ev.target.value }),
      cCorreo: (ev) => self.setState({ nCorreo: ev.target.value }),
      cRol: (ev) => self.setState({ nRol: ev.target.value }),
      hayErrorContacto: !!this.state.errC, errorContacto: this.state.errC,
      // Grupo modal
      mostrarCrearGrupo: this.state.mostrarCrearGrupo,
      grupoNombre: this.state.grupoNombre,
      grupoMiembros: this.state.grupoMiembros,
      buscandoMiembros: this.state.buscandoMiembros,
      busquedaMiembros: this.state.busquedaMiembros,
      miembrosEncontrados: this.state.miembrosEncontrados,
      abrirCrearGrupo: () => self.abrirCrearGrupo(),
      cerrarCrearGrupo: () => self.cerrarCrearGrupo(),
      cNombreGrupo: (ev) => self.setState({ grupoNombre: ev.target.value }),
      buscarMiembros: (ev) => self.buscarMiembros(ev.target.value),
      agregarMiembro: (u) => self.agregarMiembro(u),
      quitarMiembro: (i) => self.quitarMiembro(i),
      guardarGrupo: (ev) => self.guardarGrupo(ev),
      guardarContacto: (ev) => {
        ev.preventDefault();
        const nom = (self.state.nNombre || '').trim();
        const cor = (self.state.nCorreo || '').trim().toLowerCase();
        if (!nom) { self.setState({ errC: 'Escribe el nombre completo.' }); return; }
        if (!/^[^@\s]+@uao\.edu\.co$/.test(cor)) { self.setState({ errC: 'Usa un correo institucional que termine en @uao.edu.co.' }); return; }
        const rol = self.state.nRol;
        const tipo = rol.indexOf('CEEDi') >= 0 ? 'ceedi' : 'prof';
        const id = 'n' + (self.state.nuevos.length + 1);
        self.setState({ nuevos: self.state.nuevos.concat([{ id: id, nombre: nom, correo: cor, rol: rol, tipo: tipo }]), crear: false, nNombre: '', nCorreo: '', errC: '', detalle: id });
      },
      estadoNombre: e[0], estadoTexto: e[1],
      estadoCaja: 'display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 14px; box-sizing: border-box; ' + e[2],
      estadoPunto: 'flex: none; width: 12px; height: 12px; border-radius: 50%; background: ' + e[3],
      aprobar: () => self.setState({ estado: 'aprobacion' }),
      cambios: () => self.setState({ estado: 'cambios' }),
      resolver: () => self.setState({ estado: 'resuelta' }),
      cargarConversaciones: () => self.cargarConversaciones(),
      cargarMensajes: (id) => self.cargarMensajes(id),
      abrirConversacion: (id) => self.abrirConversacion(id),
      buscandoUsuarios: this.state.buscandoUsuarios,
      busquedaUsuarios: this.state.busquedaUsuarios,
      usuariosEncontrados: this.state.usuariosEncontrados,
      mostrarBuscador: this.state.mostrarBuscador,
      buscarUsuarios: (ev) => self.buscarUsuarios(ev.target.value),
      crearConversacionConUsuario: (userId) => self.crearConversacionConUsuario(userId),
      abrirBuscador: () => self.abrirBuscador(),
      cerrarBuscador: () => self.cerrarBuscador(),
      archivosPendientes: this.state.archivosPendientes,
      subiendoArchivo: this.state.subiendoArchivo,
      seleccionarArchivo: (ev) => self.seleccionarArchivo(ev),
      quitarArchivo: (index) => self.quitarArchivo(index)
    };
  }

  renderVals() { return Object.assign({}, this.renderValsPagina(), this.usuarioVals()); }

  usuarioVals() {
    let rol = 'docente';
    try { rol = window.localStorage.getItem('aicb-rol') === 'ceedi' ? 'ceedi' : 'docente'; } catch (e) { rol = 'docente'; }
    const ceedi = rol === 'ceedi';
    return {
      usrTrayHref: ceedi ? '#/ceedi/trayectorias' : '#/mis-trayectorias',
      usrTrayTexto: ceedi ? 'Trayectorias' : 'Mis trayectorias',
      usrPerfilHref: ceedi ? '#/ceedi/perfil' : '#/perfil',
      usrNombre: usuarioNombre(),
      usrRol: usuarioRol(),
      usrIni: usuarioIniciales()
    };
  }
}

export default function Chat(props) {
  const v = usePageLogic(Logic, props);
  useEffect(() => {
    document.title = "Comentarios y revisión · AI Class Builder UAO";
    v.cargarConversaciones();
  }, []);

  return (
    <div className="pg-chat">
      <div style={sx("min-height: 100vh; display: flex; flex-wrap: wrap; background: #FBF5EC; color: #8A1428; font-family: 'DM Sans', sans-serif")}>
        <Sidebar active="chat" />
        <main className="chat-main">
          <div style={sx("display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px")}>
            <div style={sx("flex: 1 1 420px; min-width: 0; display: flex; flex-direction: column; gap: 6px")}>
              <h1 style={sx("margin: 0; font-size: 36px; line-height: 1.1; font-weight: 800; letter-spacing: -1px")}>
                Comentarios y revisión
              </h1>
              <p style={sx("margin: 0; font-size: 16px; line-height: 1.5")}>
                Un espacio para cocrear tu trayectoria con el equipo del CEEDi.
              </p>
            </div>
            <a href="#" className="btn-pri" onClick={(e) => { e.preventDefault(); v.abrirBuscador(); }}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14"></path>
                <path d="M5 12h14"></path>
              </svg>
              Nueva conversación
            </a>
          </div>
          <div className={v.clasePaneles}>
            <section data-guia="conversaciones" className="panel lista" aria-labelledby="t-conv">
              <div className="lista-cab">
                <div style={sx("display: flex; align-items: center; justify-content: space-between; gap: 8px")}>
                  <h2 id="t-conv" className="tit">
                    Conversaciones
                  </h2>
                  <span className="cuenta">
                    {v.total}
                  </span>
                </div>
                <label className="buscar">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#AC0B32" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="6.5"></circle>
                    <path d="M20 20l-4.2-4.2"></path>
                  </svg>
                  <span className="vh">
                    Buscar conversaciones
                  </span>
                  <input type="search" value={v.q ?? ''} onChange={v.buscar} placeholder="Buscar por persona o mensaje" />
                </label>
                <div role="group" aria-label="Filtrar conversaciones" style={sx("display: flex; gap: 6px")}>
                  {(v.filtros || []).map((f, f_i) => (
                    <Fragment key={f_i}>
                      <button type="button" onClick={f?.elegir} aria-pressed={f?.on} style={sx(f?.estilo)}>
                        {f?.texto}
                      </button>
                    </Fragment>
                  ))}
                </div>
              </div>
              <div className="lista-cuerpo">
                {v.cargandoConversaciones && (
                  <div style={sx("padding: 24px; text-align: center; color: #A1434F")}>Cargando conversaciones...</div>
                )}
                {v.error && (
                  <div style={sx("padding: 24px; text-align: center; color: #AC0B32")}>Error: {v.error}</div>
                )}
                {!v.cargandoConversaciones && !v.error && (
                  <>
                    {(v.grupos || []).map((g, g_i) => (
                      <Fragment key={g_i}>
                        <div style={sx("display: flex; flex-direction: column; gap: 2px")}>
                          <span className="grupo">{g?.titulo}</span>
                          {(g?.items || []).map((c, c_i) => (
                            <Fragment key={c_i}>
                              <div className="conv-item">
                                <button type="button" onClick={c?.abrir} aria-current={c?.actual} style={sx(c?.fila)}>
                                  <span aria-hidden="true" style={sx(c?.avatar)}>{c?.ini}</span>
                                  <span style={sx("flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px")}>
                                    <span style={sx("display: flex; justify-content: space-between; gap: 8px")}>
                                      <span style={sx("font-size: 15px; font-weight: 700")}>{c?.nombre}</span>
                                      <span className="conv-hora" style={sx("flex: none; font-size: 12px; color: #A1434F")}>{c?.hora}</span>
                                    </span>
                                    <span style={sx("font-size: 13px; color: #A1434F")}>{c?.rol}</span>
                                    <span style={sx("display: flex; align-items: center; gap: 8px")}>
                                      <span style={sx(c?.resumenEstilo)}>{c?.resumen}</span>
                                      {c?.hayNuevos ? (
                                        <>
                                          <span className="nuevos" aria-label={c?.nuevosTexto}>{c?.nuevos}</span>
                                        </>
                                      ) : null}
                                    </span>
                                  </span>
                                </button>
                                <div className="conv-acc">
                                  <button type="button" className="conv-btn" onClick={c?.alternarLeido} aria-label={c?.leidoLabel} title={c?.leidoTitulo}>
                                    {c?.hayNuevos ? (
                                      <>
                                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path>
                                          <path d="M8.5 12l2.5 2.5 4.5-5"></path>
                                        </svg>
                                      </>
                                    ) : null}
                                    {c?.sinNuevos ? (
                                      <>
                                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                          <path d="M13 4.2A8 8 0 1 0 21 12"></path>
                                          <path d="M9.4 19.1L4 20l1-4.6"></path>
                                          <circle cx="18.5" cy="5.5" r="2.5" fill="currentColor"></circle>
                                        </svg>
                                      </>
                                    ) : null}
                                  </button>
                                  <button type="button" className="conv-btn borrar" onClick={c?.pedirEliminar} aria-haspopup="dialog" aria-label={`Eliminar la conversación con ${c?.nombre ?? ''}`} title="Eliminar conversación">
                                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M4 7h16"></path>
                                      <path d="M10 11v6"></path>
                                      <path d="M14 11v6"></path>
                                      <path d="M6 7l1 13h10l1-13"></path>
                                      <path d="M9 7V4h6v3"></path>
                                    </svg>
                                  </button>
                                </div>
                              </div>
                            </Fragment>
                          ))}
                        </div>
                      </Fragment>
                    ))}
                    {v.sinResultados && (
                      <p style={sx("margin: 0; padding: 16px 8px; font-size: 14px")}>No encontramos conversaciones con ese criterio.</p>
                    )}
                  </>
                )}
              </div>
            </section>
            <section data-guia="conversacion" className="panel conv" aria-labelledby="t-tema">
              <header className="conv-cab">
                <span aria-hidden="true" style={sx(v.conAvatar)}>
                  {v.conIni}
                </span>
                <div style={sx("flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px")}>
                  <h2 id="t-tema" className="tit">
                    {v.conNombre}
                  </h2>
                  <span style={sx("font-size: 14px; color: #A1434F")}>
                    {v.conRol}
                  </span>
                </div>
              </header>
              <div role="log" aria-label={`Mensajes con ${v.conNombre ?? ''}`} className="registro">
                <div className="separador">
                  <span>
                    {v.fechaConv}
                  </span>
                </div>
                {(v.mensajes || []).map((m, m_i) => (
                  <Fragment key={m_i}>
                    <div style={sx(m?.fila)}>
                      {m?.muestraAvatar ? (
                        <>
                          <span aria-hidden="true" style={sx(m?.avatar)}>
                            {m?.ini}
                          </span>
                        </>
                      ) : null}
                      <div style={sx(m?.columna)}>
                        {m?.mostrarNombre ? (
                          <span style={sx("font-size: 13px; font-weight: 800; color: #8A1428")}>
                            {m?.autor}
                          </span>
                        ) : null}
                        <span className="meta">
                          <span className="vh">
                            {m?.autor},{" "}
                          </span>
                          {m?.hora}
                        </span>
                        <div style={sx(m?.burbuja)}>
                          <p style={sx("margin: 0; font-size: 15px; line-height: 1.55")}>
                            {m?.texto}
                          </p>
                          {m?.hayAdjunto ? (
                            <>
                              <div className="adjunto">
                                <span aria-hidden="true" className="sello">
                                  XLSX
                                </span>
                                <a href={urlArchivo(m?.path)} target="_blank" rel="noopener noreferrer" style={sx("flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; text-decoration: none; color: inherit")}>
                                  <span style={sx("font-size: 14px; font-weight: 700; overflow-wrap: anywhere")}>
                                    {m?.adjunto}
                                  </span>
                                  <span style={sx("font-size: 13px; color: #A1434F")}>
                                    {m?.peso}
                                  </span>
                                </a>
                                <a href={urlArchivo(m?.path)} download={m?.adjunto} className="icono" aria-label={`Descargar ${m?.adjunto ?? ''}`} title="Descargar" style={sx("text-decoration: none; color: inherit")}>
                                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 4v11"></path>
                                    <path d="M7 10l5 5 5-5"></path>
                                    <path d="M5 20h14"></path>
                                  </svg>
                                </a>
                              </div>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </Fragment>
                ))}
              </div>
              <form onSubmit={v.enviar} className="redactar">
                <details className="adjuntar">
                  <summary className="icono" aria-label="Adjuntar" title="Adjuntar" style={sx("border: 0; background: transparent")}>
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"></path>
                    </svg>
                  </summary>
                  <div className="adjuntar-menu" role="group" aria-label="Adjuntar">
                    <span className="adjuntar-tit" aria-hidden="true">
                      Adjuntar
                    </span>
                    <label className="adjuntar-op">
                      <span className="adjuntar-ic" style={sx("background: #FF051E; color: #FFFFFF")}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path>
                          <path d="M14 3v5h5"></path>
                          <path d="M9 13h6"></path>
                          <path d="M9 17h4"></path>
                        </svg>
                      </span>
                      Documento
                      <input type="file" className="adjuntar-in" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" aria-label="Adjuntar documento" onChange={v.seleccionarArchivo} />
                    </label>
                    <label className="adjuntar-op">
                      <span className="adjuntar-ic" style={sx("background: #8A1428; color: #FBF5EC")}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="4" width="18" height="16" rx="2"></rect>
                          <circle cx="9" cy="10" r="2"></circle>
                          <path d="M21 16l-5-5-9 9"></path>
                        </svg>
                      </span>
                      Fotos y videos
                      <input type="file" className="adjuntar-in" accept="image/*,video/*" aria-label="Adjuntar fotos y videos" onChange={v.seleccionarArchivo} />
                    </label>
                    <label className="adjuntar-op">
                      <span className="adjuntar-ic" style={sx("background: #FF836C; color: #8A1428")}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M9 18V6l11-2v12"></path>
                          <circle cx="6" cy="18" r="3"></circle>
                          <circle cx="17" cy="16" r="3"></circle>
                        </svg>
                      </span>
                      Audio
                      <input type="file" className="adjuntar-in" accept="audio/*" aria-label="Adjuntar audio" onChange={v.seleccionarArchivo} />
                    </label>
                    <label className="adjuntar-op">
                      <span className="adjuntar-ic" style={sx("background: #AC0B32; color: #FFFFFF")}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="8" r="4"></circle>
                          <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"></path>
                        </svg>
                      </span>
                      Contacto
                      <input type="file" className="adjuntar-in" accept=".vcf,text/vcard" aria-label="Adjuntar contacto" onChange={v.seleccionarArchivo} />
                    </label>
                  </div>
                </details>
                <label style={sx("flex: 1 1 auto; min-width: 0; display: flex")}>
                  <span className="vh">
                    Mensaje para{" "}{v.conNombre}
                  </span>
                  <input type="text" value={v.borrador ?? ''} onChange={v.escribir} placeholder={`Escribe un mensaje para ${v.conNombre ?? ''}`} style={sx("flex: 1 1 auto; min-width: 0; min-height: 44px; border: 0; outline: none; background: transparent; font-family: inherit; font-size: 15px; color: #8A1428")} />
                </label>
                {(v.archivosPendientes || []).length > 0 && (
                  <div style={sx("display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 0")}>
                    {v.archivosPendientes.map((a, i) => (
                      <span key={i} style={sx("display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 8px; background: #FBF5EC; border: 1px solid #F1E4D3; font-size: 13px; color: #8A1428")}>
                        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path>
                          <path d="M14 3v5h5"></path>
                        </svg>
                        <span style={sx("overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 160px")}>{a.name}</span>
                        <button type="button" onClick={() => v.quitarArchivo(i)} aria-label={`Quitar ${a.name}`} style={sx("border: 0; background: transparent; color: #AC0B32; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; padding: 0")}>
                          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                            <path d="M6 6l12 12"></path>
                            <path d="M18 6L6 18"></path>
                          </svg>
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {v.subiendoArchivo && (
                  <div style={sx("padding: 6px 0; font-size: 13px; color: #A1434F")}>Subiendo archivo...</div>
                )}
                <button type="submit" className="btn-pri" style={sx("min-height: 44px; padding: 0 18px")}>
                  Enviar
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14"></path>
                    <path d="M13 6l6 6-6 6"></path>
                  </svg>
                </button>
              </form>
            </section>
            {v.contactosPlegados ? (
              <>
                <aside className="panel riel" aria-label="Contactos">
                  <button type="button" className="plegar" onClick={v.alternarContactos} aria-expanded="false" aria-controls="panel-contactos" aria-label="Mostrar contactos" title="Mostrar contactos">
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M15 6l-6 6 6 6"></path>
                    </svg>
                  </button>
                  <span className="cuenta" aria-label={`${v.totalContactos ?? ''} contactos`}>
                    {v.totalContactos}
                  </span>
                  {(v.contactos || []).map((p, p_i) => (
                    <Fragment key={p_i}>
                      <button type="button" className="riel-av" onClick={p?.verDesdeRiel} aria-label={`Ver detalles de ${p?.nombre ?? ''}, ${p?.rol ?? ''}`} title={p?.nombre}>
                        <span aria-hidden="true" style={sx(p?.avatar)}>
                          {p?.ini}
                        </span>
                      </button>
                    </Fragment>
                  ))}
                  <button type="button" className="plegar" onClick={v.crearDesdeRiel} aria-label="Nuevo grupo" title="Nuevo grupo">
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="10" cy="8" r="3.5"></circle>
                      <path d="M3.5 20c0-3.6 2.9-6.5 6.5-6.5 1.4 0 2.7.4 3.7 1.2"></path>
                      <path d="M18 14v6"></path>
                      <path d="M15 17h6"></path>
                    </svg>
                  </button>
                </aside>
              </>
            ) : null}
            {v.contactosAbiertos ? (
              <>
                <aside data-guia="contactos" id="panel-contactos" className="panel estado" aria-labelledby="t-contactos">
                  <div style={sx("display: flex; align-items: center; gap: 8px")}>
                    <h2 id="t-contactos" className="tit" style={sx("flex: 1 1 auto")}>
                      Contactos y Grupos
                    </h2>
                    <span className="cuenta">
                      {v.totalContactos}
                    </span>
                    <button type="button" className="plegar" onClick={v.alternarContactos} aria-expanded="true" aria-controls="panel-contactos" aria-label="Ocultar contactos" title="Ocultar contactos">
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 6l6 6-6 6"></path>
                      </svg>
                    </button>
                  </div>
                  <button type="button" className="btn-sec" onClick={v.abrirCrearGrupo} aria-expanded={v.mostrarCrearGrupo ? "true" : "false"} aria-controls="form-grupo" style={sx("justify-content: center")}>
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="9" cy="8" r="3.5"></circle>
                      <path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5 1.2 0 2.3.3 3.3.9"></path>
                      <path d="M18 14v6"></path>
                      <path d="M15 17h6"></path>
                    </svg>
                    Nuevo grupo
                  </button>
                  {v.crearVisible ? null : null}
                  <ul aria-label="Lista de contactos" style={sx("list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; overflow-y: auto")}>
                    {(v.contactos || []).map((p, p_i) => (
                      <Fragment key={p_i}>
                        <li>
                          <button type="button" onClick={p?.alternar} aria-expanded={p?.expandido} aria-controls={p?.panelId} aria-label={`Ver detalles de ${p?.nombre ?? ''}, ${p?.rol ?? ''}`} title="Ver detalles del contacto" style={sx(p?.estilo)} className="contacto">
                            <span aria-hidden="true" style={sx(p?.avatar)}>
                              {p?.ini}
                            </span>
                            <span style={sx("flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column")}>
                              <span style={sx("font-size: 15px; font-weight: 700")}>
                                {p?.nombre}
                              </span>
                              <span style={sx("font-size: 13px; color: #A1434F")}>
                                {p?.rol}
                              </span>
                            </span>
                            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={sx(p?.flecha)}>
                              <path d="M6 9l6 6 6-6"></path>
                            </svg>
                          </button>
                          {p?.abierto ? (
                            <>
                              <div id={p?.panelId} className="ct-detalle">
                                {p?.esGrupo ? (
                                  <div style={sx("display: flex; flex-direction: column; gap: 8px")}>
                                    <span style={sx("font-size: 13px; font-weight: 700; color: #A1434F")}>
                                      Integrantes ({(p?.integrantes || []).length})
                                    </span>
                                    <ul style={sx("list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px")}>
                                      {(p?.integrantes || []).map((m, m_i) => (
                                        <Fragment key={m_i}>
                                          <li style={sx("display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; background: #FFFFFF; border: 1px solid #F1E4D3")}>
                                            <span aria-hidden="true" style={sx("flex: none; width: 32px; height: 32px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; background: " + (m.role === 'ceedi' || m.role === 'tecnico' ? '#FF051E; color: #FFFFFF' : '#FFFFFF; color: #8A1428; border: 1.5px solid #FF836C'))}>
                                              {(m.name || 'U').trim().split(/\s+/).map(p => p[0]).join('').toUpperCase().slice(0, 2)}
                                            </span>
                                            <span style={sx("flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column")}>
                                              <span style={sx("font-size: 14px; font-weight: 700; color: #8A1428; overflow: hidden; text-overflow: ellipsis; white-space: nowrap")}>{m.name || 'Usuario'}</span>
                                              <span style={sx("font-size: 12px; color: #A1434F; overflow: hidden; text-overflow: ellipsis; white-space: nowrap")}>{m.email}</span>
                                            </span>
                                          </li>
                                        </Fragment>
                                      ))}
                                    </ul>
                                  </div>
                                ) : (
                                  <dl className="ct-datos">
                                    <div>
                                      <dt>
                                        Correo institucional
                                      </dt>
                                      <dd>
                                        {p?.correo}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt>
                                        Dependencia
                                      </dt>
                                      <dd>
                                        {p?.dependencia}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt>
                                        Extensión
                                      </dt>
                                      <dd>
                                        {p?.ext}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt>
                                        Trayectorias en común
                                      </dt>
                                      <dd>
                                        {p?.comunes}
                                      </dd>
                                    </div>
                                  </dl>
                                )}
                                <div className="ct-acciones">
                                  <button type="button" className="btn-pri" onClick={p?.escribir}>
                                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path>
                                    </svg>
                                    {p?.esGrupo ? 'Abrir grupo' : 'Escribir'}
                                  </button>
                                  {p?.esGrupo ? null : (
                                    <a className="btn-sec" href={p?.mailto}>
                                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                                        <path d="M3 7l9 6 9-6"></path>
                                      </svg>
                                      Enviar correo
                                    </a>
                                  )}
                                </div>
                              </div>
                            </>
                          ) : null}
                        </li>
                      </Fragment>
                    ))}
                  </ul>
                </aside>
              </>
            ) : null}
          </div>
          {v.hayAvisoConv ? (
            <>
              <div role="status" style={sx("position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 40; display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 18px; border-radius: 14px; background: #8A1428; color: #FBF5EC; font-size: 15px; font-weight: 600; box-shadow: 0 12px 30px rgba(138,20,40,0.25)")}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12l5 5 9-10"></path>
                </svg>
                {v.avisoConv}
                <button type="button" onClick={v.deshacerConv} style={sx("min-height: 40px; padding: 0 14px; border-radius: 10px; border: 1.5px solid #FBF5EC; background: transparent; color: #FBF5EC; font-family: inherit; font-size: 14px; font-weight: 700; cursor: pointer")}>
                  Deshacer
                </button>
                <button type="button" onClick={v.cerrarAvisoConv} aria-label="Cerrar aviso" style={sx("width: 40px; height: 40px; border-radius: 10px; border: 0; background: transparent; color: #FBF5EC; display: inline-flex; align-items: center; justify-content: center; cursor: pointer")}>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M6 6l12 12"></path>
                    <path d="M18 6L6 18"></path>
                  </svg>
                </button>
              </div>
            </>
          ) : null}
          {v.hayEliminar ? (
            <>
              <div style={sx("position: fixed; inset: 0; z-index: 50; background: rgba(138,20,40,0.45); display: flex; align-items: center; justify-content: center; padding: 16px")}>
                <div role="alertdialog" aria-modal="true" aria-labelledby="t-eliminar" aria-describedby="d-eliminar" style={sx("width: 100%; max-width: 480px; box-sizing: border-box; border-radius: 20px; background: #FFFFFF; padding: 28px; display: flex; flex-direction: column; gap: 16px; box-shadow: 0 24px 60px rgba(138,20,40,0.3)")}>
                  <span aria-hidden="true" style={sx("width: 52px; height: 52px; border-radius: 14px; background: #FBF5EC; color: #AC0B32; display: inline-flex; align-items: center; justify-content: center")}>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 7h16"></path>
                      <path d="M10 11v6"></path>
                      <path d="M14 11v6"></path>
                      <path d="M6 7l1 13h10l1-13"></path>
                      <path d="M9 7V4h6v3"></path>
                    </svg>
                  </span>
                  <h2 id="t-eliminar" style={sx("margin: 0; font-size: 22px; line-height: 1.25; font-weight: 800; color: #8A1428")}>
                    ¿Eliminar esta conversación?
                  </h2>
                  <p id="d-eliminar" style={sx("margin: 0; font-size: 16px; line-height: 1.55; color: #8A1428")}>
                    La conversación con{" "}
                    <strong>
                      {v.nombreEliminar}
                    </strong>
                    {" "}
                    se eliminará permanentemente. No se puede deshacer.
                  </p>
                  <div style={sx("display: flex; gap: 8px; justify-content: flex-end")}>
                    <button type="button" className="btn-txt" onClick={v.cancelarEliminar}>
                      Cancelar
                    </button>
                    <button type="button" className="btn-pri" onClick={v.confirmarEliminar} style={sx("background: #AC0B32; border-color: #AC0B32")}>
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : null}
          {v.mostrarBuscador ? (
            <>
              <div style={sx("position: fixed; inset: 0; z-index: 50; background: rgba(138,20,40,0.45); display: flex; align-items: center; justify-content: center; padding: 16px")}>
                <div role="dialog" aria-modal="true" aria-labelledby="t-buscar-usuario" style={sx("width: 100%; max-width: 480px; box-sizing: border-box; border-radius: 20px; background: #FFFFFF; padding: 24px; display: flex; flex-direction: column; gap: 16px; box-shadow: 0 24px 60px rgba(138,20,40,0.3); max-height: 80vh; overflow-y: auto")}>
                  <div style={sx("display: flex; align-items: center; justify-content: space-between; gap: 12px")}>
                    <h2 id="t-buscar-usuario" style={sx("margin: 0; font-size: 22px; line-height: 1.25; font-weight: 800; color: #8A1428")}>
                      Nueva conversación
                    </h2>
                    <button type="button" onClick={v.cerrarBuscador} aria-label="Cerrar" style={sx("width: 40px; height: 40px; border-radius: 10px; border: 0; background: transparent; color: #8A1428; display: inline-flex; align-items: center; justify-content: center; cursor: pointer")}>
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                        <path d="M6 6l12 12"></path>
                        <path d="M18 6L6 18"></path>
                      </svg>
                    </button>
                  </div>
                  <label style={sx("display: flex; flex-direction: column; gap: 8px")}>
                    <span style={sx("font-size: 14px; font-weight: 600; color: #8A1428")}>Buscar usuario por nombre o correo</span>
                    <input type="search" value={v.busquedaUsuarios ?? ''} onChange={v.buscarUsuarios} placeholder="Escribe al menos 2 caracteres..." style={sx("padding: 12px 14px; border-radius: 10px; border: 1.5px solid #F1E4D3; font-family: inherit; font-size: 15px; color: #8A1428; outline: none")} autoFocus />
                  </label>
                  {v.buscandoUsuarios ? (
                    <div style={sx("padding: 24px; text-align: center; color: #A1434F")}>Buscando...</div>
                  ) : v.usuariosEncontrados.length === 0 && v.busquedaUsuarios.length >= 2 ? (
                    <div style={sx("padding: 24px; text-align: center; color: #A1434F")}>No se encontraron usuarios</div>
                  ) : (
                    <ul style={sx("list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; max-height: 400px; overflow-y: auto")}>
                      {v.usuariosEncontrados.map((u, i) => (
                        <Fragment key={i}>
                          <li>
                            <button type="button" onClick={() => v.crearConversacionConUsuario(u.id)} style={sx("width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 12px; border: 1.5px solid #F1E4D3; background: #FFFFFF; font-family: inherit; text-align: left; cursor: pointer; transition: border-color 0.2s, background 0.2s")} onMouseEnter={(e) => e.target.style.borderColor = '#FF051E'} onMouseLeave={(e) => e.target.style.borderColor = '#F1E4D3'}>
                              <span aria-hidden="true" style={sx("flex: none; width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; background: " + (u.role === 'ceedi' || u.role === 'tecnico' ? '#FF051E; color: #FFFFFF' : '#FFFFFF; color: #8A1428; border: 1.5px solid #FF836C'))}>
                                {(u.name || 'U').trim().split(/\s+/).map(p => p[0]).join('').toUpperCase().slice(0, 2)}
                              </span>
                              <div style={sx("flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px")}>
                                <span style={sx("font-size: 15px; font-weight: 700; color: #8A1428; overflow: hidden; text-overflow: ellipsis; white-space: nowrap")}>
                                  {u.name || 'Usuario'}
                                </span>
                                <span style={sx("font-size: 13px; color: #A1434F; overflow: hidden; text-overflow: ellipsis; white-space: nowrap")}>
                                  {u.email}
                                </span>
                                <span style={sx("font-size: 12px; font-weight: 600; color: " + (u.role === 'ceedi' || u.role === 'tecnico' ? '#FF051E' : '#8A1428'))}>
                                  {u.role === 'ceedi' || u.role === 'tecnico' ? 'Colaborador CEEDi' : 'Docente UAO'}
                                </span>
                              </div>
                            </button>
                          </li>
                        </Fragment>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          ) : null}
          {v.mostrarCrearGrupo ? (
            <>
              <div style={sx("position: fixed; inset: 0; z-index: 50; background: rgba(138,20,40,0.45); display: flex; align-items: center; justify-content: center; padding: 16px")}>
                <form onSubmit={v.guardarGrupo} role="dialog" aria-modal="true" aria-labelledby="t-grupo" style={sx("width: 100%; max-width: 480px; box-sizing: border-box; border-radius: 20px; background: #FFFFFF; padding: 24px; display: flex; flex-direction: column; gap: 16px; box-shadow: 0 24px 60px rgba(138,20,40,0.3); max-height: 85vh; overflow-y: auto")}>
                  <div style={sx("display: flex; align-items: center; justify-content: space-between; gap: 12px")}>
                    <h2 id="t-grupo" style={sx("margin: 0; font-size: 22px; line-height: 1.25; font-weight: 800; color: #8A1428")}>
                      Nuevo grupo
                    </h2>
                    <button type="button" onClick={v.cerrarCrearGrupo} aria-label="Cerrar" style={sx("width: 40px; height: 40px; border-radius: 10px; border: 0; background: transparent; color: #8A1428; display: inline-flex; align-items: center; justify-content: center; cursor: pointer")}>
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                        <path d="M6 6l12 12"></path>
                        <path d="M18 6L6 18"></path>
                      </svg>
                    </button>
                  </div>
                  <label style={sx("display: flex; flex-direction: column; gap: 8px")}>
                    <span style={sx("font-size: 14px; font-weight: 600; color: #8A1428")}>Nombre del grupo</span>
                    <input type="text" value={v.grupoNombre ?? ''} onChange={v.cNombreGrupo} placeholder="Ej. Revisión de trayectorias" style={sx("padding: 12px 14px; border-radius: 10px; border: 1.5px solid #F1E4D3; font-family: inherit; font-size: 15px; color: #8A1428; outline: none")} autoFocus />
                  </label>
                  <label style={sx("display: flex; flex-direction: column; gap: 8px")}>
                    <span style={sx("font-size: 14px; font-weight: 600; color: #8A1428")}>Agregar integrantes</span>
                    <input type="search" value={v.busquedaMiembros ?? ''} onChange={v.buscarMiembros} placeholder="Busca por nombre o correo..." style={sx("padding: 12px 14px; border-radius: 10px; border: 1.5px solid #F1E4D3; font-family: inherit; font-size: 15px; color: #8A1428; outline: none")} />
                  </label>
                  {v.buscandoMiembros ? (
                    <div style={sx("padding: 16px; text-align: center; color: #A1434F")}>Buscando...</div>
                  ) : (v.miembrosEncontrados || []).length === 0 && (v.busquedaMiembros || '').length >= 2 ? (
                    <div style={sx("padding: 16px; text-align: center; color: #A1434F")}>No se encontraron usuarios</div>
                  ) : (v.miembrosEncontrados || []).length > 0 ? (
                    <ul style={sx("list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; max-height: 220px; overflow-y: auto")}>
                      {v.miembrosEncontrados.map((u, i) => (
                        <Fragment key={i}>
                          <li>
                            <button type="button" onClick={() => v.agregarMiembro(u)} style={sx("width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 12px; border: 1.5px solid #F1E4D3; background: #FFFFFF; font-family: inherit; text-align: left; cursor: pointer")}>
                              <span aria-hidden="true" style={sx("flex: none; width: 36px; height: 36px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; background: " + (u.role === 'ceedi' || u.role === 'tecnico' ? '#FF051E; color: #FFFFFF' : '#FFFFFF; color: #8A1428; border: 1.5px solid #FF836C'))}>
                                {(u.name || 'U').trim().split(/\s+/).map(p => p[0]).join('').toUpperCase().slice(0, 2)}
                              </span>
                              <span style={sx("flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column")}>
                                <span style={sx("font-size: 14px; font-weight: 700; color: #8A1428")}>{u.name || 'Usuario'}</span>
                                <span style={sx("font-size: 12px; color: #A1434F")}>{u.email}</span>
                              </span>
                              <span style={sx("font-size: 20px; font-weight: 800; color: #FF051E")}>+</span>
                            </button>
                          </li>
                        </Fragment>
                      ))}
                    </ul>
                  ) : null}
                  {(v.grupoMiembros || []).length > 0 ? (
                    <div style={sx("display: flex; flex-direction: column; gap: 6px")}>
                      <span style={sx("font-size: 13px; font-weight: 600; color: #A1434F")}>Integrantes ({(v.grupoMiembros || []).length})</span>
                      <ul style={sx("list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px")}>
                        {(v.grupoMiembros || []).map((u, i) => (
                          <Fragment key={i}>
                            <li style={sx("display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 10px; background: #FBF5EC")}>
                              <span style={sx("flex: 1 1 auto; min-width: 0; font-size: 14px; font-weight: 600; color: #8A1428; overflow: hidden; text-overflow: ellipsis; white-space: nowrap")}>{u.name || 'Usuario'}</span>
                              <button type="button" onClick={() => v.quitarMiembro(i)} aria-label={`Quitar a ${u.name || 'usuario'}`} style={sx("width: 32px; height: 32px; border-radius: 8px; border: 0; background: transparent; color: #AC0B32; display: inline-flex; align-items: center; justify-content: center; cursor: pointer")}>
                                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                                  <path d="M6 6l12 12"></path>
                                  <path d="M18 6L6 18"></path>
                                </svg>
                              </button>
                            </li>
                          </Fragment>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {v.error ? (
                    <div role="alert" style={sx("padding: 10px 12px; border-radius: 10px; background: #FBF5EC; color: #AC0B32; font-size: 14px; font-weight: 600")}>{v.error}</div>
                  ) : null}
                  <div style={sx("display: flex; gap: 8px; justify-content: flex-end")}>
                    <button type="button" className="btn-txt" onClick={v.cerrarCrearGrupo}>
                      Cancelar
                    </button>
                    <button type="submit" className="btn-pri">
                      Crear grupo
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}