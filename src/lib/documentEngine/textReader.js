export async function readTextFile(file) {
  const text = await file.text();
  return {
    text: text || '',
    pages: null,
    warnings: text ? [] : ['Text file appears empty.'],
  };
}
