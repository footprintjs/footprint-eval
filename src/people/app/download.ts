/** Puts a file into the person's downloads. Nothing is sent anywhere. */
export function download(name: string, content: unknown): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([`${JSON.stringify(content, null, 1)}\n`], { type: 'application/json' }));
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}
