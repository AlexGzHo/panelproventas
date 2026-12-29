export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      accesos_soporte: {
        Row: {
          desde: string
          hasta: string
          id: number
          motivo: string | null
          negocio_id: number
          otorgado_por: string | null
          revocado_en: string | null
        }
        Insert: {
          desde?: string
          hasta: string
          id?: never
          motivo?: string | null
          negocio_id: number
          otorgado_por?: string | null
          revocado_en?: string | null
        }
        Update: {
          desde?: string
          hasta?: string
          id?: never
          motivo?: string | null
          negocio_id?: number
          otorgado_por?: string | null
          revocado_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accesos_soporte_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_acciones: {
        Row: {
          accion: string
          admin_id: string | null
          detalle: string | null
          hecho_en: string
          id: number
          negocio_id: number | null
        }
        Insert: {
          accion: string
          admin_id?: string | null
          detalle?: string | null
          hecho_en?: string
          id?: never
          negocio_id?: number | null
        }
        Update: {
          accion?: string
          admin_id?: string | null
          detalle?: string | null
          hecho_en?: string
          id?: never
          negocio_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_acciones_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      ajustes_negocio: {
        Row: {
          actualizado_en: string
          avisar_clientes: boolean
          aviso_correo: boolean
          avisos_activos: boolean
          dias_aviso: number[]
          negocio_id: number
          nombre_visible: string | null
          pago_texto: string
          plantilla_aviso: string
          telegram_chat_id: number | null
          telegram_codigo: string | null
          telegram_codigo_hasta: string | null
          telegram_conectado_en: string | null
          telegram_nombre: string | null
        }
        Insert: {
          actualizado_en?: string
          avisar_clientes?: boolean
          aviso_correo?: boolean
          avisos_activos?: boolean
          dias_aviso?: number[]
          negocio_id: number
          nombre_visible?: string | null
          pago_texto?: string
          plantilla_aviso?: string
          telegram_chat_id?: number | null
          telegram_codigo?: string | null
          telegram_codigo_hasta?: string | null
          telegram_conectado_en?: string | null
          telegram_nombre?: string | null
        }
        Update: {
          actualizado_en?: string
          avisar_clientes?: boolean
          aviso_correo?: boolean
          avisos_activos?: boolean
          dias_aviso?: number[]
          negocio_id?: number
          nombre_visible?: string | null
          pago_texto?: string
          plantilla_aviso?: string
          telegram_chat_id?: number | null
          telegram_codigo?: string | null
          telegram_codigo_hasta?: string | null
          telegram_conectado_en?: string | null
          telegram_nombre?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ajustes_negocio_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: true
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_enviados: {
        Row: {
          destino: string
          dias: number
          enviado_en: string | null
          estado: string
          fecha_fin: string
          id: number
          intentos: number
          negocio_id: number
          reclamado_en: string
          suscripcion_id: number
          ultimo_error: string | null
        }
        Insert: {
          destino: string
          dias: number
          enviado_en?: string | null
          estado?: string
          fecha_fin: string
          id?: never
          intentos?: number
          negocio_id: number
          reclamado_en?: string
          suscripcion_id: number
          ultimo_error?: string | null
        }
        Update: {
          destino?: string
          dias?: number
          enviado_en?: string | null
          estado?: string
          fecha_fin?: string
          id?: never
          intentos?: number
          negocio_id?: number
          reclamado_en?: string
          suscripcion_id?: number
          ultimo_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avisos_enviados_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avisos_enviados_suscripcion_id_fkey"
            columns: ["suscripcion_id"]
            isOneToOne: false
            referencedRelation: "suscripciones"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_resumenes: {
        Row: {
          fecha: string
          negocio_id: number
        }
        Insert: {
          fecha: string
          negocio_id: number
        }
        Update: {
          fecha?: string
          negocio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "avisos_resumenes_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_suscripcion: {
        Row: {
          dias: number
          enviado_en: string
          negocio_id: number
          vence: string
        }
        Insert: {
          dias: number
          enviado_en?: string
          negocio_id: number
          vence: string
        }
        Update: {
          dias?: number
          enviado_en?: string
          negocio_id?: number
          vence?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_suscripcion_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          actualizado_en: string
          archivado_en: string | null
          archivado_por: string | null
          creado_en: string
          creado_por: string | null
          email: string | null
          id: number
          negocio_id: number
          nombre: string
          notas: string | null
          telefono: string | null
          telegram_chat_id: number | null
          telegram_codigo: string | null
          telegram_vinculado_en: string | null
        }
        Insert: {
          actualizado_en?: string
          archivado_en?: string | null
          archivado_por?: string | null
          creado_en?: string
          creado_por?: string | null
          email?: string | null
          id?: never
          negocio_id?: number
          nombre: string
          notas?: string | null
          telefono?: string | null
          telegram_chat_id?: number | null
          telegram_codigo?: string | null
          telegram_vinculado_en?: string | null
        }
        Update: {
          actualizado_en?: string
          archivado_en?: string | null
          archivado_por?: string | null
          creado_en?: string
          creado_por?: string | null
          email?: string | null
          id?: never
          negocio_id?: number
          nombre?: string
          notas?: string | null
          telefono?: string | null
          telegram_chat_id?: number | null
          telegram_codigo?: string | null
          telegram_vinculado_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracion: {
        Row: {
          actualizado_en: string
          datos_pago: string
          dias_aviso_pago: number
          dias_por_pago: number
          dias_prueba: number
          dias_solo_lectura: number
          id: number
          nombre_plataforma: string
          precio_mensual: number
          telegram_bot: string | null
          ventas_prueba: number
        }
        Insert: {
          actualizado_en?: string
          datos_pago?: string
          dias_aviso_pago?: number
          dias_por_pago?: number
          dias_prueba?: number
          dias_solo_lectura?: number
          id?: number
          nombre_plataforma?: string
          precio_mensual?: number
          telegram_bot?: string | null
          ventas_prueba?: number
        }
        Update: {
          actualizado_en?: string
          datos_pago?: string
          dias_aviso_pago?: number
          dias_por_pago?: number
          dias_prueba?: number
          dias_solo_lectura?: number
          id?: number
          nombre_plataforma?: string
          precio_mensual?: number
          telegram_bot?: string | null
          ventas_prueba?: number
        }
        Relationships: []
      }
      credenciales_lecturas: {
        Row: {
          cuenta_id: number
          id: number
          leido_en: string
          leido_por: string | null
          negocio_id: number
          perfil_id: number | null
        }
        Insert: {
          cuenta_id: number
          id?: never
          leido_en?: string
          leido_por?: string | null
          negocio_id?: number
          perfil_id?: number | null
        }
        Update: {
          cuenta_id?: number
          id?: never
          leido_en?: string
          leido_por?: string | null
          negocio_id?: number
          perfil_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "credenciales_lecturas_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credenciales_lecturas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credenciales_lecturas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "cuenta_perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cuenta_perfiles: {
        Row: {
          archivado_en: string | null
          archivado_por: string | null
          creado_en: string
          cuenta_id: number
          id: number
          negocio_id: number
          nombre: string
          pin_secreto: string | null
        }
        Insert: {
          archivado_en?: string | null
          archivado_por?: string | null
          creado_en?: string
          cuenta_id: number
          id?: never
          negocio_id?: number
          nombre: string
          pin_secreto?: string | null
        }
        Update: {
          archivado_en?: string | null
          archivado_por?: string | null
          creado_en?: string
          cuenta_id?: number
          id?: never
          negocio_id?: number
          nombre?: string
          pin_secreto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cuenta_perfiles_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuenta_perfiles_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      cuentas: {
        Row: {
          activo: boolean
          actualizado_en: string
          archivado_en: string | null
          archivado_por: string | null
          contrasena_secreto: string | null
          correo: string | null
          costo: number
          creado_en: string
          creado_por: string | null
          enlace: string | null
          fecha_vencimiento: string | null
          id: number
          negocio_id: number
          notas: string | null
          plataforma_id: number
          proveedor_id: number | null
          usuario: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          archivado_en?: string | null
          archivado_por?: string | null
          contrasena_secreto?: string | null
          correo?: string | null
          costo?: number
          creado_en?: string
          creado_por?: string | null
          enlace?: string | null
          fecha_vencimiento?: string | null
          id?: never
          negocio_id?: number
          notas?: string | null
          plataforma_id: number
          proveedor_id?: number | null
          usuario?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          archivado_en?: string | null
          archivado_por?: string | null
          contrasena_secreto?: string | null
          correo?: string | null
          costo?: number
          creado_en?: string
          creado_por?: string | null
          enlace?: string | null
          fecha_vencimiento?: string | null
          id?: never
          negocio_id?: number
          notas?: string | null
          plataforma_id?: number
          proveedor_id?: number | null
          usuario?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_plataforma_id_fkey"
            columns: ["plataforma_id"]
            isOneToOne: false
            referencedRelation: "plataformas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
        ]
      }
      historial: {
        Row: {
          accion: string
          cambios: Json | null
          hecho_en: string
          hecho_por: string | null
          id: number
          negocio_id: number
          registro_id: number
          resumen: string | null
          tabla: string
        }
        Insert: {
          accion: string
          cambios?: Json | null
          hecho_en?: string
          hecho_por?: string | null
          id?: never
          negocio_id: number
          registro_id: number
          resumen?: string | null
          tabla: string
        }
        Update: {
          accion?: string
          cambios?: Json | null
          hecho_en?: string
          hecho_por?: string | null
          id?: never
          negocio_id?: number
          registro_id?: number
          resumen?: string | null
          tabla?: string
        }
        Relationships: [
          {
            foreignKeyName: "historial_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      incidencias: {
        Row: {
          creado_en: string
          creado_por: string | null
          cuenta_id: number | null
          descripcion: string
          dias_extra: number
          estado: string
          id: number
          negocio_id: number
          resuelta_en: string | null
          resuelta_por: string | null
          solucion: string | null
          suscripcion_id: number | null
          tipo: string
          ventas_extendidas: number
        }
        Insert: {
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: number | null
          descripcion: string
          dias_extra?: number
          estado?: string
          id?: never
          negocio_id?: number
          resuelta_en?: string | null
          resuelta_por?: string | null
          solucion?: string | null
          suscripcion_id?: number | null
          tipo?: string
          ventas_extendidas?: number
        }
        Update: {
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: number | null
          descripcion?: string
          dias_extra?: number
          estado?: string
          id?: never
          negocio_id?: number
          resuelta_en?: string | null
          resuelta_por?: string | null
          solucion?: string | null
          suscripcion_id?: number | null
          tipo?: string
          ventas_extendidas?: number
        }
        Relationships: [
          {
            foreignKeyName: "incidencias_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_suscripcion_id_fkey"
            columns: ["suscripcion_id"]
            isOneToOne: false
            referencedRelation: "suscripciones"
            referencedColumns: ["id"]
          },
        ]
      }
      negocios: {
        Row: {
          actualizado_en: string
          creado_en: string
          dueno_id: string | null
          exento: boolean
          id: number
          max_personas: number
          nombre: string
          pagado_hasta: string | null
          prueba_hasta: string
          suspendido: boolean
          suspendido_motivo: string | null
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          dueno_id?: string | null
          exento?: boolean
          id?: never
          nombre: string
          pagado_hasta?: string | null
          prueba_hasta?: string
          suspendido?: boolean
          suspendido_motivo?: string | null
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          dueno_id?: string | null
          exento?: boolean
          id?: never
          nombre?: string
          pagado_hasta?: string | null
          prueba_hasta?: string
          suspendido?: boolean
          suspendido_motivo?: string | null
        }
        Relationships: []
      }
      pagos: {
        Row: {
          comprobante_path: string | null
          creado_en: string
          creado_por: string | null
          dias: number
          estado: string
          id: number
          metodo: string
          monto: number
          motivo_rechazo: string | null
          negocio_id: number
          numero_operacion: string
          revisado_en: string | null
          revisado_por: string | null
        }
        Insert: {
          comprobante_path?: string | null
          creado_en?: string
          creado_por?: string | null
          dias?: number
          estado?: string
          id?: never
          metodo?: string
          monto: number
          motivo_rechazo?: string | null
          negocio_id?: number
          numero_operacion: string
          revisado_en?: string | null
          revisado_por?: string | null
        }
        Update: {
          comprobante_path?: string | null
          creado_en?: string
          creado_por?: string | null
          dias?: number
          estado?: string
          id?: never
          metodo?: string
          monto?: number
          motivo_rechazo?: string | null
          negocio_id?: number
          numero_operacion?: string
          revisado_en?: string | null
          revisado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pagos_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles: {
        Row: {
          activo: boolean
          creado_en: string
          id: string
          negocio_id: number | null
          nombre: string
          rol: string
          rol_negocio: string
          soporte_negocio_id: number | null
        }
        Insert: {
          activo?: boolean
          creado_en?: string
          id: string
          negocio_id?: number | null
          nombre?: string
          rol?: string
          soporte_negocio_id?: number | null
        }
        Update: {
          activo?: boolean
          creado_en?: string
          id?: string
          negocio_id?: number | null
          nombre?: string
          rol?: string
          soporte_negocio_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfiles_soporte_negocio_id_fkey"
            columns: ["soporte_negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      plataformas: {
        Row: {
          activo: boolean
          campos_acceso: string[]
          color: string | null
          creado_en: string
          id: number
          logo_url: string | null
          negocio_id: number | null
          nombre: string
        }
        Insert: {
          activo?: boolean
          campos_acceso?: string[]
          color?: string | null
          creado_en?: string
          id?: never
          logo_url?: string | null
          negocio_id?: number | null
          nombre: string
        }
        Update: {
          activo?: boolean
          campos_acceso?: string[]
          color?: string | null
          creado_en?: string
          id?: never
          logo_url?: string | null
          negocio_id?: number | null
          nombre?: string
        }
        Relationships: [
          {
            foreignKeyName: "plataformas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      productos: {
        Row: {
          activo: boolean
          actualizado_en: string
          costo: number
          creado_en: string
          duracion_meses: number
          id: number
          negocio_id: number
          nombre: string
          plataforma_id: number
          precio_venta: number
          tipo_cuenta: string
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          costo?: number
          creado_en?: string
          duracion_meses?: number
          id?: never
          negocio_id?: number
          nombre: string
          plataforma_id: number
          precio_venta: number
          tipo_cuenta?: string
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          costo?: number
          creado_en?: string
          duracion_meses?: number
          id?: never
          negocio_id?: number
          nombre?: string
          plataforma_id?: number
          precio_venta?: number
          tipo_cuenta?: string
        }
        Relationships: [
          {
            foreignKeyName: "productos_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "productos_plataforma_id_fkey"
            columns: ["plataforma_id"]
            isOneToOne: false
            referencedRelation: "plataformas"
            referencedColumns: ["id"]
          },
        ]
      }
      proveedores: {
        Row: {
          activo: boolean
          actualizado_en: string
          creado_en: string
          id: number
          negocio_id: number
          nombre: string
          notas: string | null
          whatsapp: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          id?: never
          negocio_id?: number
          nombre: string
          notas?: string | null
          whatsapp?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          id?: never
          negocio_id?: number
          nombre?: string
          notas?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proveedores_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      soporte_visitas: {
        Row: {
          acceso_id: number
          admin_id: string | null
          entrado_en: string
          id: number
          negocio_id: number
        }
        Insert: {
          acceso_id: number
          admin_id?: string | null
          entrado_en?: string
          id?: never
          negocio_id: number
        }
        Update: {
          acceso_id?: number
          admin_id?: string | null
          entrado_en?: string
          id?: never
          negocio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "soporte_visitas_acceso_id_fkey"
            columns: ["acceso_id"]
            isOneToOne: false
            referencedRelation: "accesos_soporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "soporte_visitas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      suscripciones: {
        Row: {
          actualizado_en: string
          anulada: boolean
          anulada_en: string | null
          anulada_motivo: string | null
          cliente_id: number
          costo: number
          creado_en: string
          creado_por: string | null
          cuenta_id: number | null
          cuenta_perfil_id: number | null
          fecha_fin: string
          fecha_inicio: string
          fecha_venta: string
          id: number
          metodo_pago: string | null
          negocio_id: number
          notas: string | null
          precio_venta: number
          producto_id: number
          renovacion_de: number | null
          vendido_por: string | null
        }
        Insert: {
          actualizado_en?: string
          anulada?: boolean
          anulada_en?: string | null
          anulada_motivo?: string | null
          cliente_id: number
          costo: number
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: number | null
          cuenta_perfil_id?: number | null
          fecha_fin: string
          fecha_inicio?: string
          fecha_venta?: string
          id?: never
          metodo_pago?: string | null
          negocio_id?: number
          notas?: string | null
          precio_venta: number
          producto_id: number
          renovacion_de?: number | null
          vendido_por?: string | null
        }
        Update: {
          actualizado_en?: string
          anulada?: boolean
          anulada_en?: string | null
          anulada_motivo?: string | null
          cliente_id?: number
          costo?: number
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: number | null
          cuenta_perfil_id?: number | null
          fecha_fin?: string
          fecha_inicio?: string
          fecha_venta?: string
          id?: never
          metodo_pago?: string | null
          negocio_id?: number
          notas?: string | null
          precio_venta?: number
          producto_id?: number
          renovacion_de?: number | null
          vendido_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suscripciones_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suscripciones_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suscripciones_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suscripciones_perfil_de_la_cuenta"
            columns: ["cuenta_perfil_id", "cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuenta_perfiles"
            referencedColumns: ["id", "cuenta_id"]
          },
          {
            foreignKeyName: "suscripciones_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suscripciones_renovacion_de_fkey"
            columns: ["renovacion_de"]
            isOneToOne: false
            referencedRelation: "suscripciones"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_ingresos_mensuales: {
        Row: {
          costos: number | null
          diferencia: number | null
          ganancia: number | null
          ingresos: number | null
          ingresos_mes_anterior: number | null
          mes: string | null
          variacion_pct: number | null
          ventas: number | null
          ventas_mes_anterior: number | null
        }
        Relationships: []
      }
      v_ingresos_plataforma_mes: {
        Row: {
          ganancia: number | null
          ingresos: number | null
          mes: string | null
          plataforma_color: string | null
          plataforma_id: number | null
          plataforma_logo: string | null
          plataforma_nombre: string | null
          ventas: number | null
        }
        Relationships: []
      }
      v_suscripciones: {
        Row: {
          anulada: boolean | null
          anulada_motivo: string | null
          cliente_id: number | null
          cliente_nombre: string | null
          cliente_telefono: string | null
          costo: number | null
          creado_en: string | null
          dias_restantes: number | null
          estado: string | null
          fecha_fin: string | null
          fecha_inicio: string | null
          fecha_venta: string | null
          ganancia: number | null
          id: number | null
          metodo_pago: string | null
          negocio_id: number | null
          notas: string | null
          plataforma_color: string | null
          plataforma_id: number | null
          plataforma_logo: string | null
          plataforma_nombre: string | null
          precio_venta: number | null
          producto_id: number | null
          producto_nombre: string | null
          renovacion_de: number | null
          renovada: boolean | null
          tipo_cuenta: string | null
          vendido_por: string | null
          cuenta_id: number | null
          proveedor_nombre: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_aprobar_pago: { Args: { p_pago: number }; Returns: string }
      admin_dar_tiempo: {
        Args: { p_negocio: number; p_dias: number; p_nota?: string }
        Returns: string
      }
      admin_entrar_soporte: { Args: { p_negocio: number }; Returns: undefined }
      admin_negocios: {
        Args: never
        Returns: {
          id: number
          nombre: string
          dueno_correo: string | null
          dueno_nombre: string | null
          creado_en: string
          estado: string
          vence: string | null
          dias_restantes: number | null
          en_prueba: boolean
          ventas_total: number
          ventas_mes: number
          clientes_total: number
          ultima_venta: string | null
          pagos_pendientes: number
          suspendido: boolean
          suspendido_motivo: string | null
          exento: boolean
          ultimo_ingreso: string | null
          soporte_hasta: string | null
        }[]
      }
      admin_rechazar_pago: {
        Args: { p_pago: number; p_motivo: string }
        Returns: undefined
      }
      admin_salir_soporte: { Args: never; Returns: undefined }
      admin_suspender: {
        Args: { p_negocio: number; p_suspender: boolean; p_motivo?: string }
        Returns: undefined
      }
      cambiar_contrasena_cuenta: {
        Args: { p_cuenta_id: number; p_valor: string }
        Returns: undefined
      }
      cambiar_pin_perfil: {
        Args: { p_perfil_id: number; p_valor: string }
        Returns: undefined
      }
      codigo_telegram_cliente: { Args: { p_cliente: number }; Returns: string }
      codigo_telegram_vendedor: { Args: never; Returns: string }
      crear_cuenta: {
        Args: { p: Json }
        Returns: number
      }
      dar_acceso_soporte: {
        Args: { p_horas: number; p_motivo?: string }
        Returns: string
      }
      desconectar_telegram_vendedor: { Args: never; Returns: undefined }
      desvincular_telegram_cliente: {
        Args: { p_cliente: number }
        Returns: undefined
      }
      mi_suscripcion: {
        Args: never
        Returns: {
          negocio_id: number | null
          negocio_nombre: string | null
          estado: string
          vence: string | null
          dias_restantes: number | null
          ventas_usadas: number | null
          ventas_prueba: number | null
          precio_mensual: number | null
          dias_por_pago: number | null
          datos_pago: string | null
          puede_escribir: boolean
          es_dueno: boolean
          es_admin: boolean
          pago_pendiente: boolean
          en_soporte: boolean
        }[]
      }
      quitar_acceso_soporte: { Args: never; Returns: undefined }
      renombrar_negocio: { Args: { p_nombre: string }; Returns: undefined }
      resolver_incidencia: {
        Args: { p_incidencia: number; p_dias_extra?: number; p_solucion?: string }
        Returns: number
      }
      admin_cambiar_max_personas: {
        Args: { p_max: number; p_negocio: number }
        Returns: undefined
      }
      aceptar_invitacion: {
        Args: { p_token: string }
        Returns: undefined
      }
      cambiar_persona: {
        Args: { p_activo?: boolean; p_persona: string; p_rol?: string }
        Returns: undefined
      }
      cancelar_invitacion: {
        Args: { p_id: number }
        Returns: undefined
      }
      costos_del_negocio: {
        Args: never
        Returns: Json
      }
      invitar_persona: {
        Args: { p_correo: string; p_rol: string }
        Returns: string
      }
      mi_equipo: {
        Args: never
        Returns: Json
      }
      ocupacion_cuentas: {
        Args: never
        Returns: Json
      }
      reporte_ventas: {
        Args: { p_desde: string; p_hasta: string }
        Returns: Json
      }
      ver_invitacion: {
        Args: { p_token: string }
        Returns: { negocio: string; correo: string; rol: string }[]
      }
      vendedores_del_negocio: {
        Args: never
        Returns: { id: string; nombre: string; activo: boolean }[]
      }
      ver_credenciales: {
        Args: { p_cuenta_id: number; p_perfil_id?: number }
        Returns: {
          contrasena: string | null
          pin: string | null
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
