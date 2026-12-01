/** Read the JSON a Claude Code hook receives on stdin: the payload, or {} when it holds no JSON object. */
export function readHookInput(text) {
  try {
    const payload = JSON.parse(text || '{}');
    return payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  } catch (error) {
    if (error instanceof SyntaxError) return {};
    throw error;
  }
}
