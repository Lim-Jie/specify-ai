import { BlockList, isIP } from "net";

const PRIVATE_ADDRESSES = new BlockList();
PRIVATE_ADDRESSES.addSubnet("0.0.0.0", 8, "ipv4");
PRIVATE_ADDRESSES.addSubnet("10.0.0.0", 8, "ipv4");
PRIVATE_ADDRESSES.addSubnet("100.64.0.0", 10, "ipv4");
PRIVATE_ADDRESSES.addSubnet("127.0.0.0", 8, "ipv4");
PRIVATE_ADDRESSES.addSubnet("169.254.0.0", 16, "ipv4");
PRIVATE_ADDRESSES.addSubnet("172.16.0.0", 12, "ipv4");
PRIVATE_ADDRESSES.addSubnet("192.168.0.0", 16, "ipv4");
PRIVATE_ADDRESSES.addAddress("::", "ipv6");
PRIVATE_ADDRESSES.addAddress("::1", "ipv6");
PRIVATE_ADDRESSES.addSubnet("fc00::", 7, "ipv6");
PRIVATE_ADDRESSES.addSubnet("fe80::", 10, "ipv6");

const PRIVATE_SUFFIXES = [".localhost", ".local", ".internal", ".lan"];

/**
 * Whether GitHub could deliver a webhook to this address, judged by the address
 * alone: a public name may still sit behind a firewall.
 */
export function isReachableByGitHub(baseUrl: string): boolean {
  // URL writes an IPv6 address in brackets.
  const hostname = new URL(baseUrl).hostname.replace(/^\[|\]$/g, "");
  const version = isIP(hostname);

  if (version) {
    return !PRIVATE_ADDRESSES.check(hostname, version === 6 ? "ipv6" : "ipv4");
  }
  return (
    hostname.includes(".") &&
    !PRIVATE_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  );
}
