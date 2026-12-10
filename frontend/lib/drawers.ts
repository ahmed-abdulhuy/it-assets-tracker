'use client'

import { createContext, useContext } from 'react'
import { Device, Employee } from '@/lib/types'

export interface DrawerContextValue {
  openEmployee: (employee: Employee) => void
  openDevice: (device: Device) => void
  /** Go back to the previously opened drawer. */
  back: () => void
  /** Close the whole drawer stack. */
  close: () => void
  canGoBack: boolean
}

export const DrawerContext = createContext<DrawerContextValue | null>(null)

export function useDrawers() {
  const ctx = useContext(DrawerContext)
  if (!ctx) throw new Error('useDrawers must be used inside <DrawerProvider>')
  return ctx
}
