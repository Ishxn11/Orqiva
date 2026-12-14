import dns from "dns/promises";
import net from "net";

function ipv4ToInt(ip) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
        return null;
    }
    return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function inCidr(ipInt, baseIp, prefixLen) {
    const baseInt = ipv4ToInt(baseIp);
    const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
    return (ipInt & mask) === (baseInt & mask);
}

const BLOCKED_IPV4_CIDRS = [
    ["0.0.0.0", 8],         // Current network
    ["10.0.0.0", 8],        // RFC 1918 private
    ["100.64.0.0", 10],     // CGNAT / internal cloud
    ["127.0.0.0", 8],       // Loopback
    ["169.254.0.0", 16],    // Link-local & AWS/GCP/Azure metadata
    ["172.16.0.0", 12],     // RFC 1918 private
    ["192.0.0.0", 24],      // IETF protocol assignments
    ["192.0.2.0", 24],      // TEST-NET-1
    ["192.168.0.0", 16],    // RFC 1918 private
    ["198.18.0.0", 15],     // Benchmarking
    ["198.51.100.0", 24],   // TEST-NET-2
    ["203.0.113.0", 24],    // TEST-NET-3
    ["224.0.0.0", 4],       // Multicast
    ["240.0.0.0", 4]        // Reserved / broadcast
];

export function isBlockedIPv4(ip) {
    const ipInt = ipv4ToInt(ip);
    if (ipInt === null) return true;
    return BLOCKED_IPV4_CIDRS.some(([base, prefix]) => inCidr(ipInt, base, prefix));
}

export function isBlockedIPv6(rawIp) {
    const ip = rawIp.toLowerCase().split("%")[0];

    if (ip === "::" || ip === "::1") return true;

    // IPv4-mapped IPv6 dotted form: ::ffff:127.0.0.1
    if (ip.startsWith("::ffff:") && ip.includes(".")) {
        return isBlockedIPv4(ip.slice(7));
    }

    // IPv4-mapped IPv6 hex form: ::ffff:7f00:1
    if (ip.startsWith("::ffff:")) {
        const hexParts = ip.slice(7).split(":");
        if (hexParts.length === 2) {
            const hi = parseInt(hexParts[0], 16);
            const lo = parseInt(hexParts[1], 16);
            if (Number.isInteger(hi) && Number.isInteger(lo)) {
                const dotted = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
                return isBlockedIPv4(dotted);
            }
        }
        return true;
    }

    // Unique local (fc00::/7), link-local (fe80::/10), multicast (ff00::/8)
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true;
    if (/^fe[89ab]/.test(ip)) return true;
    if (ip.startsWith("ff")) return true;

    return false;
}

export function isBlockedIp(ip) {
    const version = net.isIP(ip);
    if (version === 4) return isBlockedIPv4(ip);
    if (version === 6) return isBlockedIPv6(ip);
    return true;
}

/**
 * Validates URL syntax, protocol, and all resolved DNS A/AAAA addresses.
 * Throws if the URL targets any private, loopback, or cloud-metadata address.
 */
export async function assertSafeUrl(urlString) {
    let parsed;
    try {
        parsed = new URL(urlString);
    } catch {
        throw new Error("Invalid URL format.");
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error(`Blocked URL protocol: ${parsed.protocol}`);
    }

    const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost")) {
        throw new Error("Outbound requests to localhost are blocked.");
    }

    // If hostname is already an IP literal, check directly
    if (net.isIP(hostname)) {
        if (isBlockedIp(hostname)) {
            throw new Error(`Outbound request to blocked private IP (${hostname}) rejected.`);
        }
        return parsed;
    }

    // Resolve all DNS A/AAAA records to prevent DNS-based SSRF bypasses
    let records;
    try {
        records = await dns.lookup(hostname, { all: true, verbatim: true });
    } catch {
        throw new Error(`Could not resolve hostname: ${hostname}`);
    }

    if (!records || records.length === 0) {
        throw new Error(`Hostname resolved to no IP addresses: ${hostname}`);
    }

    for (const record of records) {
        if (isBlockedIp(record.address)) {
            throw new Error(
                `Outbound request blocked: "${hostname}" resolved to private/restricted IP (${record.address}).`
            );
        }
    }

    return parsed;
}

/**
 * SSRF-safe fetch wrapper that re-validates every HTTP redirect target.
 */
export async function safeFetch(urlString, options = {}, { maxRedirects = 3 } = {}) {
    let currentUrl = urlString;

    for (let hop = 0; hop <= maxRedirects; hop += 1) {
        await assertSafeUrl(currentUrl);

        const response = await fetch(currentUrl, {
            ...options,
            redirect: "manual"
        });

        const isRedirect =
            response.status >= 300 &&
            response.status < 400 &&
            response.headers.get("location");

        if (!isRedirect) {
            return response;
        }

        if (hop === maxRedirects) {
            throw new Error("Too many HTTP redirects.");
        }

        currentUrl = new URL(response.headers.get("location"), currentUrl).toString();
    }

    throw new Error("Request failed after redirects.");
}