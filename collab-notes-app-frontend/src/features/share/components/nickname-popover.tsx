'use client'

import { type RefObject, useMemo, useRef } from 'react'
import { PresenceAvatar } from '@/components/presence'
import { Button } from '@/components/ui/button'
import { useDismiss } from '@/hooks/use-dismiss'
import { GUEST_LABEL } from '../guest'
import { type Guest, NICKNAME_MAX } from '../hooks/use-guest'

/**
 * "Como você quer aparecer?" (T12, handoff 5k e 6n): o apelido do
 * convidado e a prévia de como os outros o veem ("Ana · Convidado"). Sem
 * apelido, aparece só "Convidado".
 */
export function NicknamePopover({
  guest,
  triggerRef,
}: {
  guest: Guest
  /** O botão que abre: clicar nele não conta como "fora" */
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const ref = useRef<HTMLFormElement>(null)
  const refs = useMemo(() => [ref, triggerRef], [triggerRef])
  useDismiss(refs, guest.editing, guest.cancelEditing)
  const { form } = guest
  const draft = form.draft.trim()

  return (
    <form
      ref={ref}
      noValidate
      onSubmit={form.onSubmit}
      aria-label="Apelido"
      className="bg-surface border-line absolute top-full right-4 left-4 z-30 mt-1 flex flex-col gap-3 rounded-xl border p-4.5 shadow-[0_18px_44px_rgba(0,0,0,.2)] md:left-auto md:w-84"
    >
      <label htmlFor="guest-nickname" className="text-[15px] font-semibold">
        Como você quer aparecer?
      </label>
      <input
        id="guest-nickname"
        // biome-ignore lint/a11y/noAutofocus: abriu para isso: digitar o apelido
        autoFocus
        maxLength={NICKNAME_MAX}
        placeholder="Seu apelido"
        autoComplete="nickname"
        aria-invalid={form.error ? true : undefined}
        {...form.register('nickname')}
        className={`bg-bg text-fg placeholder:text-fg3 h-11 rounded-lg border px-3 text-[14.5px] outline-none md:h-10 ${form.error ? 'border-danger' : 'border-line focus:border-accent'}`}
      />
      {form.error && (
        <span className="text-danger -mt-1 text-[12.5px]">{form.error}</span>
      )}
      <div className="text-fg2 flex items-center gap-2 text-[13px]">
        Os outros veem:
        <span className="text-fg flex min-w-0 items-center gap-1.5">
          <PresenceAvatar
            name={draft || GUEST_LABEL}
            hue={guest.user.hue}
            size={24}
            ring={false}
          />
          {draft && <span className="truncate">{draft}</span>}
          <span className="text-fg3 shrink-0 font-mono text-[10.5px]">
            {draft ? `· ${GUEST_LABEL}` : GUEST_LABEL}
          </span>
        </span>
      </div>
      <span className="text-fg3 text-[12.5px] leading-normal">
        Sem apelido, você aparece só como Convidado.
      </span>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" className="px-3" onClick={guest.cancelEditing}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}
