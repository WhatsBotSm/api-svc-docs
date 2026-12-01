# api-svc-docs

Genera los documentos imprimibles de los formatos oficiales de Educación Dual de la UTTEC
(FOR-GSE-SAC-01-K, L, M, Ñ y O) en **PDF** y **Word**, con los datos que ya capturaron los actores en
UTTEC-DUAL (propuesta técnica §10: los formatos son la salida del proceso y se conservan para firma autógrafa).

## Cómo funciona

```
front ──GET /api/formatos/:id/documento?tipo=pdf|docx (JWT)──▶ docs
docs  ──GET /api/formatos/:id/imprimible (mismo JWT)──────────▶ academy (decide si el usuario puede verlo)
docs: imprimible → mapper del formato → modelo de documento → renderer (docx | pdf) → descarga
```

- **Sin base de datos.** docs no guarda ni consulta datos por su cuenta: los pide a academy con el token del usuario,
  así la autorización (cuenta activa, permisos y relación con la asignación) vive en un solo lugar.
- **Un modelo, dos salidas.** Cada formato tiene un mapper (`src/documentos/mappers/formatos.js`) que produce un modelo
  de bloques (`src/documentos/modelo.js`); el Word (`docx`) y el PDF (`pdfkit`, JavaScript puro, sin LibreOffice ni
  navegador en el servidor) salen del mismo modelo y no se pueden contradecir.
- **Fieles al formato oficial.** Mismos rótulos y orden que los formatos actuales (Propuesta de Solución, figuras 6a a
  10a). Lo que el sistema no guarda queda en blanco para llenarse a mano: firmas del Responsable de la UE y del
  Director(a), filas FR y SD del calendario del O y el tiempo en plataforma de autoestudio del M.
- **Referencia de cada generación** (propuesta §10.2, recomendado): el pie lleva fecha, cuenta que lo generó, estatus
  del formato y una huella (sha-256) de los datos con los que se generó.
- La evidencia gráfica del Ñ se imprime como lista de URLs: docs **no descarga** direcciones que captura un usuario.

## Puesta en marcha

```bash
npm install
cp .env.example .env              # JWT_PUBLIC_KEY_PATH (la llave pública de personal) y API_URL_ACADEMY
npm run devmode                   # puerto 4003
```

| Script | Uso |
|---|---|
| `npm run devmode` / `npm run dev` | Arranque con recarga automática |
| `npm start` | Arranque en producción |
| `npm run probar:documentos` | Genera los 5 formatos en Word y PDF con datos de ejemplo y revisa su contenido (deja los archivos en `salida/`) |
| `npm run probar:http` | Levanta docs contra un academy falso: sesión, reenvío del token, errores de academy y descargas |

## Rutas

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/health` | Público (fuera de `BASE_API`) |
| GET | `/formatos/:id/documento?tipo=pdf` | JWT. `tipo` = `pdf` (por omisión) o `docx`. Quién puede descargarlo lo decide academy |

Respuestas: el archivo con `Content-Disposition: attachment` (p. ej. `FOR-GSE-SAC-01-Ñ_P1_20231005.pdf`, con nombre
ASCII de respaldo). Errores: 401 sin sesión; 400 id o tipo inválido; 403/404 tal como los responda academy; 503 si
academy no responde; 502 si responde algo inesperado.

## Formatos

| Formato | Hoja | Notas |
|---|---|---|
| K · Plan de Formación | carta vertical | Actividades del cuatrimestre de la asignación; la ponderación es en partes iguales por competencia (el sistema promedia sin pesos) |
| L · Plan de Rotación | carta vertical | Listado de puestos del formato M |
| M · Puesto de Aprendizaje | carta vertical | Una hoja por puesto |
| Ñ · Reporte de Actividades | carta horizontal | Solo el parcial del reporte; niveles de la escala del programa (2020 o 2024); las actividades de asignaturas IE indican que las evalúa la Institución |
| O · Seguimiento y Evaluación | carta horizontal | Matriz por competencia y parcial, y la calificación final por asignatura que captura el Mentor de UE |
