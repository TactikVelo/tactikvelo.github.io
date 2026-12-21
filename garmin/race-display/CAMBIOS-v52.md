# Race Display v52 · Banda del mapa

En Planner v62 abre Personalizar pantalla → Banda del mapa. Pulsa «Usar kJ a la derecha» para mantener el desfase y la potencia de 3 segundos en la configuración inicial. Puedes cambiar cualquiera de las tres posiciones. Al repetir un campo se intercambian las posiciones. Las dos opciones de pantalla completa son independientes.

Instala primero el campo v52. Vuelve a copiar el código de pantalla del mismo plan en Connect IQ y sincroniza. En el Edge selecciona TactikVelo en la banda inferior de la página de mapa. Inicia el trayecto y la actividad al aire libre. Los avisos de estado tienen prioridad sobre la banda, incluido SIN REFERENCIA. El mapa es el del Edge. La vista web es un esquema.

Los kJ son trabajo mecánico acumulado a partir de vatios del potenciómetro y tiempo activo. No equivalen a comida consumida ni indican cuánto comer. Sin intervalos válidos aparece --. Los ceros medidos son válidos. PARC. o kJ* indican interrupciones. Se excluyen pausas, intervalos de más de 1,5 s y muestras repetidas. La suma se reinicia al restablecer la actividad. El cálculo local puede diferir del total que registra el Edge. El simulador usa vatios ficticios.

## v52.1 · Trabajo acumulado en Race Original

En Personalizar pantalla → Race Original selecciona Trabajo acumulado (kJ) en Campo 1 o Campo 2. El dato TOTAL kJ comparte contador con el mapa. No altera la otra posición, excepto cuando se intercambian dos opciones repetidas. La banda del mapa se configura por separado. En el Edge 850, los campos opcionales aparecen durante la actividad, no en la vista previa de salida ni en el resumen de meta.

Primero actualiza el campo a v52.1, después copia de nuevo el código TD1 o TD2 y sincroniza. Se conserva TV1. Se usa el valor 8 en una posición opcional, sin modificar las opciones de la banda. Los códigos anteriores siguen siendo válidos.

## Compatibilidad

La banda clásica conserva TD1 y TD2 sin extensión. Una banda personalizada añade M y tres cifras distintas después del perfil y antes de los avisos. De 0 a 7 corresponden a desfase, potencia, distancia restante, trabajo, pulso, cadencia, velocidad y altitud. Para volver a v51 elige «Banda clásica» y vuelve a copiar la pantalla. TV1 y FIT no cambian. TD3 conserva su formato de demostración.

## Comprobación en el Edge

En una ruta conocida verifica el valor tras iniciar, pausar, reanudar y perder señal. Comprueba al terminar que el trabajo es coherente con el registro del dispositivo y que al reiniciar vuelve a cero o --. Queda pendiente la prueba física en Edge 850.
