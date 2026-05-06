export function formatConfigContent(format, rawContent, parsedContent) {
  const normalizedFormat = String(format ?? '').toLowerCase();

  if (normalizedFormat === 'json') {
    const parsedRaw = parseJson(rawContent);
    if (parsedRaw.ok) {
      return JSON.stringify(parsedRaw.value, null, 2);
    }

    if (parsedContent !== undefined && parsedContent !== null) {
      return JSON.stringify(parsedContent, null, 2);
    }
  }

  return rawContent ?? formatParsedContent(parsedContent);
}

export function formatParsedContent(parsedContent) {
  if (parsedContent === undefined || parsedContent === null) {
    return '';
  }

  return JSON.stringify(parsedContent, null, 2);
}

function parseJson(rawContent) {
  if (!rawContent || typeof rawContent !== 'string') {
    return { ok: false, value: null };
  }

  try {
    return { ok: true, value: JSON.parse(rawContent) };
  } catch {
    return { ok: false, value: null };
  }
}
