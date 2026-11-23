import type { FastifyInstance } from 'fastify'
import { AppError } from '../../lib/app-error.js'
import { hashPassword, verifyPassword } from '../../lib/hash.js'
import * as repository from './users.repository.js'
import type {
  CreateUserInput,
  LoginInput,
  UpdateUserInput,
} from './users.schema.js'

export async function login(app: FastifyInstance, data: LoginInput) {
  const user = await repository.findUserByEmail(data.email)
  const valid = user && (await verifyPassword(data.password, user.password))
  if (!user || !valid) throw new AppError(401, 'Email ou senha inválidos')

  const token = app.jwt.sign(
    { sub: user.id, typ: 'access' },
    { expiresIn: '7d' },
  )
  return { token }
}

export async function getUserById(id: string) {
  const user = await repository.findUserById(id)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}

export async function createUser(data: CreateUserInput) {
  const existing = await repository.findUserByEmail(data.email)
  if (existing) throw new AppError(409, 'Email já cadastrado')

  const password = await hashPassword(data.password)
  return repository.createUser({ ...data, password })
}

export async function updateUser(id: string, data: UpdateUserInput) {
  if (data.email) {
    const existing = await repository.findUserByEmail(data.email)
    if (existing && existing.id !== id) {
      throw new AppError(409, 'Email já cadastrado')
    }
  }

  const update: { name?: string; email?: string; password?: string } = {}
  if (data.name) update.name = data.name
  if (data.email) update.email = data.email

  if (data.currentPassword && data.newPassword) {
    const current = await getUserById(id)
    const valid = await verifyPassword(data.currentPassword, current.password)
    if (!valid) throw new AppError(401, 'Senha atual incorreta')
    update.password = await hashPassword(data.newPassword)
  }

  const user = await repository.updateUser(id, update)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}

export async function deleteUser(id: string) {
  const user = await repository.deleteUser(id)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}
