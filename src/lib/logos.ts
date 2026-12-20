import { supabase } from '@/lib/supabase'

export const TIPOS_LOGO = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]
export const MAXIMO_LOGO = 1024 * 1024

/**
 * Sube un logo al bucket público «logos» y devuelve su dirección.
 * carpeta: «comunes» (admin) o el id del negocio (vendedor).
 */
export async function subirLogo(archivo: File, carpeta: string) {
  if (!TIPOS_LOGO.includes(archivo.type)) {
    throw new Error('El logo debe ser PNG, JPG, WEBP o SVG.')
  }
  if (archivo.size > MAXIMO_LOGO) {
    throw new Error('El logo pesa más de 1 MB.')
  }
  const extension = archivo.name.split('.').pop()?.toLowerCase() || 'png'
  const ruta = `${carpeta}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('logos').upload(ruta, archivo, {
    contentType: archivo.type,
    cacheControl: '31536000',
  })
  if (error) throw error
  return supabase.storage.from('logos').getPublicUrl(ruta).data.publicUrl
}
