/**
 * Sites that show the box-size widget.
 *
 * Add a hostname here. No https:// and no path.
 *   "ship4.shipstation.com"
 *
 * A *.shipstation.com host starts working after you reload the extension
 * and refresh the page. For a different domain, also add
 * "*://that.host/*" to matches and host_permissions in
 * chrome/manifest.json and firefox/manifest.json.
 */
export const SITES = [
  "ship4.shipstation.com",
];

export function hostMatches(hostname, rules) {
  const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
  return rules.some((entry) => {
    const rule = String(entry || "").toLowerCase().trim();
    if (!rule) return false;
    if (rule.startsWith("*.")) {
      const base = rule.slice(2);
      return host === base || host.endsWith(`.${base}`);
    }
    return host === rule;
  });
}

export function hostAllowed(hostname) {
  return hostMatches(hostname, SITES);
}
