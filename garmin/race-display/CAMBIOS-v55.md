# Race Display v55 · Recorridos largos

Actualiza el campo Connect IQ existente con el identificador de tu aplicación y tu clave original. No hace falta registrar otra aplicación. La v55 sigue aceptando todos los códigos de v54 y anteriores. La web v68 genera automáticamente códigos compactos cuando la ruta lo necesita.

- Se elimina el umbral artificial de 40 ascensiones del modo compacto. Se conservan todos los intervalos válidos y las cimas del plan. La búsqueda de siguiente cima y subida activa es binaria.
- Race kJ con TD2 y sin cambio automático no necesita enviar dos veces las cimas. Con subida automática, TD2 puede compartir las cimas con la tabla de intervalos.
- Se conserva el máximo de 837 caracteres de la casilla de configuración. Se utiliza precisión de 1 m cuando cabe y pasos de 5, 10, 25 o 50 m si hace falta (desviación máxima de medio paso en cada extremo; meta acotada al final del track). La web informa del paso. El perfil visual y las curvas de trabajo/ascenso conservan su compresión independiente. Si una ruta supera la capacidad incluso compactada, se rechaza el código con un mensaje; no se descarta ninguna subida en silencio.
- La banda del mapa en el simulador indica kJ parciales después de cortes de potencia incluso sin curva K1.

## Formato

TD1/TD2, extensión opcional V antes de K. Los modos V1/V2/V3 se leen exactamente como en v54 (pares absolutos en metros, máximo legado 40). V4/V5/V6 corresponden a V1/V2/V3 y llevan un carácter de resolución 0–4 (pasos 1/5/10/25/50 m), dos dígitos base 36 para el número, después pares de enteros variables: distancia desde el final anterior al inicio y longitud del intervalo. En un entero, caracteres 0–H son dígitos finales de base 18; I–Z son esos mismos dígitos con continuación. Orden menos significativo primero, hasta 5 dígitos, forma canónica. La posición absoluta se multiplica por el paso y se acota a la distancia del plan. Se rechazan intervalos no ordenados, vacíos o fuera de rango.

TD2, sufijo tras las muestras de terreno: C sigue siendo la lista absoluta anterior; E utiliza resolución, número de cimas y deltas compactos; G reutiliza las cimas de V4/V5/V6 sin duplicación. Estas extensiones requieren v55. TD3 anterior permanece sin cambios. La suma de verificación y los límites de longitud se mantienen. El lector aplica la configuración de forma atómica solo después de validarla.

Las pruebas sintéticas cubren 41, 80, 120, 160, 200 y 350 ascensiones en distintos escenarios. El máximo real depende de distancias, curva y demás datos. La compilación genérica no equivale a firmware probado en el Edge físico.
