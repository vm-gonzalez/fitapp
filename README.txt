SISTEMA — PWA estilo Solo Leveling (rutinas PPL como misiones)
==============================================================

NOVEDADES v8
  · SIDE QUESTS opcionales: "Dormir 8 horas" (+VIT/+INT) y "Practicaste
    un deporte" (+STR/+AGI). Dan menos EXP y stats que la misión principal.
  · COOLDOWN en todas las misiones (principal y side) con cuenta regresiva,
    para no farmear infinitas misiones en un día.
  · Editor de perfil: modifica peso, altura, grasa est., masa magra y días/
    semana; el IMC se recalcula solo. Actualiza nutrición y rotación.
  · Advertencia visible: el % de grasa es estimado; para el real, profesional.
  · RUTINAS distintas por objetivo (músculo/grasa/fuerza/recomposición), con
    tiempo de descanso entre series según el objetivo.
  · Nutrición más específica por objetivo (kcal, macros y comidas).
  · Opción de sexo "Otro" eliminada (solo Hombre/Mujer).

NOVEDADES v7
  · Al ascender a "Monarca de la Trinidad de Hierro", el limite de
    estadisticas sube de 100 a 200 (barras, metas y crecimiento se
    reajustan; el ritmo se reescala para que el tramo 100-200 sea exigente).
  · Niveles iniciales reescalados por experiencia previa:
    principiante ~1-4, intermedio ~10-16, avanzado ~20-29.
    Quien arranca en nivel 10+ elige su clase ya en el despertar.

NOVEDADES v6
  · Animacion y notificacion al SUBIR DE RANGO (E->D->C...), con sonido,
    destello y pulso en el distintivo de rango.
  · Arreglos de maquetacion en celular: el aviso de clase elegida ya no se
    desborda ni permite scroll horizontal, y las etiquetas PUSH/PULL/LEGS de
    "Rotacion de la semana" ya caben dentro de su marco con cualquier fuente.

NOVEDADES v4
  · Nivel y rango INICIALES según experiencia previa y días/semana
    (principiante->E, intermedio->D/C, avanzado->C/B; nivel 1 a 9).
  · Estadísticas iniciales: la "forma" (qué stat predomina) sale de tu
    fisiologia; la "magnitud" (qué tan altas) de experiencia + frecuencia.
  · Al llegar al NIVEL 10 eliges CLASE. Las opciones dependen del objetivo
    elegido al inicio (músculo / grasa / fuerza / recomposición). Cada clase
    da un impulso inmediato y +15% a las ganancias en sus stats foco.
  · Service worker "network-first": las actualizaciones se ven al recargar.

NOVEDADES v2
  · Tope de 100 puntos por estadística.
  · Crecimiento realista: ganancias rápidas al inicio y cada vez más
    lentas cerca de 100 (retornos decrecientes + sobrecarga progresiva).
  · Registro de peso por ejercicio, con detección de récords (PR) que
    otorgan bono de stats.
  · Sonidos del Sistema (sintetizados, sin archivos, funcionan offline).
  · Quest de ascenso "Monarca de la Trinidad de Hierro" al llegar a 100
    en Fuerza, Agilidad, Vitalidad e Inteligencia.

ARCHIVOS
  index.html    App completa (HTML + CSS del "Sistema")
  app.js        Lógica: análisis, stats, niveles, plan PPL, nutrición, metas, ascenso
  manifest.json Configuración PWA
  sw.js         Service worker (offline)
  icons/        Iconos de la app

PROBARLA EN LOCAL
  1) Terminal en esta carpeta.
  2) python3 -m http.server 8000
  3) Abrir http://localhost:8000  (debe servirse por HTTP, no abrir el archivo directo).

PUBLICARLA GRATIS (para instalarla en el celular)
  A) GitHub Pages: sube la carpeta a un repo > Settings > Pages > main/root.
  B) Netlify: arrastra la carpeta a netlify.com/drop. URL https al instante.

INSTALAR EN EL TELÉFONO
  Abre la URL https. Android (Chrome): menú ⋮ > "Instalar app".
  iPhone (Safari): compartir > "Agregar a pantalla de inicio".

NOTAS
  · El progreso se guarda en el dispositivo (localStorage).
  · Para empezar de cero: Estado > "Reiniciar Sistema".
  · El botón de altavoz en la cabecera activa/silencia los sonidos.
  · Sobre el +500% / llegar a 100: es la meta-techo (ascenso a Monarca) y
    por eso toma de ~1 a 2 años de constancia. Es la realidad de acercarse
    al potencial físico: progresión segura, no levantar cargas imposibles.

----------------------------------------------------------------
HOSTEAR EN RAILWAY
----------------------------------------------------------------
Se incluyen server.js y package.json: un servidor Node sin dependencias
que escucha en el puerto que Railway asigna ($PORT). Railway lo detecta
y corre "npm start" automáticamente.

VÍA GITHUB (recomendada)
  1) Sube el CONTENIDO de esta carpeta a un repo de GitHub (que index.html,
     app.js, server.js, package.json e icons/ queden en la raíz del repo).
  2) En railway.com/new > "Deploy from GitHub repo" > elige el repo.
  3) Railway instala Node y ejecuta "npm start".
  4) Service > Settings > Networking > "Generate Domain".
     Listo: tu app queda en https://algo.up.railway.app

VÍA CLI (sin GitHub)
  1) npm i -g @railway/cli
  2) railway login
  3) Dentro de esta carpeta:  railway init   y luego  railway up
  4) railway domain   (genera el dominio público)

Cada push al repo redepliega solo. El progreso de cada usuario se guarda
en su propio dispositivo (localStorage).
