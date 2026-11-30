/** Fichas metodológicas de IND-01 a IND-06 (Tablas 3 y 9 del documento). */
export const INDICATORS = [
  {
    id: 'IND-01',
    name: 'Actividades creadas e iniciadas',
    formula: 'Conteo de actividades únicas creadas y de actividades únicas iniciadas en el periodo (se muestran por separado).',
    source_events: ['activity_created', 'activity_started'],
    limitations: 'Una actividad creada no necesariamente se inició; no se suman como si fueran distintas.',
  },
  {
    id: 'IND-02',
    name: 'Tasa de exportación',
    formula: 'Actividades únicas exportadas dentro de la ventana / actividades únicas iniciadas × 100',
    source_events: ['activity_started', 'activity_exported'],
    limitations: 'Requiere activity_id y una ventana de observación. Varias exportaciones de una actividad cuentan una vez.',
  },
  {
    id: 'IND-03',
    name: 'Tasa de finalización registrada',
    formula: 'Actividades únicas con activity_completed dentro de la ventana / actividades únicas iniciadas × 100',
    source_events: ['activity_started', 'activity_completed'],
    limitations: 'No equivale a completitud ni a calidad pedagógica.',
  },
  {
    id: 'IND-04',
    name: 'Interacciones con asistentes de IAG',
    formula: 'Conteo de prompt_submitted y de ai_suggestion_generated (por separado).',
    source_events: ['prompt_submitted', 'ai_suggestion_generated'],
    limitations: 'Una solicitud no siempre produce una sugerencia; no son equivalentes.',
  },
  {
    id: 'IND-05',
    name: 'Tasa de resolución de sugerencias',
    formula: 'Sugerencias con resolución registrada / sugerencias generadas × 100, distinguiendo aceptada, rechazada y ajuste solicitado.',
    source_events: ['ai_suggestion_generated', 'ai_suggestion_resolved'],
    limitations: 'Cada resolución debe asociarse a su suggestion_id. Las pendientes se muestran aparte.',
  },
  {
    id: 'IND-06',
    name: 'Frecuencia de edición manual',
    formula: 'Conteo de eventos manual_edit_applied.',
    source_events: ['manual_edit_applied'],
    limitations: 'No mide calidad, esfuerzo ni desempeño del docente; no se captura el texto editado.',
  },
] as const;
