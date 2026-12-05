'use client'

import { useApp } from '@/components/providers/AppState'

/**
 * Avisos rápidos ("Objetivo salvo." etc.) no visual novo: uma pílula escura no pé da tela, como no
 * protótipo da Gigi. Somem sozinhos; quando há uma ação (ex.: "Desfazer"), ela aparece como link.
 */
export function Toasts() {
  const { toasts, dismissToast } = useApp()
  return (
    <div className="fy-toasts" aria-live="polite" role="status">
      {toasts.map((t) => (
        <div key={t.id} className={'fy-toast' + (t.kind === 'err' ? ' err' : '')}>
          <span>
            {t.title && <b>{t.title} </b>}
            {t.text}
          </span>
          {t.actionLabel && t.onAction && (
            <button
              type="button"
              className="lnk"
              onClick={() => {
                t.onAction?.()
                dismissToast(t.id)
              }}
            >
              {t.actionLabel}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
