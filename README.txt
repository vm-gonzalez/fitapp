SISTEMA — PWA estilo Solo Leveling (rutinas PPL como misiones)
==============================================================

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
