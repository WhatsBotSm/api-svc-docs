# api-svc-docs

Genera los documentos imprimibles de los formatos oficiales de Educación Dual de la UTTEC
(FOR-GSE-SAC-01-K, L, M, Ñ y O) en **Excel** (la plantilla oficial llenada) y **PDF**, con los datos que ya capturaron los actores en
UTTEC-DUAL (propuesta técnica §10: los formatos son la salida del proceso y se conservan para firma autógrafa).

## Cómo funciona

```
front ──GET /api/formatos/:id/documento?tipo=pdf|xlsx (JWT)──▶ docs
docs  ──GET /api/formatos/:id/imprimible (mismo JWT)──────────▶ academy (decide si el usuario puede verlo)
docs: imprimible → llena la plantilla oficial (exceljs) → xlsx ──(LibreOffice)──▶ pdf
```

- **Sin base de datos.** docs no guarda ni consulta datos por su cuenta: los pide a academy con el token del usuario,
  así la autorización (cuenta activa, permisos y relación con la asignación) vive en un solo lugar.
- **Las plantillas oficiales.** `plantillas/FOR-GSE-SAC-01-{K,L,M,N,O}.xlsx` son los formatos V0 de la universidad
  (`N` = Ñ). docs los llena celda por celda (`src/documentos/llenado/`) y conserva logo, celdas combinadas, pie
  (Versión, HOJA x DE y, código), escala y área de impresión; las hojas de instrucciones se quitan. Cuando hay más
  renglones que en la plantilla (actividades, competencias, matrices), se repiten los de la plantilla con su formato
  (`src/documentos/hoja.js`).
- **Un Excel, dos salidas.** El PDF es ese mismo Excel convertido con LibreOffice sin pantalla, así que no se pueden
  contradecir. Si LibreOffice falla o no está instalado, el PDF responde 503 y el Excel sigue saliendo.
- **Llenado como el instructivo de cada formato:** fecha «07 de enero de 2025», asignatura «Nombre / 7°», campos
  «Ing. Nombre» y firmas con grado y nombre en mayúsculas; la ponderación del K suma 100 %; en el Ñ solo las
  actividades UE llevan matriz, marcadas con X; en el O el cuatrimestre va con letra, el periodo de cada matriz sale
  de los reportes Ñ y la fila FP del calendario se llena. Los encabezados de nivel de la plantilla (SE NA SA DE AU)
  se sustituyen por la escala del programa en orden ascendente (2024: NA R B A E).
- Lo que el sistema no guarda queda en blanco para llenarse a mano: firmas del Responsable de la UE y del Director(a),
  filas FR y SD del calendario del O y el tiempo en plataforma de autoestudio del M.
- **Referencia de cada generación** (propuesta §10.2, recomendado): fecha, cuenta que lo generó, estatus del formato y
  una huella (sha-256) de los datos van en el encabezado de cada hoja (letra de 6 pt, fuera del cuerpo del formato)
  y en las propiedades del archivo.
- La evidencia gráfica del Ñ se imprime como lista de URLs: docs **no descarga** direcciones que captura un usuario.

## LibreOffice (para el PDF)

| Equipo | Instalación |
|---|---|
| Servidor Debian | `sudo apt install libreoffice-calc-nogui fonts-liberation2` |
| Mac (desarrollo) | Descargar de libreoffice.org; queda en `/Applications/LibreOffice.app/Contents/MacOS/soffice` |

`SOFFICE_PATH` cambia la ruta; `PDF_TIMEOUT_MS` (60000) y `PDF_CONCURRENCIA` (2) limitan cada conversión y cuántas
corren a la vez.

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
| `npm run probar:documentos` | Llena los 5 formatos con datos de ejemplo y revisa celda por celda (deja los archivos en `salida/`); el PDF solo si hay LibreOffice |
| `npm run probar:http` | Levanta docs contra un academy falso y un LibreOffice falso: sesión, reenvío del token, errores y descargas |

## Rutas

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/health` | Público (fuera de `BASE_API`) |
| GET | `/formatos/:id/documento?tipo=pdf` | JWT. `tipo` = `pdf` (por omisión) o `xlsx`. Quién puede descargarlo lo decide academy |
| POST | `/formatos/:id/vista-previa` | JWT. `{ contenido }`: PDF del formato con lo que el usuario está capturando, sin guardarlo (`inline`; cada hoja dice «VISTA PREVIA, SIN GUARDAR»). Lo demás y quién puede verlo, como la descarga |

Respuestas: el archivo con `Content-Disposition: attachment` (p. ej. `FOR-GSE-SAC-01-Ñ_P1_20231005.pdf`, con nombre
ASCII de respaldo). Errores: 401 sin sesión; 400 id o tipo inválido; 403/404 tal como los responda academy; 503 si
academy no responde o si no se pudo convertir a PDF; 502 si academy responde algo inesperado.

## Formatos

| Formato | Notas |
|---|---|
| K · Plan de Formación | Actividades del cuatrimestre de la asignación en su bloque (SÉPTIMO, OCTAVO…); ponderación en partes iguales que suman 100 % |
| L · Plan de Rotación | Listado de puestos del formato M |
| M · Puesto de Aprendizaje | Una hoja por puesto, cada una con logo y pie |
| Ñ · Reporte de Actividades | Solo el parcial del reporte; una matriz por competencia con actividades UE |
| O · Seguimiento y Evaluación | Una matriz por competencia y parcial con el periodo del reporte Ñ; calendario FP |
