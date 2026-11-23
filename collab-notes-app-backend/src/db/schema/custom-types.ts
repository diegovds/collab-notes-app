import { customType } from 'drizzle-orm/pg-core'

// Updates do Yjs são Uint8Array. O driver pg só envia como binário
// quando recebe um Buffer, então a conversão é feita aqui.
export const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType() {
    return 'bytea'
  },
  toDriver(value) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  },
  fromDriver(value) {
    return value // Buffer já é um Uint8Array
  },
})
