export function newId(): string {
  return crypto.randomUUID()
}

export function newOperationId(): string {
  return newId()
}
