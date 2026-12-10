'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { assignmentApi } from '@/lib/api'
import { useToast } from '@/components/Toast'

/** Return (close) an assignment and refresh every view that shows assignment state. */
export function useReturnAssignment(onDone?: () => void) {
  const qc = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: (assignmentId: number) => assignmentApi.return(assignmentId),
    onSuccess: () => {
      for (const key of ['assignments', 'devices', 'device', 'device-history', 'employee-history', 'device-status-log']) {
        qc.invalidateQueries({ queryKey: [key] })
      }
      toast('Device returned successfully.', 'success')
      onDone?.()
    },
    onError: (e: Error) => toast(e.message, 'error'),
  })
}
