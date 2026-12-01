/*
 * Quem entra por um link de compartilhamento (T12) não tem conta: é um
 * convidado. Para a presença, o navegador inventa um id (o mesmo nesta aba,
 * até fechá-la: a cor não muda ao recarregar) e lembra o apelido escolhido.
 * Nada disso vai para o servidor além do awareness do Yjs.
 */

const ID_KEY = 'collab-notes:guest-id'
const NICKNAME_KEY = 'collab-notes:guest-nickname'

/** "Convidado" é uma etiqueta ao lado do apelido, nunca o nome (brief). */
export const GUEST_LABEL = 'Convidado'

/** O nome que os outros veem: "Ana · Convidado", ou só "Convidado". */
export const guestName = (nickname: string) =>
  nickname ? `${nickname} · ${GUEST_LABEL}` : GUEST_LABEL

export function guestId() {
  try {
    const saved = sessionStorage.getItem(ID_KEY)
    if (saved) return saved
    const id = `guest:${crypto.randomUUID()}`
    sessionStorage.setItem(ID_KEY, id)
    return id
  } catch {
    // Storage bloqueado: um id só desta carga da página
    return `guest:${crypto.randomUUID()}`
  }
}

export function savedNickname() {
  try {
    return localStorage.getItem(NICKNAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveNickname(nickname: string) {
  try {
    if (nickname) localStorage.setItem(NICKNAME_KEY, nickname)
    else localStorage.removeItem(NICKNAME_KEY)
  } catch {}
}
