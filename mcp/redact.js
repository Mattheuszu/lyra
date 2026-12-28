'use strict';
// Removes personal details from a check result before it leaves the PC.
// Best effort: it knows the patterns below, not every possible secret.
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

// Names that say nothing about a person, and that would damage normal text if replaced.
const GENERIC = new Set(['user', 'users', 'admin', 'administrator', 'owner', 'guest', 'public', 'default',
  'default user', 'all users', 'defaultuser0', 'system', 'windows', 'home', 'desktop', 'laptop', 'computer', 'pc', 'localhost']);

function word(name) {
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])`, 'giu');
}

function hideIPv6(whole, address) {
  const end = address.endsWith(':') && !address.endsWith('::') ? ':' : ''; // "fe80::1: no answer"
  const bare = end ? address.slice(0, -1) : address;
  return bare !== '::' && bare !== '::1' && net.isIPv6(bare) ? '[ip address]' + end : whole;
}

function createRedactor({ users = [], hosts = [] } = {}) {
  const rules = [
    // Profile folders. The name can contain spaces, so read up to the next backslash first.
    [/([a-z]:[\\/]+Users[\\/]+)(?!(?:Public|Default|All Users|Default User)(?:[\\/]|$))[^\\/:*?"<>|\r\n]+(?=[\\/])/gi, '$1[user]'],
    [/([a-z]:[\\/]+Users[\\/]+)(?!(?:Public|Default|All Users|Default User|\[user\])\b|\[user\])[^\\/:*?"<>|\s]+/gi, '$1[user]'],
    // Local and domain accounts, and Microsoft Entra accounts. Also when the end is missing.
    [/\bS-1-(?:5-21|12-1)-\d[\d-]*/g, '[account id]'],
    [/[^\s@"'<>()\[\]]+@[^\s@"'<>()\[\]]+\.[a-z]{2,}/gi, '[email]'],
    [/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, '[mac address]'],
    // Private, carrier and link-local ranges only: other dotted numbers are usually driver versions. Before IPv6, for ::ffff:192.168.0.5.
    [/(?<![\d.])(?:10\.\d{1,3}|192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?![\d.]*\d)/g, '[local ip]'],
    // Anything with two colons can be an IPv6 address. Node decides, so times such as 10:15:42 stay.
    [/(?<![\w:.])([0-9a-f]*:[0-9a-f]*:[0-9a-f:]*)(?:%\w+)?(?![\w:]|\.\d)/gi, hideIPv6],
    [/(?<![\w:\\])\\\\(?![.?\\])[^\\/\s"'<>|:,;()[\]]+/g, '\\\\[server]'],
  ];
  const names = (list, label) => {
    // Longest first, so that a short name does not break a longer one that contains it.
    for (const name of [...new Set(list.filter(Boolean).map((n) => n.trim()))].sort((a, b) => b.length - a.length)) {
      if (name.length >= 3 && !GENERIC.has(name.toLowerCase())) rules.push([word(name), label]);
    }
  };
  names(users, '[user]');
  names(hosts, '[this pc]');
  // Another account on this PC: PCNAME\name.
  rules.push([/\[this pc\]\\(?!\[user\])[^\\/\s"'<>|:,;()[\]]+/g, '[this pc]\\[user]']);
  return (text) => rules.reduce((out, [pattern, to]) => out.replace(pattern, to), String(text));
}

function forThisPc() {
  let account = '';
  try { account = os.userInfo().username; } catch { /* no account name available */ }
  // Every account that has a profile folder here, not only the one that runs the server.
  const home = os.homedir();
  let profiles = [];
  try { profiles = fs.readdirSync(path.dirname(home), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { /* not readable */ }
  return createRedactor({ users: [account, process.env.USERNAME, path.basename(home), ...profiles], hosts: [os.hostname(), process.env.COMPUTERNAME] });
}

module.exports = { createRedactor, forThisPc };
