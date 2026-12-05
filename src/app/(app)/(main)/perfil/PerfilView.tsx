'use client'

import Link from 'next/link'
import { useRef, useState, useTransition, type MouseEvent as ReactMouseEvent } from 'react'
import { signOutAction } from '@/app/(auth)/actions'
import { Captcha, captchaEnabled } from '@/app/(auth)/Captcha'
import { useApp } from '@/components/providers/AppState'
import { useThemeChoice } from '@/components/providers/Theme'
import { useFocusTrap } from '@/lib/a11y'
import { deleteMyAccountAction, exportMyDataAction } from '@/lib/actions/account'
import { savePersonalDataAction } from '@/lib/actions/personal'
import { completeOnboardingAction } from '@/lib/actions/profile'
import { supportEmailOf } from '@/lib/app-config'
import { formatPhoneBR } from '@/lib/format'
import { formatBirthDate, GENDERS, type Gender } from '@/lib/personal-data'
import { formatAccountPhone } from '@/lib/phone'
import { AREAS, LIFE_STAGES, MAX_INTERESTS, MAX_WANTS, WANTS } from '@/lib/trails'
import { useClock } from '@/lib/use-clock'
import { accountPhoneSchema, birthDateSchema, DELETE_ACCOUNT_WORD } from '@/lib/validation'

/*
 * Perfil e configurações no visual novo (artboard "Perfil" do protótipo da Gigi): o espaço pessoal da conta.
 * Tudo aqui é privado: dados do cadastro, respostas do primeiro acesso, objetivo e a conta.
 * As mudanças ficam num rascunho e só vão para o servidor no "Salvar" da barra (como no protótipo).
 * Cada parte grava pela ação que já existia e que o banco confere de novo:
 *   nome → saveName · celular/nascimento/gênero → savePersonalDataAction (os três juntos) ·
 *   momento/procura/interesses → completeOnboardingAction · objetivo → setGoalText.
 * Sem banco ainda (aparece "em breve"): foto de perfil, prazo do objetivo e troca de e-mail.
 */

const GOAL_MAX = 120
type Draft = { name: string; phone: string; birth: string; gender: Gender | ''; stage: string; wants: string[]; areas: string[]; goal: string }
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const isoToday = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function PerfilView() {
  const { s, a, toast, config } = useApp()
  const clock = useClock()
  const { choice, choose } = useThemeChoice()
  const supportEmail = supportEmailOf(config)

  // ---------- rascunho ----------
  const fromState = (): Draft => ({
    name: s.user.name,
    phone: formatAccountPhone(s.personal?.phone),
    birth: s.personal?.birthDate ?? '',
    gender: s.personal?.gender ?? '',
    stage: s.user.stage,
    wants: [...s.goals.wants],
    areas: AREAS.filter((x) => s.user.interests.some((i) => i.toLowerCase() === x.label.toLowerCase())).map((x) => x.id),
    goal: s.goals.text,
  })
  const [draft, setDraft] = useState<Draft>(fromState)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, startSaving] = useTransition()
  const saved = fromState()
  const personalChanged = draft.phone !== saved.phone || draft.birth !== saved.birth || draft.gender !== saved.gender
  const answersChanged = draft.stage !== saved.stage || !same(draft.wants, saved.wants) || !same(draft.areas, saved.areas)
  const dirty = draft.name.trim() !== saved.name.trim() || personalChanged || answersChanged || draft.goal.trim() !== saved.goal.trim()
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const missing = s.personal ? [] : ['telefone', 'data de nascimento', 'gênero']
  const wantOptions = WANTS.filter((w) => !w.legacy || saved.wants.includes(w.id))

  const toggleIn = (k: 'wants' | 'areas', id: string, max: number, label: string) => {
    const list = draft[k]
    if (list.includes(id)) return set(k, list.filter((x) => x !== id))
    if (list.length >= max) return toast(`Dá para marcar até ${max} ${label}.`, 'err')
    set(k, [...list, id])
  }

  function focusField(id: string) {
    const el = document.getElementById(id)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => el?.focus(), 350)
  }

  function save() {
    if (saving) return
    const e: Record<string, string> = {}
    if (!draft.name.trim()) e.name = 'Escreva o seu nome.'
    let phone = ''
    let birth = ''
    if (personalChanged) {
      // O cadastro é gravado inteiro: celular, nascimento e gênero juntos.
      const p = accountPhoneSchema.safeParse(draft.phone)
      const b = birthDateSchema.safeParse(formatBirthDate(draft.birth))
      if (!p.success) e.phone = p.error.issues[0]?.message ?? 'Confira o celular.'
      else phone = draft.phone
      if (!b.success) e.birth = draft.birth ? 'Confira a data.' : 'Digite sua data de nascimento.'
      else birth = formatBirthDate(draft.birth)
      if (!draft.gender) e.gender = 'Escolha uma das opções.'
    }
    if (answersChanged && !draft.stage) e.stage = 'Escolha em que momento da vida você está.'
    setErrors(e)
    if (Object.keys(e).length) {
      focusField(e.name ? 'p-nome' : e.phone ? 'p-tel' : e.birth ? 'p-nasc' : e.gender ? 'p-gen' : 'p-mom')
      return toast('Confira os campos marcados.', 'err')
    }
    startSaving(async () => {
      if (personalChanged) {
        const r = await savePersonalDataAction({ phone, birthDate: birth, gender: draft.gender })
        if (!r.ok || !r.data) return toast(r.ok ? 'Não foi possível salvar agora.' : r.error, 'err')
        a.setPersonal({ ...r.data, whatsappNews: s.settings.whatsappNews })
      }
      if (answersChanged) {
        const answers = { stage: draft.stage, areas: draft.areas, wants: draft.wants }
        const r = await completeOnboardingAction(answers)
        if (!r.ok) return toast(r.error, 'err')
        a.completeOnboarding(answers)
      }
      if (draft.name.trim() !== saved.name.trim()) a.saveName(draft.name.trim())
      if (draft.goal.trim() !== saved.goal.trim()) a.setGoalText(draft.goal.trim())
      setDraft((d) => ({ ...d, name: d.name.trim(), goal: d.goal.trim() }))
      toast('Alterações salvas.', 'ok')
    })
  }
  const discard = () => {
    setDraft(fromState())
    setErrors({})
  }

  // ---------- baixar dados ----------
  const [exporting, startExport] = useTransition()
  const download = () =>
    startExport(async () => {
      const r = await exportMyDataAction()
      if (!r.ok) return toast(r.error, 'err')
      const url = URL.createObjectURL(new Blob([r.json], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = r.filename
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast('Pronto! O arquivo com os seus dados foi baixado.', 'ok')
    })

  // ---------- excluir conta ----------
  const [delOpen, setDelOpen] = useState(false)
  const [word, setWord] = useState('')
  const [password, setPassword] = useState('')
  const [delError, setDelError] = useState('')
  const [deleting, startDelete] = useTransition()
  // CAPTCHA: a conferência da senha é um login no Supabase. Cada comprovante vale uma vez (troca a cada tentativa).
  const [captchaReady, setCaptchaReady] = useState(!captchaEnabled)
  const [attempt, setAttempt] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  const closeDel = () => {
    if (deleting) return
    setDelOpen(false)
    setWord('')
    setPassword('')
    setDelError('')
  }
  const delTrap = useFocusTrap(delOpen, closeDel)
  const typed = word.trim().toUpperCase() === DELETE_ACCOUNT_WORD
  const canDelete = typed && password.length > 0 && captchaReady && !deleting
  const confirmDelete = () => {
    if (!canDelete) return setDelError(!typed ? `Digite ${DELETE_ACCOUNT_WORD} para confirmar.` : !password ? 'Digite sua senha atual.' : '')
    startDelete(async () => {
      setDelError('')
      const token = formRef.current ? new FormData(formRef.current).get('cf-turnstile-response') : null
      // Se der certo, o servidor leva a pessoa para a tela de entrada e esta chamada não volta.
      const r = await deleteMyAccountAction({ confirm: word, password, ...(typeof token === 'string' && token ? { captchaToken: token } : {}) })
      setDelError(r.error)
      setPassword('')
      setAttempt((n) => n + 1)
    })
  }

  const pickTheme = (k: 'claro' | 'escuro' | 'auto', e: ReactMouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    choose(k, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }

  const first = (draft.name.trim() || s.user.name).split(' ')[0]
  const initial = (first[0] ?? '?').toUpperCase()
  const today = clock ? isoToday(clock) : undefined
  const cxCls = (field: 'phone' | 'birth' | 'gender') => 'cx' + (!s.personal && !draft[field] ? ' falta' : '')

  return (
    <div className="fy-perfil fy-pg">
      <div className="pp">
        <nav className="indice" aria-label="Seções do perfil">
          <h1>
            Perfil e <span className="acc">configurações</span>
          </h1>
          <a href="#dados" className={missing.length ? 'falta' : undefined}>
            <i />
            Dados pessoais
          </a>
          <a href="#folyo">
            <i />
            Sua experiência na Folyo
          </a>
          <a href="#objetivo">
            <i />
            Objetivo pessoal
          </a>
          <a href="#config">
            <i />
            Configurações da conta
          </a>
        </nav>

        <div className="col">
          {missing.length > 0 && (
            <div className="lembra" role="status">
              <span>Complete seus dados pessoais: falta {missing.slice(0, -1).join(', ')} e {missing[missing.length - 1]}.</span>
              <button type="button" className="pill ink sm" onClick={() => focusField('p-tel')}>
                Completar agora
              </button>
            </div>
          )}

          <section id="dados" aria-labelledby="t-dados">
            <div className="sec-t">
              <h2 id="t-dados">Dados pessoais</h2>
              <span>Só você vê. Nada daqui aparece no portfólio.</span>
            </div>
            <div className="mesa">
              <div className="ficha">
                <div className="cab">
                  <b>folyo</b>
                  <span className="mono">FICHA PESSOAL</span>
                </div>
                <div className="cxs">
                  <div className="cx">
                    <label htmlFor="p-nome">Nome completo:</label>
                    <input
                      id="p-nome"
                      type="text"
                      maxLength={80}
                      autoComplete="name"
                      value={draft.name}
                      onChange={(e) => set('name', e.target.value.slice(0, 80))}
                      placeholder="Seu nome completo"
                      aria-invalid={!!errors.name}
                    />
                    {errors.name && (
                      <span className="err" role="alert">
                        {errors.name}
                      </span>
                    )}
                  </div>
                  <div className="cx">
                    <span className="lb">E-mail da conta:</span>
                    <span className="ro">{s.accountEmail}</span>
                    <small>É o e-mail que você usa para entrar.</small>
                  </div>
                  <div className={cxCls('phone')}>
                    <label htmlFor="p-tel">Telefone:</label>
                    <input
                      id="p-tel"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      maxLength={16}
                      value={draft.phone}
                      onChange={(e) => set('phone', formatPhoneBR(e.target.value))}
                      placeholder="(00) 00000-0000"
                      aria-invalid={!!errors.phone}
                    />
                    {!s.personal && !draft.phone && <span className="tag">FALTA</span>}
                    {errors.phone && (
                      <span className="err" role="alert">
                        {errors.phone}
                      </span>
                    )}
                  </div>
                  <div className={cxCls('birth')}>
                    <label htmlFor="p-nasc">Data de nascimento:</label>
                    <input
                      id="p-nasc"
                      type="date"
                      max={today}
                      min="1900-01-01"
                      value={draft.birth}
                      onChange={(e) => set('birth', e.target.value)}
                      aria-invalid={!!errors.birth}
                    />
                    {!s.personal && !draft.birth && <span className="tag">FALTA</span>}
                    {errors.birth && (
                      <span className="err" role="alert">
                        {errors.birth}
                      </span>
                    )}
                  </div>
                  <div className={cxCls('gender')}>
                    <label htmlFor="p-gen">Gênero:</label>
                    <select id="p-gen" value={draft.gender} onChange={(e) => set('gender', e.target.value as Gender | '')} aria-invalid={!!errors.gender}>
                      {!draft.gender && <option value="">Escolha…</option>}
                      {GENDERS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                    {!s.personal && !draft.gender && <span className="tag">FALTA</span>}
                    {errors.gender && (
                      <span className="err" role="alert">
                        {errors.gender}
                      </span>
                    )}
                    <small>O celular é para falarmos sobre a sua conta e as compras. Nunca aparece no portfólio nem no currículo.</small>
                  </div>
                </div>
                <div className="fw">
                  <div className="pola">
                    <span className="clip" aria-hidden="true" />
                    <div className="ph">
                      <span aria-hidden="true">{initial}</span>
                    </div>
                    <span className="leg">{first}</span>
                  </div>
                  <div className="fotoac">
                    <button type="button" className="pill sm" disabled aria-disabled="true">
                      Adicionar foto · em breve
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section id="folyo" aria-labelledby="t-folyo">
            <div className="sec-t">
              <h2 id="t-folyo">Sua experiência na Folyo</h2>
              <span>As respostas do primeiro acesso. Elas ajustam suas recomendações.</span>
            </div>
            <div className="mesa">
              <div className="ficha" style={{ gridTemplateColumns: '1fr' }}>
                <div className="cxs larga">
                  <div className="cx">
                    <span className="lb">Em que momento da vida você está:</span>
                    <div className="circ" role="group" aria-label="Momento da vida (escolha um)" id="p-mom" tabIndex={-1}>
                      {LIFE_STAGES.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          className="cb"
                          aria-pressed={draft.stage === o.id}
                          onClick={() => set('stage', o.id)}
                        >
                          {o.title}
                        </button>
                      ))}
                    </div>
                    {errors.stage && (
                      <span className="err" role="alert">
                        {errors.stage}
                      </span>
                    )}
                  </div>
                  <div className="cx">
                    <span className="lb">O que você procura na Folyo:</span>
                    <div className="circ" role="group" aria-label="O que você procura">
                      {wantOptions.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          className="cb multi"
                          aria-pressed={draft.wants.includes(o.id)}
                          onClick={() => toggleIn('wants', o.id, MAX_WANTS, 'opções')}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="cx">
                    <span className="lb">Habilidades e áreas que despertam seu interesse:</span>
                    <div className="circ" role="group" aria-label="Interesses">
                      {AREAS.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          className="cb multi"
                          aria-pressed={draft.areas.includes(o.id)}
                          onClick={() => toggleIn('areas', o.id, MAX_INTERESTS, 'interesses')}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section id="objetivo" aria-labelledby="t-obj">
            <div className="sec-t">
              <h2 id="t-obj">Objetivo pessoal</h2>
              <span>É o mesmo objetivo que aparece na sua página inicial.</span>
            </div>
            <div className="obj">
              <div className="cx">
                <label htmlFor="p-obj">Meu objetivo:</label>
                <input
                  id="p-obj"
                  type="text"
                  maxLength={GOAL_MAX}
                  value={draft.goal}
                  onChange={(e) => set('goal', e.target.value.slice(0, GOAL_MAX))}
                  placeholder="Ex.: conseguir meu primeiro emprego"
                />
              </div>
              <div className="cx">
                <label htmlFor="p-prazo">Até quando · em breve</label>
                <input id="p-prazo" type="month" disabled aria-disabled="true" />
              </div>
            </div>
            <div className="obj-ac">
              {saved.goal.trim() && (
                <button type="button" className="pill sm" onClick={() => set('goal', '')}>
                  Remover objetivo
                </button>
              )}
              <span className="d">
                {draft.goal.trim() ? 'Aparece no topo da sua página inicial.' : 'Sem objetivo definido. Você também pode criar um pela página inicial.'}
              </span>
            </div>
          </section>

          <section id="config" aria-labelledby="t-cfg">
            <div className="sec-t">
              <h2 id="t-cfg">Configurações da conta</h2>
            </div>
            <div className="cfg">
              <div className="cfg-g">
                <h3>Segurança da conta</h3>
                <div className="lin">
                  <div>
                    <b>E-mail</b>
                    <p>
                      {s.accountEmail}. Trocar o e-mail ainda não dá por aqui; se precisar, escreva para {supportEmail}.
                    </p>
                  </div>
                  <span className="chipst">Em breve</span>
                </div>
                <div className="lin">
                  <div>
                    <b>Senha</b>
                    <p>Escolha uma senha nova para entrar na Folyo.</p>
                  </div>
                  <Link className="pill sm" href="/redefinir-senha">
                    Trocar senha
                  </Link>
                </div>
              </div>

              <div className="cfg-g">
                <h3>Aparência</h3>
                <div className="lin">
                  <div>
                    <b>Tema</b>
                    <p>Vale para todas as páginas da plataforma e fica salvo neste navegador.</p>
                  </div>
                  <span className="seg" role="group" aria-label="Tema">
                    {(
                      [
                        ['claro', 'Claro'],
                        ['escuro', 'Escuro'],
                        ['auto', 'Automático'],
                      ] as const
                    ).map(([k, t]) => (
                      <button key={k} type="button" aria-pressed={choice === k} onClick={(e) => pickTheme(k, e)}>
                        {t}
                      </button>
                    ))}
                  </span>
                </div>
              </div>

              <div className="cfg-g">
                <h3>Privacidade e dados</h3>
                <div className="lin">
                  <div>
                    <b>O que fica público</b>
                    <p>Nada daqui é público. Só fica visível o que você publicar no seu perfil público, e você escolhe o que entra.</p>
                  </div>
                  <Link className="pill sm" href="/configuracoes?secao=privacidade">
                    Perfil público
                  </Link>
                </div>
                <div className="lin">
                  <div>
                    <b>Seu perfil público</b>
                    <p>Título, cidade e o texto sobre você que aparecem quando o seu perfil público está ligado.</p>
                  </div>
                  <Link className="pill sm" href="/perfil/publico">
                    Editar
                  </Link>
                </div>
                <div className="lin">
                  <div>
                    <b>Baixar uma cópia dos seus dados</b>
                    <p>Um arquivo (JSON) com tudo o que a Folyo guarda sobre a sua conta. Os PDFs que você enviou você baixa em Projetos e certificados.</p>
                  </div>
                  <button type="button" className="pill sm" onClick={download} disabled={exporting}>
                    {exporting ? 'Gerando…' : 'Baixar (JSON)'}
                  </button>
                </div>
                <div className="lin">
                  <div>
                    <b>Onde seus dados ficam</b>
                    <p>Na sua conta, no servidor da Folyo, com acesso só seu. Veja como usamos os seus dados e as regras da Folyo.</p>
                  </div>
                  <span className="acoes">
                    <Link className="pill sm" href="/privacidade" target="_blank">
                      Privacidade
                    </Link>
                    <Link className="pill sm" href="/termos" target="_blank">
                      Termos
                    </Link>
                  </span>
                </div>
              </div>

              <div className="cfg-g">
                <h3>Compras e preferências</h3>
                <div className="lin">
                  <div>
                    <b>Minhas compras</b>
                    <p>Pedidos, pagamentos e recibos dos cursos que você comprou.</p>
                  </div>
                  <Link className="pill sm" href="/configuracoes?secao=compras">
                    Ver compras
                  </Link>
                </div>
                <div className="lin">
                  <div>
                    <b>Notificações e aulas</b>
                    <p>Lembretes, novidades pelo WhatsApp e como as aulas tocam.</p>
                  </div>
                  <Link className="pill sm" href="/configuracoes?secao=notificacoes">
                    Ajustar
                  </Link>
                </div>
              </div>

              {s.role !== 'aluno' && (
                <div className="cfg-g">
                  <h3>Administração</h3>
                  <div className="lin">
                    <div>
                      <b>Painel administrativo</b>
                      <p>Cursos, preços, alunos e vendas. Pede a verificação em duas etapas da equipe.</p>
                    </div>
                    <Link className="pill sm" href="/admin">
                      Abrir painel
                    </Link>
                  </div>
                </div>
              )}

              <div className="cfg-g">
                <h3>Sessão</h3>
                <div className="lin">
                  <div>
                    <b>Sair da conta</b>
                    <p>Sai só deste aparelho. Seus dados continuam salvos para quando você voltar.</p>
                  </div>
                  <form action={signOutAction}>
                    <button type="submit" className="pill sm">
                      Sair
                    </button>
                  </form>
                </div>
                <div className="lin perigo">
                  <div>
                    <b>Excluir conta</b>
                    <p>Apaga sua conta e tudo o que está nela. Não dá para desfazer.</p>
                  </div>
                  <button type="button" className="pill sm perigo" onClick={() => setDelOpen(true)}>
                    Excluir conta
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {dirty && (
        <div className="barra" role="region" aria-label="Alterações não salvas">
          <span>Você tem alterações não salvas</span>
          <button type="button" className="pill sm cl" onClick={discard} disabled={saving}>
            Descartar
          </button>
          <button type="button" className="pill lima sm" onClick={save} disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      )}

      {delOpen && (
        <div className="ov" role="alertdialog" aria-modal="true" aria-labelledby="t-exc">
          <div className="bd" onClick={closeDel} />
          <div className="cxm" ref={delTrap}>
            <h2 id="t-exc">Excluir sua conta?</h2>
            <p>Isto apaga, sem volta:</p>
            <ul>
              <li>seu perfil, cadastro, objetivos, currículo e configurações;</li>
              <li>seu progresso, anotações, competências e tempo assistido;</li>
              <li>seus projetos, inclusive os PDFs enviados.</li>
            </ul>
            <p>
              Se quiser guardar algo, baixe uma cópia dos seus dados antes. Alguns registros de segurança podem ser mantidos pelo prazo da lei (veja a
              Política de Privacidade).
            </p>
            <form ref={formRef} noValidate onSubmit={(e) => (e.preventDefault(), confirmDelete())}>
              <label htmlFor="exc-in" style={{ fontWeight: 700, fontSize: 14, display: 'block', marginTop: 12 }}>
                Para confirmar, digite {DELETE_ACCOUNT_WORD}
              </label>
              <input
                id="exc-in"
                className="in"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={40}
                value={word}
                onChange={(e) => setWord(e.target.value)}
              />
              <label htmlFor="exc-senha" style={{ fontWeight: 700, fontSize: 14, display: 'block' }}>
                Sua senha atual
              </label>
              <input
                id="exc-senha"
                className="in"
                type="password"
                autoComplete="current-password"
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ letterSpacing: 0 }}
              />
              <Captcha action="excluir-conta" resetSignal={attempt} onReady={(ready) => setCaptchaReady(ready || !captchaEnabled)} />
              {delError && (
                <p className="err" role="alert">
                  {delError}
                </p>
              )}
              <div className="rodape">
                <button type="button" className="pill" onClick={closeDel} disabled={deleting}>
                  Cancelar
                </button>
                <button type="submit" className="pill perigo" aria-disabled={!canDelete}>
                  {deleting ? 'Excluindo…' : 'Excluir minha conta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
