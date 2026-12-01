import { describe, expect, it } from 'vitest'
import {
  ASK_OWNER_REASON,
  firstName,
  LAST_OWNER_REASON,
  type Member,
  memberRowRules,
  memberSince,
} from './member-rules'

const member = (userId: string, role: Member['role']): Member => ({
  userId,
  role,
  name: 'Ana Ribeiro',
  email: `${userId}@example.com`,
  createdAt: '2025-03-10T12:00:00.000Z',
})

describe('memberRowRules', () => {
  it('lets an owner change the role of and remove another member', () => {
    const rules = memberRowRules(member('bruno', 'editor'), {
      isOwner: true,
      meId: 'ana',
      ownerCount: 1,
    })
    expect(rules).toEqual({ role: 'select', action: { kind: 'remove' } })
  })

  it('locks the last owner on their own row, with the reason', () => {
    const rules = memberRowRules(member('ana', 'owner'), {
      isOwner: true,
      meId: 'ana',
      ownerCount: 1,
    })
    expect(rules).toEqual({
      role: 'locked',
      action: { kind: 'leave', disabledReason: LAST_OWNER_REASON },
    })
  })

  it('lets an owner leave when there is another owner', () => {
    const rules = memberRowRules(member('ana', 'owner'), {
      isOwner: true,
      meId: 'ana',
      ownerCount: 2,
    })
    expect(rules.role).toBe('select')
    expect(rules.action).toEqual({ kind: 'leave', disabledReason: undefined })
  })

  it('shows editors and viewers the roles as text, with no action on others', () => {
    const rules = memberRowRules(member('bruno', 'owner'), {
      isOwner: false,
      meId: 'ana',
      ownerCount: 1,
    })
    expect(rules).toEqual({ role: 'text', action: null })
  })

  it('shows a disabled leave on their own row, asking an owner', () => {
    const rules = memberRowRules(member('ana', 'editor'), {
      isOwner: false,
      meId: 'ana',
      ownerCount: 1,
    })
    expect(rules.action).toEqual({
      kind: 'leave',
      disabledReason: ASK_OWNER_REASON,
    })
  })
})

describe('memberSince', () => {
  it('formats month and year in Portuguese', () => {
    expect(memberSince('2025-03-10T12:00:00.000Z')).toBe('mar 2025')
  })
})

describe('firstName', () => {
  it('takes the first word and ignores extra spaces', () => {
    expect(firstName('  Rafael   Lima ')).toBe('Rafael')
  })
})
