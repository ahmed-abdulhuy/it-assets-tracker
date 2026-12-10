'use client'

import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { employeeApi } from '@/lib/api'
import { Employee, EmployeeUpdate } from '@/lib/types'
import { EmployeeForm } from '@/components/EmployeeForm'
import { useDrawers } from '@/lib/drawers'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useToast } from '@/components/Toast'
import { SearchBar } from '@/components/SearchBar'
import { matches } from '@/lib/search'

export function EmployeeTable() {
  const qc = useQueryClient()
  const { toast } = useToast()

  const { data: employees, isLoading, isError } = useQuery({
    queryKey: ['employees'],
    queryFn: employeeApi.list,
  })

  const [editing, setEditing]   = useState<Employee | null>(null)
  const [deleting, setDeleting] = useState<Employee | null>(null)
  const { openEmployee } = useDrawers()

  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<'' | 'active' | 'inactive'>('')

  const filtered = useMemo(
    () => (employees ?? []).filter(e =>
      (!activeFilter || e.is_active === (activeFilter === 'active')) &&
      matches(query, e.employee_id, e.first_name, e.last_name, e.email, e.job_title),
    ),
    [employees, query, activeFilter],
  )

  const clearFilters = () => { setQuery(''); setActiveFilter('') }

  const updateMutation = useMutation({
    mutationFn: (data: { id: number; payload: EmployeeUpdate }) => employeeApi.update(data.id, data.payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast('Employee updated.', 'success')
      setEditing(null)
    },
    onError: (e: Error) => toast(e.message, 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => employeeApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast('Employee deleted.', 'success')
      setDeleting(null)
    },
    onError: (e: Error) => toast(e.message, 'error'),
  })

  if (isLoading) return <div className="state-loading"><span className="state-icon">◌</span>Loading employees...</div>
  if (isError)   return <div className="state-error"><span className="state-icon">✕</span>Failed to load employees.</div>

  return (
    <>
      {!!employees?.length && (
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search by ID, name, email, job title…  ( / )"
          shown={filtered.length}
          total={employees.length}
        >
          <div className="field">
            <select
              value={activeFilter}
              onChange={e => setActiveFilter(e.target.value as '' | 'active' | 'inactive')}
              aria-label="Filter by status"
            >
              <option value="">All employees</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </SearchBar>
      )}
      <div className="table-wrap">
        {!employees?.length ? (
          <div className="state-empty"><span className="state-icon">○</span>No employees found.</div>
        ) : !filtered.length ? (
          <div className="state-empty">
            <span className="state-icon">○</span>No employees match your search.
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={clearFilters}>Clear filters</button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Email</th>
                <th>Job Title</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(emp => (
                <tr key={emp.employee_id}
                  className="clickable"
                  onClick={() => openEmployee(emp)}
                >
                  <td className="td-mono">{emp.employee_id}</td>
                  <td><strong>{emp.first_name} {emp.last_name}</strong></td>
                  <td className="td-mono">{emp.email ?? '—'}</td>
                  <td>{emp.job_title ?? '—'}</td>
                  <td>
                    <span className={`badge ${emp.is_active ? 'badge-green' : 'badge-gray'}`}>
                      {emp.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="td-actions">
                      <button className="btn btn-ghost btn-sm" onClick={e => { e.stopPropagation(); setEditing(emp) }}>Edit</button>
                      <button className="btn btn-danger btn-sm" onClick={e => { e.stopPropagation(); setDeleting(emp) }}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p style={{ marginTop: 10, fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)', letterSpacing: '0.06em' }}>
        CLICK A ROW TO VIEW ASSET HISTORY
      </p>
 

      {editing && (
        <EmployeeForm
          initial={editing}
          loading={updateMutation.isPending}
          onClose={() => setEditing(null)}
          onSubmit={async payload => {
            await updateMutation.mutateAsync({id: editing.employee_id, payload})}
          }
          // onSubmit={payload => updateMutation.mutateAsync({ id: editing.employee_id, payload })}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Employee"
          danger
          message={<>Remove <strong>{deleting.first_name} {deleting.last_name}</strong> permanently? This cannot be undone.</>}
          confirmLabel="Delete"
          loading={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(deleting.employee_id)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}