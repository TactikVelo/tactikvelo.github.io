# v77 · Avisos sin pulsaciones

## Comportamiento
- Planner conserva las estrategias, cantidades y formatos de transferencia existentes. Se distingue explícitamente previsión de ingesta.
- En ruta con el móvil: el próximo aviso se actualiza con el GPS y el horario de ruta. Los kJ que muestra son estimados a partir de la posición, nunca medidos. El aviso próximo al punto se muestra temporalmente y se retira automáticamente. Los saltos del GPS no generan una sucesión de avisos antiguos.
- El móvil muestra por separado el siguiente punto de agua previsto. No estima líquido restante sin datos de consumo.
- Simulador: reproduce los avisos y su registro automáticamente. Rebobinar reconstruye el registro. El botón de saltar al próximo aviso sólo sirve para ensayar.
- Garmin v53–v55: el contador nativo de avisos ya avanza automáticamente según el trabajo o el reloj, sin confirmar tomas. Se conservan TV1 y TD1/TD2 y el firmware publicado.
- Analytics: distingue las pausas detectadas de las ingestas desconocidas. Se mantienen las notas opcionales después de la salida.

Los registros manuales previamente guardados en el móvil no se borran ni se convierten en hechos inferidos. No se crean registros nuevos durante la marcha.

## Alcance
No se introduce una recomendación automática nueva de cantidades de carbohidratos. Las cantidades y la planificación de bidones siguen procediendo de la configuración existente. No se registran ingestas reales a partir de avisos, posición GPS o horas de paso.
