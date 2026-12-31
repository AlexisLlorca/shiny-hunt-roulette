# ✨ Shiny Hunt Roulette & ShinyDex

Aplicación web interactiva para generar retos aleatorios de **Shiny Hunting** en Pokémon (con ruletas encadenadas de **Pokémon → Juego → Método** adaptadas a tu colección real) y llevar el seguimiento completo de tu **ShinyDex** con formas, diferencias de género y sistema de rareza/puntuación.

---

## Funcionalidades principales

- **🎡 Ruletas encadenadas en `<canvas>` (Pokémon → Juego → Método):**
  1. **Tirada 1 (Pokémon):** elige aleatoriamente entre los Pokémon con shiny legalmente disponible que aparecen en los juegos que tú tienes marcados, con filtros para incluir/excluir **Normales, Legendarios, Ultraentes, Singulares** y **ocultar los ya capturados**.
  2. **Tirada 2 (Juego):** se carga automáticamente solo con los juegos *de tu colección* donde esa especie es cazable shiny (respetando exclusivos de versión y *shiny locks*).
  3. **Tirada 3 (Método):** elige un método de *shiny hunt* válido para esa especie en ese juego (evitando combinaciones imposibles como *Método Masuda* para Legendarios o Ultraentes).
- **🎮 Gestor de Consolas y Juegos comprados:** selecciona qué consolas y juegos posees (desde GBC hasta Nintendo Switch —incluyendo *Rojo Fuego / Verde Hoja* en Switch— y Pokémon GO). Se guarda automáticamente en `localStorage`.
- **📖 ShinyDex completa (1.025 Pokémon):**
  - Sprites shiny oficiales desde PokéAPI.
  - Buscador por nombre o número, filtros por estado (capturados, faltantes, *shiny lock*) y por generación (Gen 1–9).
  - Registro detallado de capturas con **forma** (regionales Alola/Galar/Hisui/Paldea, Unown, Vivillon, Rotom, Maushold Familia de 3…), **género** (♂ / ♀ / sin género), juego, método y número de encuentros.
  - Botón directo **"⭐ ¡Capturado! Registrar en ShinyDex"** al terminar una tirada en la ruleta.
- **🏆 Sistema de Rareza y Puntuación:** calcula automáticamente puntos y rango (**Común → Poco común → Raro → Épico → Legendario → Grial**) según las probabilidades del método (`1/8192`, `1/4096`, `1/512`, `1/20`…), categoría de la especie, hembras raras (12,5%) y formas ultra raras.

---

## Arquitectura del proyecto

```text
shiny-hunt-roulette/
├── index.html               # Estructura SPA con 3 pestañas y modal nativo <dialog>
├── css/
│   └── styles.css           # Tema oscuro con variables CSS, Flexbox y Grid
├── data/
│   ├── games.json           # Catálogo data-driven de consolas, juegos y métodos
│   └── pokemon.json         # Base de datos de los 1.025 Pokémon (generada con Java)
├── scripts/
│   └── FetchPokemon.java    # Script ETL en Java 21 (HttpClient + Regex + Files)
└── js/
    ├── storage.js           # Persistencia en localStorage (colección y ShinyDex)
    ├── filters.js           # Lógica pura de filtrado estricto y URLs de sprites
    ├── rarity.js            # Algoritmo de puntuación y rangos (Común -> Grial)
    ├── wheel.js             # Motor de ruleta en HTML5 Canvas con ease-out cúbico
    ├── shinydex.js          # Gestor de la ShinyDex y modal de capturas
    └── app.js               # Controlador principal y máquina de estados de tiradas
```

### Decisiones técnicas destacables
- **ETL en Java puro (`scripts/FetchPokemon.java`):** utiliza `java.net.http.HttpClient`, `record`, `TreeMap`, expresiones regulares (`Pattern`/`Matcher`) y `Files.writeString` para consultar **PokéAPI v2** una sola vez, cruzar las Pokédex regionales respetando exclusivos y *shiny locks*, y exportar `data/pokemon.json`. Así la web carga al instante sin saturar la API.
- **Diseño *data-driven*:** toda la información de consolas, juegos y métodos vive en `data/games.json`, permitiendo añadir nuevos títulos sin tocar la lógica JavaScript.
- **Sin dependencias externas:** 100% HTML5, CSS3 y JavaScript ES Modules nativos (incluyendo `<canvas>` y `<dialog>`).

---

## Cómo ejecutarlo en local

Como el proyecto usa **ES Modules** (`type="module"`) y `fetch()` sobre archivos JSON locales, ejecútalo con cualquier servidor estático:

```bash
python3 -m http.server 8000
```

Luego abre `http://localhost:8000` en tu navegador.

### Regenerar `data/pokemon.json` (opcional, Java 21+)

```bash
java scripts/FetchPokemon.java
```

---

## Despliegue en GitHub Pages

1. Sube el repositorio a GitHub (`git push -u origin main`).
2. En tu repositorio ve a **Settings → Pages**.
3. En **Source**, selecciona la rama `main` y la carpeta `/ (root)` y guarda.
4. En ~1 minuto tu web estará online y jugable desde cualquier dispositivo.
