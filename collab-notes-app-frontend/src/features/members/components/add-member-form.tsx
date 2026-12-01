'use client'

import { useId } from 'react'
import { useAddMemberForm } from '../hooks/use-add-member-form'
import { RoleSelect } from './role-select'

/**
 * "Adicionar membro" (T14, só owner; handoff 3l, 3m e 3n): email, papel
 * (padrão Leitor) e Adicionar. Só entra quem já tem conta, e entra na hora:
 * os erros (sem conta, já é membro) aparecem no lugar da orientação.
 */
export function AddMemberForm({ workspaceId }: { workspaceId: string }) {
  const { register, role, setRole, error, onSubmit, isSubmitting } =
    useAddMemberForm(workspaceId)
  const titleId = useId()
  const messageId = useId()

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-labelledby={titleId}
      className="bg-surface border-line flex flex-col gap-2.5 rounded-xl border p-3.5 md:rounded-[10px] md:p-4.5"
    >
      <h2
        id={titleId}
        className="m-0 text-[14.5px] font-semibold md:text-sm/[normal]"
      >
        Adicionar membro
      </h2>

      <div className="flex flex-col gap-2 md:flex-row">
        <input
          type="email"
          autoComplete="off"
          placeholder="email@empresa.com"
          aria-labelledby={titleId}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          readOnly={isSubmitting}
          {...register('email')}
          className={[
            'bg-bg text-fg placeholder:text-fg3 h-11 min-w-0 rounded-lg border px-3 text-[15px] outline-none md:h-9 md:flex-1 md:rounded-[7px] md:text-sm',
            error ? 'border-danger' : 'border-line focus:border-accent',
          ].join(' ')}
        />
        <div className="flex gap-2">
          <RoleSelect
            variant="form"
            aria-label="Papel"
            className="flex-1 md:flex-none"
            value={role}
            onChange={setRole}
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-accent text-accent-fg h-11 flex-1 cursor-pointer rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 md:h-9 md:flex-none md:rounded-[7px] md:text-[13px]"
          >
            Adicionar
          </button>
        </div>
      </div>

      <p
        id={messageId}
        className={`m-0 text-[12.5px] leading-normal ${error ? 'text-danger' : 'text-fg3'}`}
      >
        {error ?? (
          <>
            Só é possível adicionar quem já tem conta.
            <span className="max-md:hidden"> A pessoa entra na hora.</span>
          </>
        )}
      </p>
    </form>
  )
}
