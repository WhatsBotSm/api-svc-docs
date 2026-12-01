import 'dotenv/config'

const obligatorias = ['JWT_PUBLIC_KEY_PATH', 'API_URL_ACADEMY']
const faltantes = obligatorias.filter((k) => !process.env[k])
if (faltantes.length) {
  throw new Error(`Faltan variables de entorno: ${faltantes.join(', ')}`)
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT ?? 4003),
  BASE_API: process.env.BASE_API ?? '/api',
  NUM_REQ_MAX_API: Number(process.env.NUM_REQ_MAX_API ?? 60),
  // Solo la llave PÚBLICA: docs verifica los JWT que emite api-svc-personal, nunca los firma.
  JWT_PUBLIC_KEY_PATH: process.env.JWT_PUBLIC_KEY_PATH,
  // docs no tiene BD: los datos de cada formato los pide a academy con el token del usuario.
  API_URL_ACADEMY: process.env.API_URL_ACADEMY.replace(/\/$/, ''),
  TIMEOUT_ACADEMY_MS: Number(process.env.TIMEOUT_ACADEMY_MS ?? 8000),
  CORS_ORIGIN: process.env.CORS_ORIGIN?.split(',') ?? true,
  // LibreOffice para convertir el Excel oficial llenado a PDF (Debian: apt install libreoffice-calc-nogui)
  SOFFICE_PATH: process.env.SOFFICE_PATH ?? (process.platform === 'darwin' ? '/Applications/LibreOffice.app/Contents/MacOS/soffice' : 'soffice'),
  PDF_TIMEOUT_MS: Number(process.env.PDF_TIMEOUT_MS ?? 60000),
  PDF_CONCURRENCIA: Number(process.env.PDF_CONCURRENCIA ?? 2),
  INSTITUCION: process.env.INSTITUCION ?? 'Universidad Tecnológica de Tecámac',
  LUGAR: process.env.LUGAR ?? 'Tecámac, Estado de México',
}
