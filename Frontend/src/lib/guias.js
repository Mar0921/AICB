// Pasos de la guía de cada página. Generado a partir de la misma definición que usa el lienzo de Claude Design.
// sel: selector CSS del elemento que se resalta (sin sel, la tarjeta aparece centrada).
// Solo tienen guía: Mis trayectorias (docente y CEEDi), la contextualización, los 6 asistentes y la exportación.
const GUIAS = {
  "mis-trayectorias": [
    {
      "sel": null,
      "titulo": "Te damos la bienvenida a Mis trayectorias",
      "texto": "Aquí gestionas las trayectorias formativas que creaste. En pocos pasos te mostramos qué hace cada sección."
    },
    {
      "sel": "[data-guia=\"menu\"]",
      "titulo": "Menú principal",
      "texto": "Desde aquí vas a tus trayectorias, al chat con el equipo del CEEDi, a la analítica de uso y a los recursos institucionales."
    },
    {
      "sel": ".nt",
      "titulo": "Crea una trayectoria",
      "texto": "Pasa el cursor por el botón y elige: crear la trayectoria con el asistente de diseño curricular o empezar por el formulario de contextualización."
    },
    {
      "sel": "[data-guia=\"filtros\"]",
      "titulo": "Busca y filtra",
      "texto": "Escribe el nombre de una trayectoria o de un programa, o filtra por estado: pendientes, en progreso o completadas."
    },
    {
      "sel": "[data-guia=\"tabla\"]",
      "titulo": "Tus trayectorias",
      "texto": "Cada fila muestra el programa, el avance, el estado y las fechas de creación y de última edición."
    },
    {
      "sel": "[data-guia=\"acciones\"]",
      "titulo": "Acciones de cada trayectoria",
      "texto": "Ver la vista previa, revisar la analítica, editar en el Centro de diseño, consultar el historial de versiones, descargar o borrar."
    },
    {
      "sel": ".usuario",
      "titulo": "Tu cuenta",
      "texto": "Abre este menú para ir a la configuración de tu perfil o cerrar sesión."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "trayectorias-ceedi": [
    {
      "sel": null,
      "titulo": "Te damos la bienvenida, {nombre}",
      "texto": "Como colaboradora del CEEDi ves todas las trayectorias del cuerpo docente, y también puedes crear, editar y borrar trayectorias. Te mostramos cómo."
    },
    {
      "sel": "[data-guia=\"menu\"]",
      "titulo": "Menú principal",
      "texto": "Desde aquí vas a las trayectorias, al chat con docentes, a la analítica de uso y a los recursos institucionales."
    },
    {
      "sel": ".nt",
      "titulo": "Crea una trayectoria",
      "texto": "Pasa el cursor por el botón y elige: crear la trayectoria con el asistente de diseño curricular o empezar por el formulario de contextualización."
    },
    {
      "sel": "[data-guia=\"resumen\"]",
      "titulo": "Resumen general",
      "texto": "Cuántas trayectorias hay en total y cuántas están en progreso, pendientes o completadas."
    },
    {
      "sel": "[data-guia=\"filtros\"]",
      "titulo": "Busca y filtra",
      "texto": "Busca por trayectoria, programa o docente, elige un programa académico o filtra por estado."
    },
    {
      "sel": "[data-guia=\"tabla\"]",
      "titulo": "Trayectorias del cuerpo docente",
      "texto": "Cada fila muestra quién la creó, el estado, el avance y la fecha de la última edición."
    },
    {
      "sel": "[data-guia=\"acciones\"]",
      "titulo": "Acciones de cada trayectoria",
      "texto": "Ver la vista previa, revisar la analítica, editar en el Centro de diseño, consultar el historial, descargar, comentar con su docente en el chat o borrar."
    },
    {
      "sel": ".usuario",
      "titulo": "Tu cuenta",
      "texto": "Abre este menú para ir a la configuración de tu perfil o cerrar sesión."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "contextualizacion": [
    {
      "sel": null,
      "titulo": "Contextualización de la trayectoria",
      "texto": "Cuéntanos sobre tu curso una sola vez: los 6 asistentes usarán esta información. Son 5 partes cortas."
    },
    {
      "sel": "[data-guia=\"partes\"]",
      "titulo": "Las 5 partes",
      "texto": "Ve en qué parte estás y salta a cualquiera con un clic. La barra muestra tu avance."
    },
    {
      "sel": "[data-guia=\"borrador\"]",
      "titulo": "Guardado automático",
      "texto": "Guardamos tu borrador mientras escribes, así que puedes salir y volver después."
    },
    {
      "sel": "[data-guia=\"formulario\"]",
      "titulo": "El formulario",
      "texto": "Completa los campos de la parte en la que estás. Los marcados con * son obligatorios."
    },
    {
      "sel": "[data-guia=\"pie\"]",
      "titulo": "Avanza a tu ritmo",
      "texto": "Continúa a la parte siguiente o vuelve a la anterior. Las partes 2, 3 y 4 se pueden omitir y completar después."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "asistente-1": [
    {
      "sel": null,
      "titulo": "Asistente 1 · Diseño curricular UAO",
      "texto": "Te ayuda a definir competencias, niveles de desempeño, resultados de aprendizaje y criterios de evaluación. Te mostramos cómo trabajar con él."
    },
    {
      "sel": "nav[aria-label=\"Ruta de navegación\"]",
      "titulo": "Ruta de navegación",
      "texto": "Te muestra dónde estás. Haz clic en un nivel anterior para volver."
    },
    {
      "sel": "[data-guia=\"encabezado\"]",
      "titulo": "Encabezado del asistente",
      "texto": "Muestra el asistente y la trayectoria en la que trabajas. En el botón de tres puntos encuentras más opciones."
    },
    {
      "sel": "[role=\"log\"]",
      "titulo": "Conversación",
      "texto": "Aquí ves tus mensajes y las propuestas del asistente, en orden."
    },
    {
      "sel": "[data-guia=\"propuesta\"]",
      "titulo": "Tú decides sobre cada propuesta",
      "texto": "Acepta e integra la propuesta, edítala, pide otra versión o recházala. La IA propone; tú decides."
    },
    {
      "sel": "[data-guia=\"mensaje\"]",
      "titulo": "Escribe tu mensaje",
      "texto": "Pide lo que necesitas con tus palabras. Con el clip adjuntas documentos de apoyo."
    },
    {
      "sel": "aside[aria-label=\"Progreso del diseño\"]",
      "titulo": "Progreso del diseño",
      "texto": "Las etapas del asistente: las completadas, la que está en curso y las que siguen."
    },
    {
      "sel": "[data-guia=\"siguiente\"]",
      "titulo": "Siguiente paso sugerido",
      "texto": "Cuando termines las etapas, te indicamos con qué continuar."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "asistente-2": [
    {
      "sel": null,
      "titulo": "Asistente 2 · Diseño microcurricular UAO",
      "texto": "Construye la matriz de alineación de actividades con metas, medios de evaluación y semanas. Te mostramos cómo trabajar con él."
    },
    {
      "sel": "nav[aria-label=\"Ruta de navegación\"]",
      "titulo": "Ruta de navegación",
      "texto": "Te muestra dónde estás. Haz clic en un nivel anterior para volver."
    },
    {
      "sel": "[data-guia=\"encabezado\"]",
      "titulo": "Encabezado del asistente",
      "texto": "Muestra el asistente y la trayectoria en la que trabajas. En el botón de tres puntos encuentras más opciones."
    },
    {
      "sel": "[role=\"log\"]",
      "titulo": "Conversación",
      "texto": "Aquí ves tus mensajes y las propuestas del asistente, en orden."
    },
    {
      "sel": "[data-guia=\"propuesta\"]",
      "titulo": "Tú decides sobre cada propuesta",
      "texto": "Acepta e integra la propuesta, edítala, pide otra versión o recházala. La IA propone; tú decides."
    },
    {
      "sel": "[data-guia=\"mensaje\"]",
      "titulo": "Escribe tu mensaje",
      "texto": "Pide lo que necesitas con tus palabras. Con el clip adjuntas documentos de apoyo."
    },
    {
      "sel": "aside[aria-label=\"Progreso del diseño\"]",
      "titulo": "Progreso del diseño",
      "texto": "Las etapas del asistente: las completadas, la que está en curso y las que siguen."
    },
    {
      "sel": "[data-guia=\"siguiente\"]",
      "titulo": "Siguiente paso sugerido",
      "texto": "Cuando termines las etapas, te indicamos con qué continuar."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "asistente-3": [
    {
      "sel": null,
      "titulo": "Asistente 3 · Diseña UAO",
      "texto": "Profundiza cada actividad de aprendizaje con el modelo Canvas. Te mostramos cómo trabajar con él."
    },
    {
      "sel": "nav[aria-label=\"Ruta de navegación\"]",
      "titulo": "Ruta de navegación",
      "texto": "Te muestra dónde estás. Haz clic en un nivel anterior para volver."
    },
    {
      "sel": "[data-guia=\"encabezado\"]",
      "titulo": "Encabezado del asistente",
      "texto": "Muestra el asistente y la trayectoria en la que trabajas. En el botón de tres puntos encuentras más opciones."
    },
    {
      "sel": "[role=\"log\"]",
      "titulo": "Conversación",
      "texto": "Aquí ves tus mensajes y las propuestas del asistente, en orden."
    },
    {
      "sel": "[data-guia=\"propuesta\"]",
      "titulo": "Tú decides sobre cada propuesta",
      "texto": "Acepta e integra la propuesta, edítala, pide otra versión o recházala. La IA propone; tú decides."
    },
    {
      "sel": "[data-guia=\"mensaje\"]",
      "titulo": "Escribe tu mensaje",
      "texto": "Pide lo que necesitas con tus palabras. Con el clip adjuntas documentos de apoyo."
    },
    {
      "sel": "aside[aria-label=\"Progreso del diseño\"]",
      "titulo": "Progreso del diseño",
      "texto": "Las etapas del asistente: las completadas, la que está en curso y las que siguen."
    },
    {
      "sel": "[data-guia=\"siguiente\"]",
      "titulo": "Siguiente paso sugerido",
      "texto": "Cuando termines las etapas, te indicamos con qué continuar."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "asistente-4": [
    {
      "sel": null,
      "titulo": "Asistente 4 · Instrumentos de evaluación UAO",
      "texto": "Diseña rúbricas analíticas, con escala de 0 a 5, y cuestionarios. Te mostramos cómo trabajar con él."
    },
    {
      "sel": "nav[aria-label=\"Ruta de navegación\"]",
      "titulo": "Ruta de navegación",
      "texto": "Te muestra dónde estás. Haz clic en un nivel anterior para volver."
    },
    {
      "sel": "[data-guia=\"encabezado\"]",
      "titulo": "Encabezado del asistente",
      "texto": "Muestra el asistente y la trayectoria en la que trabajas. En el botón de tres puntos encuentras más opciones."
    },
    {
      "sel": "[role=\"log\"]",
      "titulo": "Conversación",
      "texto": "Aquí ves tus mensajes y las propuestas del asistente, en orden."
    },
    {
      "sel": "[data-guia=\"propuesta\"]",
      "titulo": "Tú decides sobre cada propuesta",
      "texto": "Acepta e integra la propuesta, edítala, pide otra versión o recházala. La IA propone; tú decides."
    },
    {
      "sel": "[data-guia=\"mensaje\"]",
      "titulo": "Escribe tu mensaje",
      "texto": "Pide lo que necesitas con tus palabras. Con el clip adjuntas documentos de apoyo."
    },
    {
      "sel": "aside[aria-label=\"Progreso del diseño\"]",
      "titulo": "Progreso del diseño",
      "texto": "Las etapas del asistente: las completadas, la que está en curso y las que siguen."
    },
    {
      "sel": "[data-guia=\"siguiente\"]",
      "titulo": "Siguiente paso sugerido",
      "texto": "Cuando termines las etapas, te indicamos con qué continuar."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "asistente-5": [
    {
      "sel": null,
      "titulo": "Asistente 5 · AUREA",
      "texto": "Selecciona o genera portadas, banners e infografías con la identidad UAO. Te mostramos cómo trabajar con él."
    },
    {
      "sel": "nav[aria-label=\"Ruta de navegación\"]",
      "titulo": "Ruta de navegación",
      "texto": "Te muestra dónde estás. Haz clic en un nivel anterior para volver."
    },
    {
      "sel": "[data-guia=\"encabezado\"]",
      "titulo": "Encabezado del asistente",
      "texto": "Muestra el asistente y la trayectoria en la que trabajas. En el botón de tres puntos encuentras más opciones."
    },
    {
      "sel": "[role=\"log\"]",
      "titulo": "Conversación",
      "texto": "Aquí ves tus mensajes y las propuestas del asistente, en orden."
    },
    {
      "sel": "[data-guia=\"propuesta\"]",
      "titulo": "Tú decides sobre cada propuesta",
      "texto": "Acepta e integra la propuesta, edítala, pide otra versión o recházala. La IA propone; tú decides."
    },
    {
      "sel": "[data-guia=\"mensaje\"]",
      "titulo": "Escribe tu mensaje",
      "texto": "Pide lo que necesitas con tus palabras. Con el clip adjuntas documentos de apoyo."
    },
    {
      "sel": "aside[aria-label=\"Progreso del diseño\"]",
      "titulo": "Progreso del diseño",
      "texto": "Las etapas del asistente: las completadas, la que está en curso y las que siguen."
    },
    {
      "sel": "[data-guia=\"siguiente\"]",
      "titulo": "Siguiente paso sugerido",
      "texto": "Cuando termines las etapas, te indicamos con qué continuar."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "asistente-6": [
    {
      "sel": null,
      "titulo": "Asistente 6 · Guiones técnicos audiovisuales",
      "texto": "Convierte guiones literarios en guiones técnicos por escenas y planos. Te mostramos cómo trabajar con él."
    },
    {
      "sel": "nav[aria-label=\"Ruta de navegación\"]",
      "titulo": "Ruta de navegación",
      "texto": "Te muestra dónde estás. Haz clic en un nivel anterior para volver."
    },
    {
      "sel": "[data-guia=\"encabezado\"]",
      "titulo": "Encabezado del asistente",
      "texto": "Muestra el asistente y la trayectoria en la que trabajas. En el botón de tres puntos encuentras más opciones."
    },
    {
      "sel": "[role=\"log\"]",
      "titulo": "Conversación",
      "texto": "Aquí ves tus mensajes y las propuestas del asistente, en orden."
    },
    {
      "sel": "[data-guia=\"propuesta\"]",
      "titulo": "Tú decides sobre cada propuesta",
      "texto": "Acepta e integra la propuesta, edítala, pide otra versión o recházala. La IA propone; tú decides."
    },
    {
      "sel": "[data-guia=\"mensaje\"]",
      "titulo": "Escribe tu mensaje",
      "texto": "Pide lo que necesitas con tus palabras. Con el clip adjuntas documentos de apoyo."
    },
    {
      "sel": "aside[aria-label=\"Progreso del diseño\"]",
      "titulo": "Progreso del diseño",
      "texto": "Las etapas del asistente: las completadas, la que está en curso y las que siguen."
    },
    {
      "sel": "[data-guia=\"siguiente\"]",
      "titulo": "Siguiente paso sugerido",
      "texto": "Cuando termines las etapas, te indicamos con qué continuar."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ],
  "exportacion": [
    {
      "sel": null,
      "titulo": "Consolidación y exportación",
      "texto": "Reúne en un solo paquete lo que construiste y descárgalo en el formato que necesites, en 3 pasos."
    },
    {
      "sel": "[data-guia=\"componentes\"]",
      "titulo": "1. Elige los componentes",
      "texto": "Marca qué partes quieres incluir: diseño, analítica, historial de versiones y más."
    },
    {
      "sel": "[data-guia=\"formato\"]",
      "titulo": "2. Elige el formato",
      "texto": "PDF, Word, Excel o CSV, según el uso que le darás al documento."
    },
    {
      "sel": "[data-guia=\"descarga\"]",
      "titulo": "3. Descarga",
      "texto": "Revisa el resumen de tu paquete y descárgalo."
    },
    {
      "sel": ".nav-ayuda",
      "titulo": "¿Necesitas repasar?",
      "texto": "Vuelve a ver esta guía cuando quieras con el botón Ayuda del menú."
    }
  ]
};

export default GUIAS;
