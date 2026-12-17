# Notas de TactikVelo

App web estática (sin servidor) para planificar rutas en bici. Es un proyecto propio, aparte de cualquier otra app.

## Imagen (lo único que cambia respecto a la versión anterior)
- Nombre y logotipo: TactikVelo. El signo está en `icons/mark.svg` (y `brand.js` lo dibuja en el lienzo con los mismos trazos). Los PNG se generan con `NODE_PATH=<node_modules globales> node tools/iconos.mjs` (necesita Playwright; solo para desarrollo).
- Paleta de marca (`css/tokens.css`): Peloton Navy `#0B111E`, Tactical Volt `#D2FF00`, Aero Cyan `#00E5FF`, Topo Slate `#233044`. **El color es siempre un dato; los controles van en blanco o neutros.** El volt marca el track, los avituallamientos críticos y el objetivo de comida; el cian, la meteorología; el rojo, el error. El viento, la temperatura, la lluvia y las subidas conservan sus colores (`--k-*`, `--w-*`, y las categorías en `R.CAT_COLOR`), y las flechas del mapa usan el mismo color que la leyenda. En Modo sol se usan `--tick` y `--meteo`, porque el volt sobre blanco no se lee.
- Oscura por defecto. «Modo sol» (claro) se activa desde el pie de la página y se guarda en `tv-theme`. El volt sobre blanco no se lee (1,2:1): en claro, el botón principal es navy con texto volt.
- Tipografía local, sin servicios externos: Inter (texto) y Saira (logotipo y cifras grandes), en `fonts/` con sus licencias.
- Mapa nocturno: las mismas teselas de OpenStreetMap con un filtro CSS (en la ficha, `ctx.filter`; si el navegador no lo admite, el mapa sale claro).
- La ficha para compartir es oscura; la chuleta es clara (se imprime).
- Las claves de `localStorage` son `tv-*`. La primera vez se copian las antiguas `ruta-*` sin borrarlas.

## Lo que falta (ideas ya pensadas)
**Vista rápida** (`openQuick`/`renderQuick`, un `<dialog>` propio con id `qv`): consulta de solo lectura con salida y llegada, alertas, la hoja de ruta sin repechos (con «siguiente» si la salida está en marcha, según el plan y no por GPS), comida y agua, y el tiempo hora a hora. Las funciones puras son `rideAlerts`, `hourlyRows` y `quickView` (`logic.js`). Mantener la pantalla encendida usa Wake Lock y se guarda en `tv-wake`. No guarda una copia sin conexión: si se recarga sin red, no hay previsión. Al reabrir una ruta con la salida de hace menos de 8 h, no se mueve a mañana. Menú desplegable en la cabecera (la marca abre acciones, secciones, bloques y ajustes; «Llevar y compartir» va a la derecha; `goTo()` abre y lleva a cada entrada), iconos de línea en vez de emojis en pantalla, avituallamiento como línea de tiempo, tarjetas de subida con minigráfico y brújula de viento. Sin tocar la lógica.

## Notas técnicas heredadas

## Qué es
App estática, sin servidor, para planificar una salida en bici: se sube un .gpx/.fit y calcula hora de paso, viento, tiempo, luz, subidas, muros, avituallamiento, ficha y chuleta para compartir, y exporta un .gpx con avisos para el Garmin. Está en la raíz del repositorio.

## Archivos
- `app.js`: interfaz y estado (`S`). Plantillas en cadenas, eventos con `data-act` y delegación. Guarda por ruta en `localStorage`.
- `logic.js`: funciones puras (se prueban con `node`): subidas con categoría, muros, mejor hora y mejor día, plan de comida (`fuelPlan`), enlace del plan (`encodePlan`/`decodePlan`), comparar con lo real (`compareRide`), exportar GPX.
- `timeline`, `findClimbs` y los lectores de GPX/FIT viven en `lib/track.js` (`logic.js` solo los reexporta).
- `card.js` (ficha PNG), `chuleta.js` (imagen estrecha de puertos y comida), `css/app.css`, `ejemplo.gpx` (ruta inventada para probar), `vendor/` (Leaflet).
- Pruebas: `tests/logic.test.mjs`, `tests/robustez.test.mjs`, `tests/pwa.test.mjs`, `tests/marca.test.mjs`.

## Servicios externos (todos gratuitos y pueden fallar)
Open-Meteo (tiempo y altitud del terreno), Overpass/OpenStreetMap (fuentes, nombres de puertos, superficie; 3 servidores con reintento) y teselas de OpenStreetMap. **Desde el sandbox de Claude están bloqueados**: se prueban con respuestas simuladas.

## Cómo probar
- `node --test tests/*.test.mjs` (todas deben pasar).
- En el navegador: `python3 -m http.server 8765` desde la raíz, y Playwright (ya instalado) contra `http://localhost:8765/`, interceptando Open-Meteo, Overpass y las teselas.

## Cómo se publica
- GitHub Pages desde `main` (carpeta raíz). El repositorio tiene que ser público para tener Pages gratis.
- Antes de publicar: `node --test tests/*.test.mjs` y repasar en el navegador. Solo se publica cuando el usuario dice que sí.
- Comparte origen (`*.github.io`) con otros proyectos de la misma cuenta, por eso las claves de `localStorage` empiezan por `tv-` y no hay service worker (un SW de otro proyecto podría borrar su caché). Se instala igualmente desde Chrome o Safari.

## Independencia
- No depende de nada fuera de este repositorio ni nombra a otros proyectos: lo comprueba `tests/pwa.test.mjs`.
- `lib/track.js` (lectores GPX/FIT, `timeline`, `findClimbs`) es el original; `logic.js` lo reexporta.
- `config.js`: `PACING_URL` en `null` oculta los botones que llevaban a otra app.
- Manifest (`manifest.webmanifest`): `id`, `scope` y `start_url` «./».
- Botón «Instalar» en la pantalla inicial (`installRow`, `installApp`): usa `beforeinstallprompt` si el navegador lo da; si no, pasos para Chrome o Safari.

## Decisiones y trampas
- **Strava aparcado a petición del usuario:** se construyó y se revirtió. Strava solo deja conectar a la cuenta de quien registra la app hasta que la revisan. No rehacerlo salvo que se pida.
- **.gpx con horas de paso:** se escriben con fecha del 1 de enero de 2020, porque Garmin Connect rechaza horas futuras. Solo cuenta el tiempo entre puntos.
- **Altitud:** la del archivo (por defecto) o la del terreno (Copernicus vía Open-Meteo, 90 m, no ve puentes ni túneles). Los avisos de muro solo se calculan con la del archivo y poco ruido.
- **Subidas:** detección a dos escalas (puertos y repechos) sobre altitud limpiada; categoría por longitud × pendiente media. Los nombres vienen de OpenStreetMap y se pueden cambiar a mano.
- **Entradas ajenas** (enlaces #p=, archivos subidos): se validan y acotan; nunca confiar en ellas.
- **Avituallamientos de la carrera:** son waypoints de tipo `oficial` (`S.wps`) con `water` (rellenar bidones) y `food` (`no` | `mio` | `suyo`). Vienen de los `<wpt>` del .gpx que parecen avituallamientos (`stationsFromWpts`) o de km escritos a mano (`parseKmList`). `fuelPlan` recibe `stations`: `stationTomas` mueve o añade una toma allí y quita las vecinas; con `suyo` la toma es `AVIT_FOOD` (no sale de la despensa ni de la lista para llevar). El relleno entra en `drinkObj`. El tiempo parado no se suma a las horas de paso. `parseGPX` devuelve `wpts`.
- **Poblaciones en el perfil:** `townsAlong` y `placeTowns`, de la misma consulta de Overpass que las fuentes (caché `tv-osm3`, ahora con ciudades y habitantes).

## Perfil a pantalla completa
Botón del perfil → `<dialog id="pfull">` con la misma `profileSvg` en una ventana `S.pfv = [d0, d1]` (m). Pellizco, arrastre, toque (doble toque = ×2), rueda y teclado (flechas, +, −, Inicio). El eje es siempre en km. La escala vertical y las tomas se fijan durante un gesto (`PF.yr`, `PF.feeds`). Los plegables se recuerdan entre rutas en `tv-open`.

## Vista rápida, sin conexión y GPS
- **Vista rápida** (`renderQuick`, `<dialog id="qv">`): la hoja de ruta entera por horas, con los hidratos de cada hora frente a su objetivo, lo próximo («Ahora»), agua, totales, puertos y el tiempo resumido en una línea. La tabla hora a hora y «Qué llevas» van en `<details>` cerrados. Las funciones puras están en `logic.js` (`quickView`, `qvHours`, `wxSummary`, `nextUp`, `routePos`).
- **GPS** («Ver dónde voy»): solo se enciende al pulsar el botón, se apaga al cerrar o al ocultar la página y no envía nada fuera del móvil. Con una posición válida manda el GPS sobre el reloj (ir más lento que el plan es lo normal). `routePos` busca la posición cerca de donde se esperaba para no confundir la ida con la vuelta; una lectura de más de 2 min no se muestra.
- **Previsión guardada** (`tv-prevision`, una sola entrada: la última ruta): clave = coordenadas de las muestras + día, así que no vale para otro sentido, tramo o día. Sin red se usa y se avisa («Previsión guardada el…»); con red se cambia por la nueva. Una respuesta que llega tarde (la clave ya cambió) se descarta.
- **Firme (superficie)**: si falla un trozo de la consulta, los buenos se guardan y el reintento pide solo los que faltan (`miss:1`).
- **Service worker** (`sw.js`): guarda todo lo que carga la app (`PRECACHE`; una prueba exige que no falte nada) y la sirve sin red. Con red va primero la red (3 s para la página, 12 s para el resto) y la copia es el respaldo; un 404/503 pasajero no se entrega si hay copia buena; las páginas con `?parámetros` comparten la copia de `index.html`. No guarda mapas ni peticiones de otros orígenes. **Al publicar cambios que añadan archivos, súbele el número a `CACHE` (`tv-v1` → `tv-v2`)**; las cachés `tv-` antiguas se borran solas. Riesgo conocido: con una conexión muy lenta puede mezclar un módulo nuevo con otro viejo hasta la siguiente carga.

## Plan inteligente (tomas, agua, sodio) y ropa
- **Terreno minuto a minuto** (`terrainMinutes`, `terrainIn`): pendiente y velocidad de ese minuto y del siguiente (vale el peor). Clases en carretera: `ok` (−5…+5 % y ≤ 45 km/h: una bajada suave es buen sitio para comer rodando, con las manos libres), `regular` (solo gel o bebida: −5…−6,5 %, o 45–47 km/h en bajada), `malo` (bajada < −6,5 % o > 47 km/h, rampa > 8 %), `prohibido` (bajada < −8 % o > 50 km/h, rampa > 12 %) y `parada`. En gravel y MTB los umbrales son los estrictos de antes (`ok` solo hasta −1,5 %, `malo` desde −3 % o 40 km/h). Los sólidos se admiten hasta −4 % y 45 km/h. `before`: `'puerto'` si en los próximos 5–45 min hay una subida de ≥ 150 m y > 4 % medida desde el punto más bajo de la ventana (coste −20, el texto de la toma dice «antes del puerto: llegas con energía»), `true` si es una subida de > 5 % (−8). Es la única medida de terreno para colocar tomas, elegir alimento y mostrar el contexto de cada toma.
- **Tomas** (`smartTomaTimes`, en `feedingPlan` con `smart`): programación dinámica por tramos. Parte del reparto ideal (primera a los 25 min, luego cada `every`), huecos entre 0,6 y 1,4 veces el intervalo, última ≥ 5 min antes de llegar. Las paradas con comida son puntos fijos y cada tramo se resuelve aparte. Sin altitud sale el reparto uniforme. Cada toma lleva `why` (por qué se movió) o `stuck` (sin sitio mejor).
- **Cantidades de cada toma** (`fuelPlan`): el reparto es por objetivo ACUMULADO hasta la mitad del tramo hasta la siguiente toma (comida y bebida en el mismo instante), con redondeo a la unidad más cercana, no «hasta la siguiente toma» entero (eso cargaba la primera toma y dejaba huecos). La cadencia se ajusta al tamaño de lo que llevas (`unitCadence`: unidades enteras por toma, entre 0,75 y 1,5 veces la pedida, 20–45 min, y las que no dividen la hora pierden un poco). Ninguna toma se queda sin alimento mientras el total de la salida no esté cubierto; una parada «lo que dan» o «te lo traen» cuenta al mismo ritmo y las tomas siguen después. Con «mi hora tipo» nada de esto se aplica. `fuelPlan` devuelve la cadencia real en `.cadence` (la app la guarda en `S.fuelCad` y la enseña en «Cómo hace el plan»). El ajuste solo se hace con la cadencia por defecto (`autoCadence: S.every === 30`): si eliges tú otra, se respeta tal cual. Con ≤ 50 g/h de comida el techo sube de 45 a 60 min, y los hidratos de la bebida se restan como media de toda la salida (no de la primera hora). Una toma que el redondeo deja vacía solo se salta si ya vas por delante del objetivo de la SIGUIENTE toma; si no, una unidad como mínimo. Se añade una toma final (a `endGapMin` de la meta) si queda sitio tras la última ideal. `fuelTotals`: una hora es «floja» (`hours[i].low`) solo si baja del 80 % Y las dos horas seguidas tampoco llegan al 80 %, porque con cadencias de 35 min unas horas llevan una toma y otras dos.
- **Agua** (`smartRefills`, `drinkMode()`): en «Inteligente» (por defecto si no hay rellenos a mano) los rellenos salen de la simulación de bidones: el último punto de agua antes de quedarse seco con 15 min de reserva, preferencia por justo antes de una subida larga. `refillsNow()` devuelve los calculados; editar a mano pasa a «Manual» copiándolos (`drinkToManual`). Las fuentes de OSM solo valen en el paso más cercano del track (ida y vuelta: solo la ida).
- **Sodio**: con objetivo (`naTargetNow`), las pastillas de sales se añaden cuando lo acumulado (comida + bebida) va por debajo del 90 % de lo que toca, con tope de 2 por toma y de stock.
- **«Plan inteligente»** (barra fija de la sección 4): activa tomas, agua y sodio orientativo, avisa de lo que se pierde (tus tomas, tu hora tipo, tus rellenos) y guarda en memoria una instantánea para «Deshacer» (no sobrevive a recargar). **Decide** tomas, ml/h (orientativos por temperatura y sudor), bidones (`R.smartBottles`: nº al salir = min(sitios, ceil(necesidad/tamaño); hidratos en bebida 35 % del objetivo, 50 % con ≥25 °C, tope 80 g/L; sodio hasta 800 mg/L), rellenos (de agua) y sodio; **respeta** la despensa, el tamaño de tus bidones (`F.bottleMl`), los sitios de la bici y las fuentes que descartes (`F.avoid`). Los bidones del plan (`F.bottlesMode='smart'`) se recalculan solos en `syncBottles()` (al empezar `update()`, nunca al pintar) cuando cambian agua, temperatura, objetivo, sodio, sitios o tamaño; tocar un bidón los pasa a manual (`bottlesManual()`) y «Que los decida el plan» los devuelve. Las rutas guardadas antes arrancan en manual. Los rellenos son de agua por defecto (`F.refillWith='agua'`); la casilla «Los rellenos llevan polvo» (`F.refillPowder`, `refillWith='igual'`) los hace como los bidones de salida y la lista para llevar añade los sobres (`powderSachets()`: un sobre por bidón rellenado). Tras pulsarlo sale el bloque «Qué ha decidido el plan» (`planReportHtml`, con `R.planSummary`) al principio de la sección 4: hidratos g/h frente al objetivo, tomas, agua y sodio con los mismos números que el resto de la sección, y lo que no ha tocado. Solo se ve mientras el plan sea automático (sin tomas propias, hora tipo ni rellenos a mano).
- **Qué ponerse** (`clothingTips`): solo salidas de 2 h o más. Frío al salir, caída brusca de sensación térmica (chaleco antes de bajar), frío en la cima, lluvia, viento fuerte, calor, UV y noche. Orientativo. Sale en la sección 3 y en la vista rápida; no hay detección de costa o montaña: solo lo que dicen la previsión y la altitud.

## Cuánto dura cada bidón (barra de tomas, sección 4)
- `drinkPlan` da un `id` a cada llenado y marca en cada tramo si el bidón se vacía (`empty`) o cómo acaba (`ends`: relleno, cambio, meta). `bottleSpans(drink, total)` los agrupa en barras y calcula los tramos sin agua (puede haber varios).
- La barra de tomas (`waterLaneHtml`) dibuja un carril entre las tomas y el perfil: una barra por bidón con «600 ml · 2 h» y «se acaba HH:MM» si cabe, y rayado en `--bad` donde no hay agua. Neutro, sin color nuevo; es `aria-hidden`, el texto accesible es la línea de «Bidones y agua» («A 300 ml/h, un bidón de 600 ml te dura 2 h»).
- Los avituallamientos con agua (`stationRefills`) también salen como relleno en la barra.

## Cabecera
- El disparador del menú es la marca (`#menubtn`) con un icono de tres líneas a la izquierda (`.burger`, solo CSS, 20 px dentro de un botón de 44 px); con el menú abierto pasa a aspa y el chevrón ya no existe.

## Divulgación progresiva (tiempo y vista rápida)
- Sección 03: la leyenda del fondo de viento sale una sola vez arriba de las gráficas (dentro de `chartsHtml()`, solo con «Perfil de fondo»); cada gráfica solo nombra sus series. Por defecto viento, temperatura y lluvia/nubes; «Más datos (humedad, UV)» añade las otras dos.
- Vista rápida: se esconden los puntos sin acción (`R.qvActionable`: toma sin alimentos, parada sin parada/agua/comida). Se agrupa por horas con todas las filas y se filtra después, así una hora floja sigue viéndose; la marca «siguiente» pasa a la primera fila visible. Botón «Mostrar puntos sin acción (N)» (`QVS.all`, en memoria). `nextUp` ya no cuenta tomas vacías.


## Avisos de seguridad, km compartido y plantillas (diciembre)
- **Reglas de riesgo** (`R.riskRules`, pura): rachas (≥55 km/h aviso, ≥70 peligro), sensación bajo cero (peligro en una subida o en los 6 km tras la cima), rachas laterales en la cima de un puerto con categoría (≥65), tramo sin agua con ≥28 °C (usa `bottleSpans`, no recalcula), muro con viento de cara ≥35 y sodio del plan por debajo del rango con ≥30 °C. Solo datos y una acción; no repiten «Qué ponerse» (`ref: 'ropa'` enlaza ahí). Se ven bajo el título de la sección 1 (3 y «N más»), en el resumen cerrado (la más grave) y en la vista rápida; «Ocultar» se guarda por ruta (`S.riskOff`) y vuelve si sube la gravedad.
- **Km compartido:** tocar una gráfica del tiempo, el perfil, el mapa o una fila de la vista rápida fija `S.cursorD` (`focusAt`); la vista rápida marca la fila más cercana y baja a ella al abrir (solo antes de salir). `reverse` limpia el cursor.
- **Etiquetas de km del mapa:** el paso sale de los metros por píxel (no de las curvas): alejado, cada 40 u 80 km; se apartan de puertos, tomas, fuentes y waypoints (al otro lado del track antes de quitarlas).
- **Hidratos:** tres plantillas (Rodaje suave 40, Ritmo de marcha 80, Competición/Ultra 100 g/h) más «Manual»; un toque rehace el plan. El sodio sale de la temperatura, no de la intensidad.
- **.gpx:** por defecto solo las fuentes en las que rellenas según el plan (`usedFountains`, ≤300 m de un relleno o de recoger un bidón; un solo aviso por sitio), con la opción secundaria de todas las demás.
- **.FIT (curso nativo)** (`fit.js`, `buildCourseFit`, módulo puro con CRC y mensajes file_id, course, lap, event, record y course_point): los records llevan `timestamp`, lat/lon, altitud y distancia; con «Horas de paso» activo van con el ritmo previsto y la fecha de 2020 (la misma `pastStart` que el .gpx) y la capacidad «tiempo»; sin ellas, 25 km/h constantes y sin esa capacidad. Cada aviso del .gpx pasa a `course_point` en su coordenada y distancia con su icono: comida `food`, agua y fuentes `water`, muros `danger`, waypoints propios `generic`, inicio de subida con la categoría del puerto (`fourth_category`…`hors_category`) o `summit` si no la tiene. Nombres de ≤15 caracteres ASCII y como mucho 250 avisos (límite del Edge). `exportData()` es la fuente común del .gpx y del .fit.
- **Mejor hora: viento por salida** (`R.windKm`, `R.windInsight`): para cada hora candidata del día (con luz y con previsión para toda la ruta) se cruza el rumbo de cada tramo con el viento previsto a su hora de paso: km de cara, a favor y racha máxima (cada muestra manda sobre el tramo que la rodea). Arriba sale «Optimización de viento» si otra hora ahorra >10 km de cara (o >5 km/h de media) frente a la tuya, con «Aplicar hora recomendada». «Riesgo rachas» (ámbar ≥65, rojo ≥80 km/h) se marca con cualquier racha de ese valor en la ruta: no se conoce la exposición del terreno.

## Equipo para la salida (checklist)
- `R.gearList` (logic.js) saca los ítems de la ruta y la previsión: sensación mínima de **toda la ruta** (<10 °C manguitos y chaleco, <5 °C guantes largos y braga/gorro), «Cerrar el chaleco en la cima» (bajada de más de 12 min con menos de 12 °C, medida con `R.longDescents`), luces (margen al ocaso <45 min, llegada de noche o salida antes del amanecer), lluvia ≥40 %, UV ≥7. Sin previsión solo salen las luces y la base.
- «Qué ponerse» (`clothingTips`) nombra las prendas con los mismos umbrales de frío al salir: <10 °C manguitos y chaleco, <5 °C guantes largos; de 10 a 12 °C avisa de que no hacen falta manguitos (hay un test que lo vigila).
- «Ruedas de perfil alto» no es un ítem: es un aviso y ya lo da `riskRules`.
- Estado en `tv-equipo-<idRuta>` (`{day, done, manual}`): las marcas valen solo para ese día (`R.mergeGear`); los ítems de la base ocultos van en `tv-equipo-base` (por usuario). Al borrar una ruta reciente se borra su clave. No va en el enlace del plan.
- Se pinta solo en la sección 05 (bloque `f-equipo`). La vista rápida muestra «Equipo clave» con los ítems críticos sin marcar y un botón a ese bloque.

## Inventario de salida
- `R.inventory` (logic.js) convierte el plan en «En la bici» (bidones que salen contigo y los que coges) y dos bolsillos del maillot por horas reales (corte por la mitad de los gramos, en el hueco más grande cercano). No cuenta lo que te dan en un avituallamiento ni las tomas solo de bebida. Resumen «Total cargado … | Objetivo ruta …» y aviso ámbar si hasta el primer avituallamiento no llegan los hidratos.
- Una sola fuente para el bloque `f-lista` de la sección 4 y para «Qué llevas» de la vista rápida (`invData`, `invHtml`). Las marcas van en `tv-inv-<idRuta>` (`{day, done}`) con la misma regla del día que el equipo; se borran con la ruta.
- El tamaño del bidón y la bebida se cambian en «Bidones y agua» (no hay selector duplicado). El sodio va en mg.

## Chuleta de tubo a escala real
- `R.tubeStrips` reparte las filas de la chuleta en tiras de 6; `tubo-tiras.js` dibuja cada una a 300 ppp (413 × 1772 px = 35 × 150 mm) con el texto como se lee desde el sillín, y `pdf.js` (puro, probado en Node) las coloca en un A4 con regla de 5 cm para comprobar que se imprimió al 100 %. Botón «Imprimir tiras a tamaño real (PDF)» en la hoja de la chuleta de tubo. El PNG no lleva tamaño fiable, por eso el PDF.
- Los dos ficheros nuevos están en `sw.js` (`CACHE` = `tv-v4`).

## Sección 4: orden y grupos
- Tres grupos con cabecera de una línea (`FA(..., group)` la pinta entre el cierre del bloque anterior y el siguiente; no lleva la clase `fsub`, así no entra en la numeración): **Ajustes del plan** (hidratos por hora, despensa, mi hora tipo, reparto de las tomas), **En la ruta** (paradas, bidones y agua) y **Resultado** (totales y sodio, tomas, inventario). `MENU_BLOCKS` sigue el mismo orden.
- Las gráficas del tiempo ya no se amplían ni tienen la casilla «Perfil de la ruta de fondo»: el fondo siempre se pinta y la leyenda del viento sale una vez.

## Agua orientativa sin tope
- `R.fluidRange` ya no limita el máximo (antes 1000 ml/h con sudor normal y 1200 con mucho, y el punto medio a 900): solo queda el mínimo de 250 ml/h. A 38 °C con mucho sudor sale hasta 1250 ml/h. Lo que escribe el usuario en «Bebes … ml/h» sigue acotado entre 200 y 1500.

## Avisos de la salida en una línea
- En el resumen de arriba mandan los datos de la ruta (salida, llegada, duración, desnivel, viento, media). Los avisos de seguridad van debajo, en una sola línea plegable (`details.riskbar`, clave `risk`): contador de peligros y avisos + el más grave; al abrir salen todos con «Ocultar» y el enlace a su bloque. Después, «Vista rápida».

## Veredicto de la salida y riesgo de barro
- `rideVerdict` (logic.js) junta los umbrales en `VERDICT_LIMITS`: **PRECAUCIÓN** (ámbar) con rachas > 50 km/h, sensación < 5 °C, lluvia > 40 %, ocaso a < 45 min de la llegada, salir antes del amanecer o «posible tormenta» (un solo tramo con código 95). **NO-GO** (rojo) con rachas > 75 km/h a menos de 3 km de una cima con categoría, tormenta prevista (código 96/99, o 95 con lluvia ≥ 50 % o en 2 tramos o más) o llegar de noche.
- **Sin previsión no hay veredicto**: `rideVerdict` devuelve `null` y la tarjeta no sale (no se puede decir «GO» sin datos). Con previsión guardada, la línea lo dice («previsión guardada del …»).
- Los avisos `safetyAlerts` y `riskRules` usan los mismos umbrales (50 aviso, 75 peligro), para que la tarjeta y los avisos no se contradigan.
- La tarjeta (`verdictHtml`) sale bajo los datos de la ruta de la sección 1 y arriba de la vista rápida.
- **Barro** (solo gravel y MTB, `S.pace.terrain`): lluvia de los 3 días anteriores al **día de la salida**, en el centro de la ruta (`mudUrl`/`parseMud`/`mudRisk`: < 5 mm bajo, 5–20 medio, > 20 alto). Solo se calcula si la salida está entre hoy y 6 días vista; con días futuros incluye la previsión y lo pone («incluye previsión»). Es una petición aparte de la previsión horaria (`past_days` desplazaría los índices horarios) y se guarda en `tv-barro` con clave `id|día`, con 10 s de espera máxima y reintento al volver la conexión.
- «Disciplina»: el selector Carretera/Gravel/MTB ya existía (`S.pace.terrain`, `TERRAIN` en lib/track.js: velocidad, rodadura y aerodinámica). El aviso de rachas laterales en la cima habla de ruedas de perfil alto (> 45 mm) solo en carretera; en gravel y MTB el barro sustituye a ese aviso.

## Hoja de ruta por horas, y limpieza al exportar
- **Hoja de ruta de las tomas** (`hojaRutaHtml`): las filas se agrupan por hora de salida con `R.hojaRutaHours`. Cada hora lleva una barra: relleno sólido = hidratos de la comida, rayado = hidratos de la bebida, raya blanca = objetivo (`fuelTotals().hours[]` trae `food`, `drink`, `hc` y `target`). Una hora sin tomas sale igual y dice por qué («sin tomas» o «la bebida ya cubre la hora»). En esta lista **solo van las tomas** (y las paradas donde se come), con su hora y su kilómetro: nada de subidas, repechos, rellenos, waypoints ni viento; eso se ve en el perfil y en la barra de arriba. `hojaRutaRows` sigue devolviendo todo (la usa la vista rápida) y los repechos solo con `repechos: true`.
- **Por qué puede haber horas sin comida:** el plan resta de lo que toca comer lo que ya aportan los bidones (`drink.hcAt`). Con bidones muy cargados (p. ej. 400 g cada uno) la bebida sola pasa del objetivo y no hay tomas; la barra por horas lo deja a la vista.
- **Waypoints propios:** con 3 o más, la sección 5 ofrece «Quitar todos los de» por tipo (sin las paradas oficiales, que son datos del plan y se quitan una a una).
- **Simplificar al exportar:** selector «Puntos del track en el archivo» (3.000, 2.000 o 1.000; solo si el track tiene más). Usa `simplifyRoute` (Douglas–Peucker con altitud ×3) y solo cambia el .gpx y el .fit: el track de la pantalla no se toca. Los avisos conservan su posición, y las horas de paso se recortan con los mismos puntos.
- **La bebida y el reparto de comida** (`fuelPlan`): la bebida resta de lo que toca comer, pero como mucho el 50 % del objetivo (`drinkCredit`). Sin ese tope, unos bidones muy cargados (p. ej. 60–90 g/h) dejaban 2–3 horas seguidas sin comida y nada al final de la salida. Con él, ningún hueco pasa de ~60 min. El total de hidratos puede quedar por encima del objetivo si los bidones son muy cargados; la pantalla ya avisa («la bebida sola pasa del objetivo»).
- **Fuentes de agua** (ya no hay tarjeta aparte en el mapa): viven dentro de «Bidones y agua» (`fountainsPickerHtml`, plegable `f-agua`). Cada fila: km, nombre, hora, distancia a la ruta y «Rellenar aquí» (o «Quitar relleno» si ya hay uno a ≤ 300 m) y «No usar». Ver las fuentes en el mapa y el perfil es la capa «Fuentes» del panel de capas. La carga y los errores repintan con `renderRest()` (guarda el scroll de la lista, `#fpick`). «Otro km» sigue en `#refill-km`.

## Vista rápida (salidas de 2-3 h)
- Tercer botón del selector de vista: **Sencilla · Rápida · Completa** (`S.view`: `sencilla`, `rapida`, `completa`; lo guardado como `sencilla` sigue valiendo). La vista rápida **no cambia ningún ajuste**: solo esconde por CSS (`#rest[data-vista="rapida"]`, en `css/estilo.css`) lo pesado. La lista de bloques escondidos es `QUICK_HIDDEN` en `logic.js` y hay una prueba que comprueba que el CSS la cubre.
- **Se queda a la vista:** veredicto y avisos de la sección 1, mapa y perfil, «Qué ponerse», hidratos por hora, bidones y agua (con la lista de fuentes plegada), «Qué llevas», los botones de descarga (.fit/.gpx), el equipo y «Pásasela a tu grupeta». **Se esconde:** gráficas y tabla del tiempo, despensa, mi hora tipo, reparto, paradas, totales, tomas una por una, enlace del plan y «Después de la salida». Un bloque con un aviso dentro (`.warn-inline`) se queda a la vista.
- Con menos de 2 h «Qué ponerse» solía salir vacío: en la vista rápida el mínimo baja a 60 min.
- Ir desde el menú a un bloque escondido pasa a la vista completa y avisa («Pasamos a la vista completa para ver eso»).
- **Cuidado:** no pongas `data-view` en ningún contenedor: el manejador de los botones de vista (`closest('[data-view]')`) se tragaría todos los clics de dentro. El contenedor usa `data-vista` (hay una prueba).
