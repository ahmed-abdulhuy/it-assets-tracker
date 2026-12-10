'use client'

import { useCallback, useMemo, useState } from 'react'
import { Device, Employee } from '@/lib/types'
import { DrawerContext } from '@/lib/drawers'
import { EmployeeHistoryDrawer } from '@/components/EmployeeHistoryDrawer'
import { DeviceHistoryDrawer } from '@/components/DeviceHistoryDrawer'

export type DrawerEntry =
  | { kind: 'employee'; employee: Employee }
  | { kind: 'device'; device: Device }

/**
 * Hosts the employee/device history drawers for a page. Drawers can open each
 * other (employee → device → employee …); the stack lets the user step back.
 */
export function DrawerProvider({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = useState<DrawerEntry[]>([])

  const openEmployee = useCallback((employee: Employee) => {
    setStack(s => [...s, { kind: 'employee', employee }])
  }, [])
  const openDevice = useCallback((device: Device) => {
    setStack(s => [...s, { kind: 'device', device }])
  }, [])
  const back  = useCallback(() => setStack(s => s.slice(0, -1)), [])
  const close = useCallback(() => setStack([]), [])

  const value = useMemo(
    () => ({ openEmployee, openDevice, back, close, canGoBack: stack.length > 1 }),
    [openEmployee, openDevice, back, close, stack.length],
  )

  const current = stack[stack.length - 1]

  return (
    <DrawerContext.Provider value={value}>
      {children}
      {current?.kind === 'employee' && (
        <EmployeeHistoryDrawer
          key={`employee-${stack.length}-${current.employee.employee_id}`}
          employee={current.employee}
        />
      )}
      {current?.kind === 'device' && (
        <DeviceHistoryDrawer
          key={`device-${stack.length}-${current.device.device_id}`}
          device={current.device}
        />
      )}
    </DrawerContext.Provider>
  )
}
