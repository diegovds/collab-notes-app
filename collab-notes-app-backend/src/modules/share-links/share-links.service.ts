import type { FastifyInstance } from 'fastify'
import { assertPageRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import { generateToken, hashToken } from '../../lib/token.js'
import { findPageStatus } from '../collab/collab.persistence.js'
import { signTicket, TICKET_TTL_SECONDS } from '../collab/collab.service.js'
import * as docManager from '../collab/doc-manager.js'
import { SHARE_SUBJECT_PREFIX } from '../collab/shared-doc.js'
import * as pagesRepository from '../pages/pages.repository.js'
import * as repository from './share-links.repository.js'
import type { CreateShareLinkInput } from './share-links.schema.js'

const INVALID_LINK_MESSAGE = 'Link inválido ou expirado'

type ShareLink = NonNullable<Awaited<ReturnType<typeof repository.findById>>>

export const shareSubject = (linkId: string) =>
  `${SHARE_SUBJECT_PREFIX}${linkId}`

function isExpired(link: ShareLink, now = new Date()) {
  return link.expiresAt !== null && link.expiresAt <= now
}

export async function create(
  userId: string,
  pageId: string,
  data: CreateShareLinkInput,
) {
  await assertPageRole(pageId, userId, 'editor')

  const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null
  if (expiresAt && expiresAt <= new Date()) {
    throw new AppError(400, 'A data de expiração precisa estar no futuro')
  }

  // Só o hash vai para o banco; o token puro é devolvido uma única vez
  const token = generateToken()
  const link = await repository.create({
    pageId,
    tokenHash: hashToken(token),
    role: data.role,
    expiresAt,
    createdBy: userId,
  })
  return { ...link, token }
}

/** Fora do documento: sem listagem não há como achar o id para revogar. */
export async function list(userId: string, pageId: string) {
  await assertPageRole(pageId, userId, 'editor')
  return repository.listByPage(pageId)
}

export async function remove(userId: string, id: string) {
  const link = await repository.findById(id)
  if (!link) throw new AppError(404, 'Link não encontrado')
  await assertPageRole(link.pageId, userId, 'editor')

  await repository.remove(id)
  // Fora do documento: quem entrou pelo link sai na hora (4403: não reconectar)
  await docManager.disconnectUser(
    shareSubject(id),
    [link.pageId],
    4403,
    'forbidden',
  )
}

/**
 * Rota pública: troca o token do link por um ticket do collab.
 * Link inexistente, expirado ou de página na lixeira respondem igual (404),
 * para não revelar qual é o caso.
 */
export async function issueTicket(app: FastifyInstance, token: string) {
  const link = await findUsableByToken(token)
  if (!link) throw new AppError(404, INVALID_LINK_MESSAGE)
  // Fora do documento: quem abre pelo link não pode chamar GET /pages/:id
  // (exige login), então título e ícone vêm aqui
  const page = await pagesRepository.findById(link.pageId)
  if (!page) throw new AppError(404, INVALID_LINK_MESSAGE)

  const ticket = signTicket(app, shareSubject(link.id), link.pageId, link.role)
  return {
    ticket,
    expiresIn: TICKET_TTL_SECONDS,
    pageId: link.pageId,
    role: link.role,
    title: page.title,
    icon: page.icon,
  }
}

async function findUsableByToken(token: string) {
  const link = await repository.findByTokenHash(hashToken(token))
  if (!link || isExpired(link)) return null
  return (await isPageAvailable(link.pageId)) ? link : null
}

// Fora do documento: página na lixeira não abre por link público
async function isPageAvailable(pageId: string) {
  const status = await findPageStatus(pageId)
  return status !== null && !status.archived
}

/**
 * Usado pelo WebSocket ao conectar: o link ainda existe, não expirou, é da
 * mesma página e a página não está na lixeira? Devolve o papel do link e
 * quando ele expira (a conexão cai nessa hora).
 */
export async function currentAccess(linkId: string, pageId: string) {
  const link = await repository.findById(linkId)
  if (!link || link.pageId !== pageId || isExpired(link)) return null
  if (!(await isPageAvailable(pageId))) return null
  return { role: link.role, expiresAt: link.expiresAt }
}
