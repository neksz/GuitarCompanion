/** Lets the browser free an opened file. Ignores anything that is not a blob URL. */
export const releaseBlobUrl = (data: unknown): void => {
  if (typeof data === 'string' && data.startsWith('blob:')) URL.revokeObjectURL(data)
}
