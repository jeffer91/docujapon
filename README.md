# DocuJapón — 0.4.0

Aplicación Electron local para preparar borradores de récords académicos del ITS Japón.

## Instalación / actualización
Requiere Node.js 22.13 o posterior.
```sh
npm install
npm test
npm start
```
En PowerShell, si la ejecución de scripts está bloqueada, use `npm.cmd install` y `npm.cmd start`. Esta actualización añade pdfjs-dist para leer el texto del PDF de forma local.

## Uso
1. **Cargar información:** cargue el logo una vez, pegue el récord SGA completo (todas las páginas). Opcionalmente suba el PDF de un récord anterior. No es necesario transcribir sus asignaturas: el PDF se lee localmente. Indique la identificación del SGA para cruzar la identidad con el documento anterior. Los nombres/apellidos separados son opcionales; deben coincidir con el encabezado actual. El promedio de referencia sirve exclusivamente para comprobar, no para ajustar notas.
2. **Generar:** se guardan y muestran los datos. Si existe un PDF anterior legible y no marcado como borrador, la app propone notas positivas de asignaturas aprobadas con nombre, créditos y horas coincidentes, identidad completa igual y sin duplicados. Las coincidencias se deben revisar y seleccionar antes de pulsar Aplicar notas seleccionadas. Las equivalencias que no coincidan exactamente requieren verificación externa y no se transfieren automáticamente.
3. **Documento y descarga:** revise el promedio SGA (calculado según la columna Promedio original), los conflictos y las materias pendientes. Cuando todas las materias curriculares tienen notas verificables, se muestra también un promedio curricular de revisión, separado del promedio original. Las notas recuperadas se marcan con asterisco y conservan la fuente y la página en la base. Las convalidaciones sin nota numérica acreditada se muestran con 0.0†. Los módulos se excluyen de la impresión por defecto, sin borrarlos de la base.

El PDF anterior debe tener texto seleccionable y columnas reconocibles; los escaneos requieren OCR previo. Archivos de hasta 15 MB y 50 páginas. El PDF generado es siempre un borrador para revisión, no una certificación académica.

El historial local y el selector de PDF permiten recuperar registros y fuentes anteriores. Nuevo récord inicia otra carga sin borrar los guardados. Respaldar base exporta los datos locales, PDFs originales (codificados en base64), cruces y logo en JSON. No está cifrado: manténgalo en una ubicación protegida. El almacén conserva las matrices antiguas, aunque la interfaz simplificada no las edita.

Base local: `academic.json` y `settings.json` dentro del directorio de datos de usuario de Electron (Windows: normalmente `%APPDATA%\docujapon`). No se envían datos a GitHub ni a servicios externos.

## Verificación
`npm test` ejecuta pruebas de lectura de PDF textual sintético, comparación de identidad y asignaturas, conservación de notas originales, rechazo de borradores como fuente, duplicados y recuperación local. Pendiente: validar visualmente la impresión y el logo desde Electron en Windows y comprobar otros formatos de PDF.
