import { ApiError } from '@/api/http'

export const CONNECTION_ERROR =
  'Não foi possível conectar. Verifique a internet e tente de novo.'

/**
 * O texto a mostrar para um erro de requisição: a `message` da API (em
 * português) ou, se nem chegou resposta, o aviso de conexão.
 */
export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : CONNECTION_ERROR
}
