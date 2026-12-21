# Race Display v54 · Tres vistas, una aplicación

1. Actualiza el campo Connect IQ existente (mismo ID). En Planner abre Race Display y Personalizar pantalla.
2. En Diseño selecciona Race Original o Race kJ. Activa Subida automática si quieres que esa vista aparezca dentro de los rangos de ascensión del plan. El campo vuelve automáticamente al diseño elegido al coronar.
3. Copia TD1 o TD2 nuevo en Connect IQ. TV1 y FIT conservan la misma referencia si solo se cambia el diseño. Mantén el mapa del Edge con su banda configurable.

Race Original conserva el diseño clásico. TOTAL kJ se añade solo si se selecciona como Campo 1 o 2. Race kJ muestra desfase temporal, trabajo real total, diferencia y trabajo previsto en la posición actual, potencia y trabajo previsto hasta la próxima cima. Subida pone el coste restante hasta coronar en primer plano, junto con distancia, potencia y total de la actividad. No se presenta el trabajo real desde el pie de la subida como medido si no se ha registrado específicamente.

Los kJ son trabajo mecánico. Sin muestras de potencia se muestran guiones. Los cortes dejan un subtotal parcial y se oculta la diferencia. Los valores previstos dependen de la curva y su compresión. CIMA kJ EST. incluye solo trabajo previsto restante en el plan. Si no hay cimas, muestra --. Durante pausa, parada, ausencia de referencia, configuración pendiente o meta se mantiene la pantalla de estado habitual. Los giros y avisos existentes conservan su espacio. La banda del mapa es independiente.

## Compatibilidad técnica

TD1/TD2 admiten un bloque opcional V después de M y antes de K1. V1 significa Race kJ, V2 Original con subida automática y V3 Race kJ con subida automática. Le siguen dos dígitos en base 36 para el número de ascensiones y pares de cuatro caracteres para inicio y fin en metros (máximo 40). Se rechazan rangos solapados o fuera de la ruta y se conserva el límite de 837 caracteres. Sin V, el campo usa Race Original. TD1/TD2 y TD3 anteriores siguen leyéndose. Para volver a v53, selecciona Original y desactiva Subida automática, vuelve a copiar el código.

La curva K1 puede añadirse para comparaciones sin crear nuevos avisos cuando el diseño requiere trabajo y la ruta tiene una curva válida. Las preparaciones antiguas sin curva o rangos completos pueden requerir volver a preparar la ruta desde Planner.

El campo conserva el mismo identificador de aplicación. Las comprobaciones de compilación genérica no sustituyen la prueba física en Edge.
