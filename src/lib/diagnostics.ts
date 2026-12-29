export function recordFailure(operation: 'save' | 'import' | 'assistant') {
  try {
    const key = 'failed-' + operation;
    localStorage.setItem(key, String(Number(localStorage.getItem(key)) + 1));
  } catch {
    // Storage restrictions must not interrupt recovery.
  }
}
