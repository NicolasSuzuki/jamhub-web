type FileSharing = Partial<Pick<Navigator, 'share' | 'canShare'>>;

export async function shareBackup(api: FileSharing, blob: Blob, filename: string) {
  try {
    if (!api.share || !api.canShare || typeof File === 'undefined') return 'unsupported';
    const data = {files: [new File([blob], filename, {type: blob.type})]};
    if (!api.canShare(data)) return 'unsupported';
    await api.share(data);
    return 'shared';
  } catch (error) {
    return error instanceof Error && error.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
