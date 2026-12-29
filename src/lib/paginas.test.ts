import { describe, expect, it } from 'vitest'
import { todasLasFilas } from './paginas'

const servidor = (total: number) => (desde: number, hasta: number) =>
  Promise.resolve({
    data: Array.from(
      { length: Math.max(0, Math.min(total, hasta + 1) - desde) },
      (_, i) => desde + i
    ),
    error: null,
  })

describe('todasLasFilas', () => {
  it.each([0, 1, 999, 1000, 1001, 2500])(
    'trae %i filas sin repetir',
    async (n) => {
      const filas = await todasLasFilas(servidor(n))
      expect(filas).toEqual(Array.from({ length: n }, (_, i) => i))
    }
  )

  it('falla si una página falla: nunca entrega un archivo a medias', async () => {
    const error = new Error('corte')
    await expect(
      todasLasFilas((desde, hasta) =>
        desde
          ? Promise.resolve({ data: null, error })
          : servidor(5000)(desde, hasta)
      )
    ).rejects.toBe(error)
  })
})
