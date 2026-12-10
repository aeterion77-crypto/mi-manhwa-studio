# 📚 Mi Libro Studio

Estudio para escribir libros profesionales con apoyo de Claude: capítulos y partes, materiales de investigación (PDF, Word, EPUB, PowerPoint, Excel, capturas con OCR, notas, enlaces), asistente que conoce todo el libro, revisión de estilo, fichas/glosario, referencias, metas, maquetación a PDF/EPUB/Word y lector con voz.

- App: https://aeterion77-crypto.github.io/mi-manhwa-studio/libros/
- Usa la misma cuenta, la misma base de Supabase y las mismas llaves de Claude que Mi Manhwa Studio.
- Funciona sin conexión (PWA) y guarda primero en el dispositivo (IndexedDB); con sesión iniciada sincroniza a la nube (tablas `libros` y `libro_settings`, archivos en el bucket `studio`).

## Cerebro, videos e investigación
- 🧠 **Cerebro del libro** y **mini cerebro por capítulo**: texto sin límite, instrucciones, archivos, links, videos e investigaciones. Claude los usa al escribir y aconsejar.
- 🔗 **Links de videos**: YouTube (funciones `libro-diag` / `libro-yt`), TikTok/Facebook/páginas (función `libro`). Si el servidor no puede, el **puente de libros** (`puente/puente-libros.mjs`, con yt-dlp) lo saca desde tu computadora.
- 🎙️ **Voz a texto**: Whisper gratis en el navegador (transformers.js) o Fal.ai.
- ✏️ **Pedir cambios**: al final de cada capítulo (y botón ✏️ en la barra) escribes lo que quieres cambiar; Claude trabaja sobre tu texto, muestra antes/después y permite otro ajuste.
- ⌨️ **Barra de escritura**: acentos, signos y símbolos fijos abajo; mantener una vocal para sus variantes; Ctrl+' + vocal; menú flotante al seleccionar (acentos de la palabra, mayúsculas, comillas, formato).
- 🪄 **Acomodar mi base**: Claude reparte tu material en ficha, cerebro, capítulos y cerebros de capítulo.
- ☁️ Guardado inmediato en la nube + aviso en tiempo real (tabla `libros_pulse`).
- Código de las funciones del servidor en `servidor/`.

## Desarrollo
El `index.html` se genera: edita `fuente/src/*.js`, `fuente/style.css` o `fuente/src/shell.html` y corre `bash fuente/build.sh`.
Pruebas: `python3 pruebas/prueba_app.py`, `pruebas/prueba_cerebro.py`, `pruebas/prueba_cambios.py` y `pruebas/prueba_teclado.py` (Playwright; sirve las librerías desde node_modules locales).
