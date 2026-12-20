(() => {
    // Ajustes del sitio: editá solo este bloque
    const CONFIG = {
      DATOS_URL: 'proyectos.json',
      EMAIL: 'tu@correo.com',
      // Creá un formulario gratis en https://formspree.io y pegá acá su URL (https://formspree.io/f/xxxxxxx).
      // Mientras diga TU_ID, el botón abre tu cliente de correo con el mensaje armado.
      FORM_ENDPOINT: 'https://formspree.io/f/TU_ID'
    };

    const state = {
      proyectos: [],
      categoria: 'Todos',
      busqueda: '',
      abiertoId: null,
      galeria: [],
      ultimoFoco: null
    };

    const el = {
      filtros: document.getElementById('filtros'),
      buscador: document.getElementById('buscador'),
      contador: document.getElementById('contador-proyectos'),
      estado: document.getElementById('estado-app'),
      grilla: document.getElementById('grilla-proyectos'),
      modal: document.getElementById('modal-proyecto'),
      modalCerrar: document.getElementById('modal-cerrar'),
      modalMedia: document.getElementById('modal-media'),
      modalVisor: document.getElementById('modal-visor'),
      modalMiniaturas: document.getElementById('modal-miniaturas'),
      modalCategoria: document.getElementById('modal-categoria'),
      modalEstado: document.getElementById('modal-estado'),
      modalAnio: document.getElementById('modal-anio'),
      modalTitulo: document.getElementById('modal-titulo'),
      modalHerramientas: document.getElementById('modal-herramientas'),
      modalDetalle: document.getElementById('modal-detalle'),
      modalDatos: document.getElementById('modal-datos'),
      modalLink: document.getElementById('modal-link'),
      form: document.getElementById('form-contacto'),
      formEnviar: document.getElementById('form-enviar'),
      formEstado: document.getElementById('form-estado')
    };

    const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let observador = null;
    let temporizadorBusqueda = null;

    function init() {
      const anio = document.getElementById('anio');
      if (anio) anio.textContent = new Date().getFullYear();
      leerHash();
      el.buscador.value = state.busqueda;
      initNavegacion();
      initEfectos();
      bindEventos();
      cargarProyectos();
    }

    /* ---------- Navegación ---------- */

    function initNavegacion() {
      const toggle = document.getElementById('menu-toggle');
      const menu = document.getElementById('menu-principal');
      const enlaces = Array.from(menu.querySelectorAll('a'));

      function cerrarMenu() {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Abrir menú');
      }

      toggle.addEventListener('click', () => {
        const abierto = menu.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(abierto));
        toggle.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && menu.classList.contains('is-open')) {
          cerrarMenu();
          toggle.focus();
        }
      });

      // Todos los enlaces internos (#seccion) hacen scroll suave sin tocar la URL
      document.addEventListener('click', (event) => {
        const enlace = event.target.closest('a[href^="#"]');
        if (!enlace) return;
        const id = enlace.getAttribute('href').slice(1);
        const destino = id && document.getElementById(id);
        if (!destino) return;

        event.preventDefault();
        cerrarMenu();
        destino.scrollIntoView({ behavior: menosMovimiento ? 'auto' : 'smooth', block: 'start' });
        if (!destino.hasAttribute('tabindex')) destino.setAttribute('tabindex', '-1');
        destino.focus({ preventScroll: true });
      });

      // Marca en el menú la sección que se está viendo
      const secciones = enlaces
        .map(a => document.getElementById(a.getAttribute('href').slice(1)))
        .filter(Boolean);

      function marcarActiva(id) {
        enlaces.forEach((a) => {
          if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      }

      if ('IntersectionObserver' in window) {
        const visor = new IntersectionObserver((entradas) => {
          entradas.forEach((entrada) => {
            if (entrada.isIntersecting) marcarActiva(window.scrollY < 60 ? 'inicio' : entrada.target.id);
          });
        }, { rootMargin: '-40% 0px -55% 0px' });
        [document.getElementById('inicio')].concat(secciones).forEach(s => visor.observe(s));
      }

      // Al llegar al final de la página, la última sección queda activa aunque sea corta
      window.addEventListener('scroll', () => {
        if (window.scrollY < 60) {
          marcarActiva('inicio'); // arriba de todo no se resalta ninguna sección
        } else if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
          marcarActiva(secciones[secciones.length - 1].id);
        }
      }, { passive: true });

      marcarActiva('inicio');
    }

    /* ---------- Efectos: progreso de lectura y pausa del encabezado ---------- */

    function initEfectos() {
      const barra = document.getElementById('progreso');
      let pendiente = false;

      function actualizarProgreso() {
        pendiente = false;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? window.scrollY / max : 0;
        barra.style.transform = 'scaleX(' + Math.min(1, Math.max(0, p)) + ')';
      }

      window.addEventListener('scroll', () => {
        if (!pendiente) {
          pendiente = true;
          requestAnimationFrame(actualizarProgreso);
        }
      }, { passive: true });
      window.addEventListener('resize', actualizarProgreso);
      actualizarProgreso();

      // Las animaciones del encabezado se detienen cuando no está a la vista
      const hero = document.getElementById('inicio');
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entradas) => {
          hero.classList.toggle('is-paused', !entradas[0].isIntersecting);
        }).observe(hero);
      }
    }

    /* ---------- Eventos ---------- */

    function bindEventos() {
      el.filtros.addEventListener('click', (event) => {
        const btn = event.target.closest('.filter-btn');
        if (!btn) return;
        state.categoria = btn.dataset.categoria || 'Todos';
        actualizarFiltros();
        renderizarProyectos();
        escribirHash();
      });

      el.buscador.addEventListener('input', () => {
        clearTimeout(temporizadorBusqueda);
        temporizadorBusqueda = setTimeout(() => {
          state.busqueda = el.buscador.value.trim();
          renderizarProyectos();
          escribirHash();
        }, 150);
      });

      el.grilla.addEventListener('click', (event) => {
        const tag = event.target.closest('[data-herramienta]');
        if (tag) {
          buscarPorTexto(tag.dataset.herramienta);
          return;
        }
        const btn = event.target.closest('[data-proyecto-id]');
        if (!btn) return;
        const proyecto = buscarProyecto(btn.dataset.proyectoId);
        if (proyecto) abrirModal(proyecto, btn);
      });

      el.modalHerramientas.addEventListener('click', (event) => {
        const tag = event.target.closest('[data-herramienta]');
        if (!tag) return;
        el.modal.close();
        buscarPorTexto(tag.dataset.herramienta);
        document.getElementById('proyectos').scrollIntoView({ behavior: menosMovimiento ? 'auto' : 'smooth' });
      });

      el.modalMiniaturas.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-indice]');
        if (btn) mostrarMedio(Number(btn.dataset.indice));
      });

      el.modalCerrar.addEventListener('click', () => el.modal.close());

      // Un clic sobre el propio <dialog> (fuera del contenido) es un clic en el fondo
      el.modal.addEventListener('click', (event) => {
        if (event.target === el.modal) el.modal.close();
      });

      el.modal.addEventListener('close', alCerrarModal);

      el.form.addEventListener('submit', enviarFormulario);
    }

    /* ---------- Datos ---------- */

    function cargarProyectos() {
      mostrarSkeletons();
      ocultarEstado();

      fetch(CONFIG.DATOS_URL, { cache: 'no-cache' })
        .then((resp) => {
          if (!resp.ok) throw new Error('No se pudo leer ' + CONFIG.DATOS_URL + ' (error ' + resp.status + ').');
          return resp.json();
        })
        .then((data) => {
          state.proyectos = Array.isArray(data) ? data : [];
          validarEstadoInicial();
          renderizarFiltros();
          renderizarProyectos();
          abrirDesdeHash();
        })
        .catch((err) => {
          el.grilla.textContent = '';
          el.contador.textContent = '';
          mostrarEstado((err && err.message) || 'Error inesperado al cargar los proyectos.', true, true);
        });
    }

    function validarEstadoInicial() {
      const categorias = obtenerCategorias();
      if (state.categoria !== 'Todos' && !categorias.some(c => normalizarTexto(c) === normalizarTexto(state.categoria))) {
        state.categoria = 'Todos';
      }
    }

    function obtenerCategorias() {
      const vistas = [];
      state.proyectos.forEach((p) => {
        const cat = (p.categoria || '').trim();
        if (cat && !vistas.includes(cat)) vistas.push(cat);
      });
      return vistas;
    }

    function buscarProyecto(id) {
      return state.proyectos.find(p => String(p.id) === String(id));
    }

    function buscarPorTexto(texto) {
      state.busqueda = texto;
      el.buscador.value = texto;
      renderizarProyectos();
      escribirHash();
    }

    /* ---------- Filtros y render ---------- */

    function renderizarFiltros() {
      el.filtros.textContent = '';
      ['Todos', ...obtenerCategorias()].forEach((cat) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-btn';
        btn.dataset.categoria = cat;
        btn.textContent = cat;
        el.filtros.appendChild(btn);
      });
      actualizarFiltros();
    }

    function actualizarFiltros() {
      el.filtros.querySelectorAll('.filter-btn').forEach((btn) => {
        const activa = normalizarTexto(btn.dataset.categoria) === normalizarTexto(state.categoria);
        btn.classList.toggle('is-active', activa);
        btn.setAttribute('aria-pressed', String(activa));
      });
    }

    function filtrarProyectos() {
      const cat = normalizarTexto(state.categoria);
      const consulta = normalizarTexto(state.busqueda);

      return state.proyectos.filter((p) => {
        if (state.categoria !== 'Todos' && normalizarTexto(p.categoria) !== cat) return false;
        if (!consulta) return true;
        const texto = normalizarTexto([p.titulo, p.descripcionCorta, p.categoria, p.anio, (p.herramientas || []).join(' ')].join(' '));
        return texto.includes(consulta);
      });
    }

    function renderizarProyectos() {
      const filtrados = filtrarProyectos();

      el.contador.textContent = `${filtrados.length} ${filtrados.length === 1 ? 'proyecto' : 'proyectos'}`;
      el.grilla.textContent = '';

      if (!filtrados.length) {
        mostrarVacio();
        return;
      }

      ocultarEstado();
      prepararObservador();

      const fragment = document.createDocumentFragment();
      filtrados.forEach((proyecto) => fragment.appendChild(crearTarjeta(proyecto)));
      el.grilla.appendChild(fragment);

      el.grilla.querySelectorAll('.card').forEach((card) => {
        if (observador) observador.observe(card);
      });
    }

    function prepararObservador() {
      if (observador) observador.disconnect();
      observador = null;
      if (menosMovimiento || !('IntersectionObserver' in window)) return;

      observador = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => {
          if (entrada.isIntersecting) {
            entrada.target.classList.add('is-visible');
            observador.unobserve(entrada.target);
          }
        });
      }, { threshold: 0.08 });
    }

    function mostrarVacio() {
      const hayFiltros = state.busqueda || state.categoria !== 'Todos';
      el.estado.textContent = '';
      el.estado.classList.remove('status--error');

      const msg = document.createElement('p');
      msg.textContent = state.busqueda
        ? `Ningún proyecto coincide con "${state.busqueda}".`
        : (hayFiltros ? 'No hay proyectos en esta categoría.' : 'Todavía no hay proyectos para mostrar.');
      el.estado.appendChild(msg);

      if (hayFiltros) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--ghost';
        btn.textContent = 'Quitar filtros';
        btn.addEventListener('click', () => {
          state.categoria = 'Todos';
          state.busqueda = '';
          el.buscador.value = '';
          actualizarFiltros();
          renderizarProyectos();
          escribirHash();
        });
        el.estado.appendChild(btn);
      }
      el.estado.hidden = false;
    }

    function mostrarSkeletons() {
      el.grilla.textContent = '';
      el.contador.textContent = '';
      for (let i = 0; i < 6; i++) {
        const card = document.createElement('article');
        card.className = 'card card--skeleton';
        card.setAttribute('aria-hidden', 'true');
        card.innerHTML =
          '<div class="card__media skeleton"></div>' +
          '<div class="card__body">' +
          '<div class="skeleton skeleton--line skeleton--short"></div>' +
          '<div class="skeleton skeleton--line"></div>' +
          '<div class="skeleton skeleton--line"></div>' +
          '</div>';
        el.grilla.appendChild(card);
      }
    }

    function crearTarjeta(proyecto) {
      const article = document.createElement('article');
      article.className = 'card reveal' + (proyecto.destacado ? ' card--featured' : '');
      if (menosMovimiento || !('IntersectionObserver' in window)) article.classList.add('is-visible');

      const media = document.createElement('div');
      media.className = 'card__media';

      if (proyecto.imagenUrl) {
        const img = document.createElement('img');
        img.src = proyecto.imagenUrl;
        img.alt = proyecto.titulo;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          media.textContent = '';
          media.appendChild(crearPlaceholder('Sin imagen'));
        });
        media.appendChild(img);
      } else {
        media.appendChild(crearPlaceholder('Sin imagen'));
      }

      const body = document.createElement('div');
      body.className = 'card__body';

      const head = document.createElement('div');
      head.className = 'card__head';
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = proyecto.categoria || 'General';
      head.appendChild(badge);
      agregarMeta(head, proyecto.estado, claseEstado(proyecto.estado));
      agregarMeta(head, proyecto.anio);

      const titulo = document.createElement('h3');
      titulo.className = 'card__title';
      titulo.textContent = proyecto.titulo;

      const desc = document.createElement('p');
      desc.className = 'card__desc';
      desc.textContent = proyecto.descripcionCorta;

      const footer = document.createElement('div');
      footer.className = 'card__footer';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card__btn';
      btn.dataset.proyectoId = proyecto.id;
      btn.textContent = 'Ver detalle';
      btn.setAttribute('aria-label', 'Ver detalle de ' + proyecto.titulo);
      footer.appendChild(btn);

      body.append(head, titulo, desc, crearTags(proyecto.herramientas, 4), footer);
      article.append(media, body);
      return article;
    }

    function agregarMeta(contenedor, texto, clase) {
      if (!texto) return;
      const s = document.createElement('span');
      s.className = 'meta__item' + (clase ? ' ' + clase : '');
      s.textContent = texto;
      contenedor.appendChild(s);
    }

    function claseEstado(estado) {
      const e = normalizarTexto(estado);
      if (e.startsWith('termin') || e.startsWith('complet')) return 'meta__item--done';
      if (e.includes('progreso') || e.includes('curso')) return 'meta__item--progress';
      return '';
    }

    function crearTags(herramientas, limite) {
      const cont = document.createElement('div');
      cont.className = 'tags';
      const lista = herramientas || [];
      (limite ? lista.slice(0, limite) : lista).forEach((herr) => {
        const tag = document.createElement('button');
        tag.type = 'button';
        tag.className = 'tag';
        tag.dataset.herramienta = herr;
        tag.textContent = herr;
        tag.title = 'Buscar proyectos con ' + herr;
        cont.appendChild(tag);
      });
      if (limite && lista.length > limite) {
        const mas = document.createElement('span');
        mas.className = 'tag';
        mas.textContent = '+' + (lista.length - limite);
        cont.appendChild(mas);
      }
      return cont;
    }

    function crearPlaceholder(texto) {
      const div = document.createElement('div');
      div.className = 'card__placeholder';
      div.textContent = texto;
      return div;
    }

    /* ---------- Modal ---------- */

    function abrirModal(proyecto, triggerEl) {
      state.ultimoFoco = triggerEl || document.activeElement;
      state.abiertoId = String(proyecto.id);

      el.modalCategoria.textContent = proyecto.categoria || 'General';
      el.modalEstado.className = 'meta__item ' + claseEstado(proyecto.estado);
      el.modalEstado.textContent = proyecto.estado || '';
      el.modalEstado.hidden = !proyecto.estado;
      el.modalAnio.textContent = proyecto.anio || '';
      el.modalAnio.hidden = !proyecto.anio;

      el.modalTitulo.textContent = proyecto.titulo;
      el.modalDetalle.textContent = proyecto.detalleLargo || proyecto.descripcionCorta || '';

      el.modalHerramientas.textContent = '';
      Array.from(crearTags(proyecto.herramientas).children).forEach((tag) => {
        el.modalHerramientas.appendChild(tag);
      });

      el.modalDatos.textContent = '';
      (proyecto.datos || []).forEach((d) => {
        const fila = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = d.clave;
        dd.textContent = d.valor;
        fila.append(dt, dd);
        el.modalDatos.appendChild(fila);
      });
      el.modalDatos.hidden = !(proyecto.datos && proyecto.datos.length);

      if (proyecto.linkRepo && /^https?:\/\//i.test(proyecto.linkRepo)) {
        el.modalLink.href = proyecto.linkRepo;
        el.modalLink.hidden = false;
      } else {
        el.modalLink.removeAttribute('href');
        el.modalLink.hidden = true;
      }

      construirGaleria(proyecto);

      if (!el.modal.open) el.modal.showModal();
      document.body.style.overflow = 'hidden';
      el.modal.querySelector('.modal__scroll').scrollTop = 0;
      escribirHash();
    }

    function alCerrarModal() {
      document.body.style.overflow = '';
      el.modalVisor.textContent = ''; // detiene videos
      state.abiertoId = null;
      escribirHash();
      if (state.ultimoFoco && typeof state.ultimoFoco.focus === 'function') {
        state.ultimoFoco.focus();
      }
    }

    function construirGaleria(proyecto) {
      const items = [];
      [proyecto.imagenUrl].concat(proyecto.imagenesExtra || []).filter(Boolean).forEach((url) => {
        items.push({ tipo: 'imagen', url: url, alt: proyecto.titulo });
      });
      if (proyecto.video && proyecto.video.url) {
        items.push({ tipo: 'video', formato: proyecto.video.tipo, url: proyecto.video.url, alt: 'Video de ' + proyecto.titulo });
      }
      state.galeria = items;

      el.modalMedia.hidden = !items.length;
      el.modalMiniaturas.textContent = '';
      el.modalMiniaturas.hidden = items.length < 2;
      if (!items.length) return;

      items.forEach((item, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'thumb';
        btn.dataset.indice = String(i);
        btn.setAttribute('aria-label', item.tipo === 'video' ? 'Ver video' : 'Ver imagen ' + (i + 1));
        if (item.tipo === 'imagen') {
          const img = document.createElement('img');
          img.src = item.url;
          img.alt = '';
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          btn.appendChild(img);
        } else {
          btn.textContent = '\u25B6';
        }
        el.modalMiniaturas.appendChild(btn);
      });

      mostrarMedio(0);
    }

    function mostrarMedio(indice) {
      const item = state.galeria[indice];
      if (!item) return;
      el.modalVisor.textContent = '';

      if (item.tipo === 'imagen') {
        const img = document.createElement('img');
        img.src = item.url;
        img.alt = item.alt;
        img.referrerPolicy = 'no-referrer';
        el.modalVisor.appendChild(img);
      } else if (item.formato === 'iframe') {
        const frame = document.createElement('iframe');
        frame.src = item.url;
        frame.title = item.alt;
        frame.allow = 'fullscreen; picture-in-picture';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'no-referrer';
        el.modalVisor.appendChild(frame);
      } else {
        const video = document.createElement('video');
        video.src = item.url;
        video.controls = true;
        video.preload = 'metadata';
        video.setAttribute('aria-label', item.alt);
        el.modalVisor.appendChild(video);
      }

      el.modalMiniaturas.querySelectorAll('.thumb').forEach((btn, i) => {
        btn.setAttribute('aria-current', String(i === indice));
      });
    }

    /* ---------- Estado en la URL (#cat=...&q=...&p=...) ---------- */

    function leerHash() {
      try {
        const params = new URLSearchParams(location.hash.replace(/^#/, ''));
        state.categoria = params.get('cat') || 'Todos';
        state.busqueda = params.get('q') || '';
        state.abiertoPendiente = params.get('p') || null;
      } catch (e) { /* sin hash utilizable */ }
    }

    function escribirHash() {
      try {
        const params = new URLSearchParams();
        if (state.categoria !== 'Todos') params.set('cat', state.categoria);
        if (state.busqueda) params.set('q', state.busqueda);
        if (state.abiertoId) params.set('p', state.abiertoId);
        const hash = params.toString();
        history.replaceState(null, '', hash ? '#' + hash : location.pathname + location.search);
      } catch (e) { /* algunos entornos con iframe no permiten tocar la URL */ }
    }

    function abrirDesdeHash() {
      if (!state.abiertoPendiente) return;
      const proyecto = buscarProyecto(state.abiertoPendiente);
      state.abiertoPendiente = null;
      if (proyecto) abrirModal(proyecto, el.grilla);
    }

    /* ---------- Estado general ---------- */

    function mostrarEstado(mensaje, esError, conReintento) {
      el.estado.textContent = '';
      const p = document.createElement('p');
      p.textContent = mensaje;
      el.estado.appendChild(p);

      if (conReintento) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--ghost';
        btn.textContent = 'Reintentar';
        btn.addEventListener('click', cargarProyectos);
        el.estado.appendChild(btn);
      }
      el.estado.classList.toggle('status--error', Boolean(esError));
      el.estado.hidden = false;
    }

    function ocultarEstado() {
      el.estado.hidden = true;
    }

    function normalizarTexto(texto) {
      return String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
    }

    /* ---------- Contacto ---------- */

    function enviarFormulario(event) {
      event.preventDefault();

      const campos = ['nombre', 'email', 'mensaje'].map(n => el.form.elements[n]);
      let valido = true;
      campos.forEach((c) => {
        const ok = c.checkValidity() && c.value.trim() !== '';
        c.setAttribute('aria-invalid', String(!ok));
        if (!ok) valido = false;
      });

      if (!valido) {
        estadoFormulario('Revisá los campos marcados.', 'error');
        const primero = campos.find(c => c.getAttribute('aria-invalid') === 'true');
        if (primero) primero.focus();
        return;
      }

      const datos = {
        nombre: el.form.elements.nombre.value,
        email: el.form.elements.email.value,
        mensaje: el.form.elements.mensaje.value,
        _gotcha: el.form.elements._gotcha.value
      };

      el.formEnviar.disabled = true;
      estadoFormulario('Enviando…', '');

      if (CONFIG.FORM_ENDPOINT.includes('TU_ID')) {
        const asunto = encodeURIComponent('Mensaje desde el portafolio de ' + datos.nombre);
        const cuerpo = encodeURIComponent(datos.mensaje + '\n\n' + datos.nombre + ' (' + datos.email + ')');
        window.location.href = 'mailto:' + CONFIG.EMAIL + '?subject=' + asunto + '&body=' + cuerpo;
        el.formEnviar.disabled = false;
        estadoFormulario('Se abrió tu cliente de correo con el mensaje listo para enviar.', 'ok');
        return;
      }

      fetch(CONFIG.FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(datos)
      })
        .then((resp) => {
          if (!resp.ok) throw new Error('envio');
          el.form.reset();
          estadoFormulario('Mensaje enviado. Te respondo pronto.', 'ok');
        })
        .catch(() => {
          estadoFormulario('No se pudo enviar. Probá de nuevo o escribime a ' + CONFIG.EMAIL + '.', 'error');
        })
        .finally(() => { el.formEnviar.disabled = false; });
    }

    function estadoFormulario(texto, tipo) {
      el.formEstado.textContent = texto;
      el.formEstado.className = 'form__status' + (tipo ? ' form__status--' + tipo : '');
    }

    document.addEventListener('DOMContentLoaded', init);
  })();
