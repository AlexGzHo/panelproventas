import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatoMoneda } from '@/lib/formato'
import { Button } from '@/components/ui/button'

type Mes = {
  mes: string
  ventas: number
  ingresos: number
  ganancia: number | null
}

const TODAS_LAS_SERIES = [
  { clave: 'ingresos', nombre: 'Ingresos', color: 'var(--chart-1)' },
  { clave: 'ganancia', nombre: 'Ganancia', color: 'var(--chart-2)' },
] as const

function nombreMes(mes: string, largo = false) {
  const [a, m] = mes.split('-').map(Number)
  return new Intl.DateTimeFormat('es-PE', {
    month: largo ? 'long' : 'short',
    year: largo ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(a, m - 1, 1)))
}

/** Ingresos y ganancia por mes: barras agrupadas en un solo eje (ambos en S/). */
export function GraficoMeses({ meses }: { meses: Mes[] }) {
  const [verTabla, setVerTabla] = useState(false)
  // Sin ganancia (vendedor) solo se dibujan los ingresos
  const conGanancia = meses.some((m) => m.ganancia !== null)
  const SERIES = TODAS_LAS_SERIES.filter(
    (s) => conGanancia || s.clave !== 'ganancia'
  )

  return (
    <div className='flex flex-1 flex-col gap-4 p-6'>
      <div className='flex items-center justify-between gap-3'>
        <ul className='flex gap-4 text-xs text-muted-foreground'>
          {SERIES.map((s) => (
            <li key={s.clave} className='flex items-center gap-1.5'>
              <span
                aria-hidden
                className='size-2.5 rounded-sm'
                style={{ backgroundColor: s.color }}
              />
              {s.nombre}
            </li>
          ))}
        </ul>
        <Button
          variant='ghost'
          size='sm'
          onClick={() => setVerTabla((v) => !v)}
          aria-pressed={verTabla}
        >
          {verTabla ? 'Ver gráfico' : 'Ver tabla'}
        </Button>
      </div>

      {verTabla ? (
        <table className='w-full text-sm'>
          <thead>
            <tr className='border-b text-left text-xs text-muted-foreground'>
              <th className='py-2 font-medium'>Mes</th>
              <th className='py-2 text-right font-medium'>Ventas</th>
              <th className='py-2 text-right font-medium'>Ingresos</th>
              {conGanancia && (
                <th className='py-2 text-right font-medium'>Ganancia</th>
              )}
            </tr>
          </thead>
          <tbody className='tabular-nums'>
            {meses.map((m) => (
              <tr key={m.mes} className='border-b last:border-0'>
                <td className='py-2 capitalize'>{nombreMes(m.mes, true)}</td>
                <td className='py-2 text-right'>{m.ventas}</td>
                <td className='py-2 text-right'>{formatoMoneda(m.ingresos)}</td>
                {m.ganancia !== null && (
                  <td className='py-2 text-right'>
                    {formatoMoneda(m.ganancia)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div
          className='h-60'
          role='img'
          aria-label={
            conGanancia
              ? 'Gráfico de ingresos y ganancia por mes'
              : 'Gráfico de ingresos por mes'
          }
        >
          <ResponsiveContainer width='100%' height='100%'>
            <BarChart data={meses} barGap={2} barCategoryGap='30%'>
              <CartesianGrid vertical={false} stroke='var(--border)' />
              <XAxis
                dataKey='mes'
                tickFormatter={(m: string) => nombreMes(m)}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              />
              <YAxis
                width={72}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                tickFormatter={(v: number) => `S/ ${v}`}
              />
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className='rounded-lg border bg-popover px-3 py-2 text-xs shadow-md'>
                      <p className='mb-1 font-medium capitalize'>
                        {nombreMes(String(label), true)}
                      </p>
                      {SERIES.map((s) => {
                        const fila = payload[0].payload as Mes
                        return (
                          <p key={s.clave} className='flex items-center gap-2'>
                            <span
                              aria-hidden
                              className='size-2 rounded-sm'
                              style={{ backgroundColor: s.color }}
                            />
                            <span className='text-muted-foreground'>
                              {s.nombre}
                            </span>
                            <span className='ms-auto font-medium tabular-nums'>
                              {formatoMoneda(fila[s.clave] ?? 0)}
                            </span>
                          </p>
                        )
                      })}
                    </div>
                  ) : null
                }
              />
              {SERIES.map((s) => (
                <Bar
                  key={s.clave}
                  dataKey={s.clave}
                  name={s.nombre}
                  fill={s.color}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
