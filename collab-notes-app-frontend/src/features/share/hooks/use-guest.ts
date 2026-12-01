import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { presenceHue } from '@/components/presence'
import { guestId, guestName, savedNickname, saveNickname } from '../guest'

// O brief não limita o apelido; 40 cabe no rótulo do cursor e no topo
export const NICKNAME_MAX = 40

const nicknameSchema = z.object({
  nickname: z
    .string()
    .trim()
    .max(NICKNAME_MAX, `O apelido pode ter até ${NICKNAME_MAX} caracteres`),
})

type NicknameValues = z.infer<typeof nicknameSchema>

/**
 * O convidado desta aba (T12): id e cor fixos, e o apelido que aparece na
 * presença ("Ana · Convidado"; sem apelido, só "Convidado"). O apelido se
 * escolhe num formulário (React Hook Form) e fica lembrado neste navegador.
 */
export function useGuest() {
  // A tela só monta no navegador (ClientOnly): ler o storage aqui é seguro
  const [id] = useState(guestId)
  const [nickname, setNickname] = useState(savedNickname)
  const [editing, setEditing] = useState(false)

  const form = useForm<NicknameValues>({
    resolver: zodResolver(nicknameSchema),
    mode: 'onSubmit',
    defaultValues: { nickname },
  })

  const onSubmit = form.handleSubmit(({ nickname: value }) => {
    saveNickname(value)
    setNickname(value)
    setEditing(false)
  })

  return {
    /** O que o editor anuncia no awareness */
    user: { id, name: guestName(nickname), hue: presenceHue(id) },
    nickname,
    editing,
    startEditing: () => {
      form.reset({ nickname })
      setEditing(true)
    },
    cancelEditing: () => setEditing(false),
    form: {
      register: form.register,
      /** O apelido sendo digitado, para a prévia "Os outros veem" */
      draft: form.watch('nickname'),
      error: form.formState.errors.nickname?.message,
      onSubmit,
    },
  }
}

export type Guest = ReturnType<typeof useGuest>
