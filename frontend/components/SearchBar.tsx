'use client'

import { ReactNode, useEffect, useRef } from 'react'

interface Props {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  shown: number
  total: number
  children?: ReactNode // filter dropdowns
}

export function SearchBar({ value, onChange, placeholder = 'Search…', shown, total, children }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  // Press "/" anywhere (outside a form field) to focus the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      const typing = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
      if (e.key === '/' && !typing) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="search-bar">
      <div className="field search-input">
        <input
          ref={inputRef}
          type="search"
          value={value}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') onChange('') }}
          aria-label="Search"
        />
        {value && (
          <button type="button" className="search-clear" onClick={() => onChange('')} aria-label="Clear search">×</button>
        )}
      </div>
      {children}
      <span className="search-count">{shown} of {total}</span>
    </div>
  )
}
