# DocuJapón — 0.3.0-rc.1

Aplicación Electron local para preparar borradores de récords académicos.

## Instalación
```sh
npm install
npm test
npm start
```
En PowerShell, si la ejecución de scripts está bloqueada, use `npm.cmd install` y `npm.cmd start`.

## Uso
- **Cargar información:** seleccione el logo una sola vez, pegue el récord SGA completo (todas las páginas), indique identificación y promedio de referencia si corresponde. Pulse Generar récord académico.
- **Documento y descarga:** revise la vista previa y las advertencias; descargue el PDF.
- El desplegable de récords guardados permite recuperar registros anteriores. Nuevo récord inicia otra carga sin borrar los guardados. Respaldar base exporta los datos locales y el logo en un JSON.

La base se guarda en `academic.json` y el logo en `settings.json` dentro del directorio de datos de usuario de Electron (en Windows, normalmente `%APPDATA%\docujapon`). No se suben datos académicos a GitHub. El respaldo no está cifrado: consérvelo en una ubicación protegida. El almacén conserva las matrices antiguas, aunque la interfaz simplificada no las edita. Las calificaciones se conservan; las convalidaciones sin nota verificada no se inventan. Todos los PDF son borradores, no certificados oficiales.

Pendiente: verificar visualmente impresión y logo con Electron en Windows, así como el formato de otras carreras.
