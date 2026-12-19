/**
 * Datos de acceso que puede pedir una plataforma. Cada plataforma guarda en
 * `campos_acceso` cuáles usa; la interfaz muestra y copia solo esos, y solo
 * los que tengan valor.
 */
export const CAMPOS_ACCESO = [
  'correo',
  'usuario',
  'contrasena',
  'enlace',
  'perfil',
  'pin',
] as const

export type CampoAcceso = (typeof CAMPOS_ACCESO)[number]

export const ETIQUETA_CAMPO: Record<CampoAcceso, string> = {
  correo: 'Correo',
  usuario: 'Usuario',
  contrasena: 'Contraseña',
  enlace: 'Enlace de acceso',
  perfil: 'Perfil',
  pin: 'PIN',
}

/** Campos cifrados: se leen solo bajo pedido con `ver_credenciales`. */
export const CAMPO_SECRETO: Record<CampoAcceso, boolean> = {
  correo: false,
  usuario: false,
  contrasena: true,
  enlace: false,
  perfil: false,
  pin: true,
}

/** Normaliza lo que viene de la base: solo campos conocidos y en orden fijo. */
export function camposDePlataforma(
  campos: readonly string[] | null | undefined
): CampoAcceso[] {
  const set = new Set(campos ?? [])
  return CAMPOS_ACCESO.filter((c) => set.has(c))
}

export type ValoresAcceso = Partial<Record<CampoAcceso, string | null>>

/**
 * Arma el texto de «Copiar todo»: una línea por dato, en el orden de la
 * plataforma, saltando los vacíos para que una cuenta sin PIN no muestre
 * «PIN:» en blanco.
 */
export function textoParaCopiar(
  campos: readonly CampoAcceso[],
  valores: ValoresAcceso
): string {
  return campos
    .map((campo) => {
      const valor = valores[campo]?.trim()
      return valor ? `${ETIQUETA_CAMPO[campo]}: ${valor}` : null
    })
    .filter((linea): linea is string => linea !== null)
    .join('\n')
}
