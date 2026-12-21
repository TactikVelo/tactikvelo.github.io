# Race Display v53 · Estrategia en kJ

## Preparar el Edge

1. Instala el campo v53. En **Estrategia de la ruta**, elige **Por kJ**, **Por tiempo** o **Del plan** y marca **Usar Race Display v53 en Garmin**.
2. En **Race Display**, descarga el FIT vinculado y copia el TV1 y el TD1 o TD2 de la misma versión del plan en Connect IQ. Guarda y sincroniza. Al cambiar de modalidad, sustituye también el FIT para evitar avisos duplicados.
3. En el Edge, activa el trayecto y comprueba el identificador, el objetivo y la primera toma antes de pulsar START. Los controles de inicio y navegación siguen activos. Los cambios durante la actividad se aplican tras reiniciarla.

Si aún usas v52 o una versión anterior, deja la opción v53 desactivada y vuelve a generar pantalla y trayecto. TD1 contiene la pantalla y los avisos. TD2 incorpora además desnivel y subidas. Ambos admiten la estrategia v53. TV1 conserva los tiempos del plan. La demo TD3 sigue funcionando con sus puntos de bebida y recarga.

## Leer la pantalla

Antes de salir verás el presupuesto de trabajo en kJ o, si es automático, el total previsto. En marcha, **+22 VS. PLAN** significa que has acumulado 22 kJ más de lo previsto para ese punto de la ruta. El desfase de tiempo sigue medido en minutos y segundos. En la banda del mapa selecciona **Trabajo** para alternar cada cinco segundos entre el total y la diferencia de kJ.

El campo suma potencia medida por tiempo activo. Los kJ expresan trabajo mecánico. No equivalen a calorías ingeridas ni determinan una cantidad de comida. Un cero medido es válido. Si hay interrupciones, **PARC.** marca la suma parcial y se oculta la comparación. Sin intervalos válidos se muestra **--**.

| Modo | Cuándo se muestra el aviso |
|---|---|
| Por kJ | Al alcanzar el primer umbral y luego el intervalo de trabajo elegido, con al menos 10 minutos en marcha para el disparo por trabajo. El tiempo máximo también puede activar el aviso. |
| Por tiempo | Al cumplirse el primer intervalo y después cada intervalo de minutos en marcha, con o sin potenciómetro. |
| Del plan | Se conservan los puntos de comida por distancia. |

**COMIDA RELOJ** indica que faltan muestras de potencia en el intervalo. El reloj usa el menor de los minutos configurados para esa toma y el límite de respaldo. Se vuelve a comprobar la potencia en el intervalo siguiente. **COMIDA 2/4 · AHORA** es el segundo aviso de los cuatro preparados. El contador avanza al mostrar el aviso, sin registrar que se haya comido. El siguiente intervalo parte de ese instante. No se acumula una cola de avisos atrasados.

Las pausas del cronómetro y las paradas del plan que reconoce el campo detienen el contador. Una toma que vence al entrar en una parada queda **AL SALIR**. Sin referencia de trayecto se ocultan los avisos. En modo dinámico el campo sustituye los puntos fijos de comida y mantiene los de agua y los giros. Los avisos son visuales. Atiende primero a la conducción y usa el recordatorio cuando sea seguro.

## Compatibilidad técnica

La extensión opcional `K1` va después del perfil y de la banda `M`, si existen, y antes de los puntos y el terreno. Mantiene el límite de 837 caracteres, el identificador TV1 y la comprobación de integridad del TD. Los campos se codifican en base 36 mayúscula.

| Campo en orden de lectura | Caracteres | Valores |
|---|---:|---|
| Versión | 2 | K1 |
| Modo | 1 | 0 del plan, 1 por trabajo, 2 por tiempo |
| Primer umbral e intervalo en kJ | 3 cada uno | 1 a 3000 |
| Primer aviso, intervalo y límite en minutos | 2 cada uno | 1 a 180. En modo por trabajo el límite efectivo es de al menos 10 min. |
| Número de avisos | 2 | 0 a 160, siempre 0 en modo 0 |
| Presupuesto | 4 | 0 automático o 1 a 99 999 kJ |
| Número de puntos | 2 | 2 a 40 |
| Metros y kJ acumulados de cada punto | 4 cada uno | Inicio en (0, 0), distancias crecientes hasta la meta y trabajo no decreciente |

El trabajo previsto se interpola entre puntos. La simulación del campo calcula potencia ficticia a partir de la curva. Los códigos sin K mantienen el comportamiento anterior. Se puede validar una pareja de códigos con `python3 build-plan.py --check-only --code plan.txt --display pantalla.txt`.

Para comprobarlo en el dispositivo, prueba un cambio de intensidad, un tramo a 0 W, pérdida y recuperación del sensor, pausa, parada programada, meta y reinicio. Verifica los tres modos y el mapa. La compilación genérica no certifica el uso de memoria, el dibujo ni el comportamiento de cada modelo.
