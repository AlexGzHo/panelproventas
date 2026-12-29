import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const faltantes = [
  !/^https?:\/\//.test(supabaseUrl ?? '') && 'VITE_SUPABASE_URL',
  !supabaseAnonKey && 'VITE_SUPABASE_ANON_KEY',
].filter(Boolean)

if (faltantes.length > 0) {
  const mensaje = `Faltan variables de entorno de Supabase o están mal escritas: ${faltantes.join(', ')}. Configúralas en .env.local o en Vercel y vuelve a desplegar.`
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.error(mensaje)
  }
  // React no llega a arrancar: sin esto la página queda en blanco
  const raiz = document.getElementById('root')
  if (raiz) raiz.textContent = mensaje
  throw new Error(mensaje)
}

/**
 * Cliente de Supabase tipado con el esquema de PANEL PROVENTAS.
 * Usa exclusivamente la clave pública anon (RLS activo en base de datos).
 */
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
