import React, { createContext, useContext, useState, ReactNode } from 'react'

type Toast = { id: number; text: string; type?: 'info'|'success'|'error' }

type ToastContextType = { show: (text: string, type?: 'info'|'success'|'error') => void }

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export const useToast = () => {
  const ctx = useContext(ToastContext)
  if(!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([])

  const show = (text: string, type: 'info'|'success'|'error' = 'info') => {
    const id = Date.now() + Math.floor(Math.random()*1000)
    setToasts(t => [...t, {id, text, type}])
    setTimeout(()=> setToasts(t => t.filter(x=>x.id !== id)), 4500)
  }

  return (
    <ToastContext.Provider value={{ show }}>
      {children}

      <div aria-live="polite" className="fixed right-4 bottom-4 z-50 flex flex-col gap-2">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type === 'error' ? 'border-red-500' : t.type === 'success' ? 'border-green-500' : ''}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
