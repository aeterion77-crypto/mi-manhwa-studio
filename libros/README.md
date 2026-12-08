# 📚 Mi Libro Studio

Estudio para escribir libros profesionales con apoyo de Claude: capítulos y partes, materiales de investigación (PDF, Word, EPUB, PowerPoint, Excel, capturas con OCR, notas, enlaces), asistente que conoce todo el libro, revisión de estilo, fichas/glosario, referencias, metas, maquetación a PDF/EPUB/Word y lector con voz.

- App: https://aeterion77-crypto.github.io/mi-manhwa-studio/libros/
- Usa la misma cuenta, la misma base de Supabase y las mismas llaves de Claude que Mi Manhwa Studio.
- Funciona sin conexión (PWA) y guarda primero en el dispositivo (IndexedDB); con sesión iniciada sincroniza a la nube (tablas `libros` y `libro_settings`, archivos en el bucket `studio`).

## Desarrollo
El `index.html` se genera: edita `fuente/src/*.js`, `fuente/style.css` o `fuente/src/shell.html` y corre `bash fuente/build.sh`.
Prueba completa: `python3 pruebas/prueba_app.py` (Playwright; sirve las librerías desde node_modules locales).
