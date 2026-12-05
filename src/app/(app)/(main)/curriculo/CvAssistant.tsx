'use client'

import { useState } from 'react'
import { useFocusTrap } from '@/lib/a11y'

/*
 * Painel da Folyo AI do currículo (protótipo da Gigi). A IA ainda não está ligada: o painel mostra o aviso
 * do próprio protótipo para esse caso e deixa os campos travados. Nenhuma resposta é simulada.
 * Quando a IA chegar, ela roda no servidor (chave em variável de ambiente, limite por aluno), nunca no navegador.
 */
export function CvAssistant({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'conv' | 'vaga'>('conv')
  const [closing, setClosing] = useState(false)
  const close = () => {
    if (closing) return
    setClosing(true)
    setTimeout(onClose, 240)
  }
  const trap = useFocusTrap(true, close)
  return (
    <>
      <div className="ia-bd" onClick={close} />
      <aside className={'ia' + (closing ? ' sai' : '')} role="dialog" aria-modal="true" aria-label="Folyo AI" ref={trap}>
        <div className="ia-h">
          <h2>Folyo AI</h2>
          <span className="ia-st off">Em breve</span>
          <span className="sp" />
          <button type="button" className="pill sm" onClick={close}>
            Fechar
          </button>
        </div>
        <div className="ia-tabs">
          <span className="seg" role="group" aria-label="Modo da Folyo AI">
            <button type="button" aria-pressed={tab === 'conv'} onClick={() => setTab('conv')}>
              Conversar
            </button>
            <button type="button" aria-pressed={tab === 'vaga'} onClick={() => setTab('vaga')}>
              Analisar uma vaga
            </button>
          </span>
        </div>
        <div className="ia-c">
          <div className="nota alerta">
            <b>A Folyo AI ainda não está ligada.</b>
            <br />
            Quando chegar, ela vai ajudar a escrever o resumo e as experiências com as suas palavras, sempre perguntando antes de mudar algo. Enquanto
            isso, preencha os campos normalmente.
          </div>
          {tab === 'conv' ? (
            <div className="msg m-ia">
              Oi! Vou te ajudar a contar o que você já fez de um jeito profissional, sem inventar nada. Sobre o que vamos falar?
            </div>
          ) : (
            <>
              <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.8 }}>
                Cole a descrição da vaga. A Folyo AI compara com as informações que você cadastrou, sem inventar habilidades e sem prometer aprovação.
              </p>
              <div className="campo">
                <label htmlFor="ia-vg">Descrição da vaga</label>
                <textarea id="ia-vg" className="in" style={{ minHeight: 160 }} disabled placeholder="Cole aqui o texto da vaga" />
              </div>
              <button type="button" className="pill ink sm" disabled style={{ justifySelf: 'start' }}>
                Analisar vaga
              </button>
            </>
          )}
        </div>
        {tab === 'conv' && (
          <div className="ia-f">
            <label className="sr" htmlFor="ia-tx">
              Mensagem
            </label>
            <div className="linha">
              <textarea id="ia-tx" className="in" placeholder="Em breve" disabled />
              <button type="button" className="pill ink" disabled>
                Enviar
              </button>
            </div>
            <p className="dica">A Folyo AI sugere; você decide. Nada muda no currículo sem a sua aprovação.</p>
          </div>
        )}
      </aside>
    </>
  )
}
