'use client'

import { useState } from 'react'
import { TextField, type TextFieldProps } from './text-field'

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>

/** Campo de senha com Mostrar/Ocultar dentro do campo (T1, T2, T16). */
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          disabled={props.disabled}
          className="text-fg2 hover:bg-hover h-8 cursor-pointer rounded-md px-2.5 text-[13px] font-medium disabled:cursor-not-allowed"
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      }
    />
  )
}
