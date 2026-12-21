// Keep the full URL byte-for-byte as Chrome supplies it. Parse only to validate
// and derive alternatives; URL.href would normalize the original unnecessarily.
export function getUrlViews(raw) {
  let parsed;
  try { parsed = new URL(raw); } catch { throw new Error('Open an HTTP or HTTPS webpage, then try again.'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('This page cannot be shared. Open an HTTP or HTTPS webpage, then try again.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('This URL contains embedded credentials. Remove them from the address before sharing.');
  }
  const hashIndex = raw.indexOf('#');
  const queryIndex = raw.indexOf('?');
  const hasQuery = queryIndex !== -1 && (hashIndex === -1 || queryIndex < hashIndex) && parsed.searchParams.size > 0;
  return {
    full: raw,
    partial: hasQuery ? raw.slice(0, queryIndex) + (hashIndex === -1 ? '' : raw.slice(hashIndex)) : null,
    base: `${parsed.origin}/`,
    hostname: parsed.host,
    local: parsed.hostname === 'localhost' || parsed.hostname.endsWith('.localhost') || parsed.hostname.endsWith('.local') || parsed.hostname === '[::1]' || /^127\./.test(parsed.hostname) || /^10\./.test(parsed.hostname) || /^192\.168\./.test(parsed.hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(parsed.hostname)
  };
}
