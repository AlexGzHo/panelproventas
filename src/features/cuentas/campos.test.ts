import { describe, expect, it } from 'vitest'
import { camposDePlataforma, textoParaCopiar } from './campos'

describe('camposDePlataforma', () => {
  it('deja solo campos conocidos y en orden fijo', () => {
    expect(camposDePlataforma(['pin', 'x', 'correo', 'perfil'])).toEqual([
      'correo',
      'perfil',
      'pin',
    ])
  })

  it('devuelve una lista vacía si no hay campos', () => {
    expect(camposDePlataforma(null)).toEqual([])
  })
})

describe('textoParaCopiar', () => {
  it('salta los datos vacíos, como una cuenta sin contraseña', () => {
    expect(
      textoParaCopiar(['correo', 'contrasena'], {
        correo: 'gpt@ejemplo.pe',
        contrasena: null,
      })
    ).toBe('Correo: gpt@ejemplo.pe')
  })

  it('incluye perfil y PIN en el orden de la plataforma', () => {
    expect(
      textoParaCopiar(['correo', 'contrasena', 'perfil', 'pin'], {
        correo: 'n@ejemplo.pe',
        contrasena: 'clave',
        perfil: 'Perfil 2',
        pin: ' 1234 ',
      })
    ).toBe(
      'Correo: n@ejemplo.pe\nContraseña: clave\nPerfil: Perfil 2\nPIN: 1234'
    )
  })
})
