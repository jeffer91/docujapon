# DocuJapón — 0.3.0-rc.1

Versión candidata, no estable. Aplicación Electron local para preparar borradores de récords académicos.

## Instalación
Requiere Node.js 22 o superior y npm.
```sh
npm install
npm test
npm start
```

## Flujo
1. Importar matrices XLSX de estudiantes y mallas.
2. En Validación académica, vincular estudiante y seleccionar columnas.
3. Pegar tabla SGA separada por tabulaciones (Asignatura, Nota, Créditos, Promedio, Homologada).
4. Comparar malla y analizar promedio objetivo.
5. Exportar borrador individual o añadir a cola ZIP (máximo 100).
6. Configurar logo y autoridades; exportar o restaurar respaldos desde Configuración.

Los datos se guardan localmente. Los respaldos no están cifrados; no publicar datos personales. Las notas faltantes no se inventan. Los PDF son borradores, no certificados.

## Validación pendiente
- Instalación y arranque real en Windows y macOS.
- Importación XLSX, exportación PDF/ZIP y restauración de extremo a extremo.
- Comparación visual con PDF institucional e incorporación de imagen original.
- Auditoría completa, historial individual y validación de duplicados en matrices.

No utilizar como sistema oficial hasta completar estas verificaciones.
