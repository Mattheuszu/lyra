'use strict';
// Run: node --test mcp/test.js
// Starts the real server and reads this PC. Results are checked, not printed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRedactor } = require('./redact.js');

const VERSION = '2026-07-28';
const meta = (version = VERSION) => ({ 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {} });

function start(env = process.env) {
  const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env, stdio: ['pipe', 'pipe', 'pipe'] });
  const waiting = new Map(); const seen = []; let rest = ''; let next = 1;
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    const lines = (rest + chunk).split('\n'); rest = lines.pop();
    for (const line of lines) { const m = JSON.parse(line); seen.push(m); waiting.get(m.id)?.(m); }
  });
  const raw = (text) => child.stdin.write(text + '\n');
  const ask = (method, params, id = next++) => new Promise((resolve) => { waiting.set(id, resolve); raw(JSON.stringify({ jsonrpc: '2.0', id, method, params })); });
  const call = (name, args) => ask('tools/call', { name, arguments: args, _meta: meta() });
  const stop = () => new Promise((resolve) => { child.on('exit', resolve); child.stdin.end(); });
  return { ask, call, raw, seen, stop };
}

test('redactor removes personal details', () => {
  const clean = createRedactor({ users: ['Kim Berg', 'kimb'], hosts: ['KIMS-RIG'] });
  const cases = {
    'C:\\Users\\Kim Berg\\AppData\\x.exe': 'C:\\Users\\[user]\\AppData\\x.exe',
    'c:/users/other/file': 'c:/users/[user]/file',
    'C:\\Users\\someone': 'C:\\Users\\[user]',
    'C:\\Users\\Public\\Desktop': 'C:\\Users\\Public\\Desktop',
    'account KIMS-RIG\\kimb failed': 'account [this pc]\\[user] failed',
    'SID S-1-5-21-1111111111-222222222-333333333-1001': 'SID [account id]',
    'mail kim.berg@example.com now': 'mail [email] now',
    'Ethernet: 192.168.0.17': 'Ethernet: [local ip]',
    'gateway 10.0.0.1, vpn 100.101.5.6': 'gateway [local ip], vpn [local ip]',
    'fe80::1c2d:3e4f:5a6b:7c8d%12': '[ip address]',
    '2001:db8:85a3::8a2e:370:7334': '[ip address]',
    'adapter 0A-1B-2C-3D-4E-5F': 'adapter [mac address]',
    'path \\\\NAS01\\photos': 'path \\\\[server]\\photos',
    '\\\\NAS01 is offline': '\\\\[server] is offline',
    'to 2001:db8::1 failed': 'to [ip address] failed',
    'fe80::1: no answer': '[ip address]: no answer',
    'net 2001:db8::': 'net [ip address]',
    'from ::ffff:192.168.0.5 port 80': 'from [ip address]:[local ip] port 80',
    'SID S-1-12-1-111-222-333-444': 'SID [account id]',
    'SID S-1-5-21-1111-22': 'SID [account id]',
    'KIMS-RIG\\otheruser logged on': '[this pc]\\[user] logged on',
    'file kimb_backup.zip': 'file [user]_backup.zip',
  };
  for (const [text, expected] of Object.entries(cases)) assert.equal(clean(text), expected);
});

test('redactor hides every private address range up to its edges', () => {
  const clean = createRedactor();
  const hidden = ['10.0.0.0', '10.255.255.255', '192.168.0.0', '192.168.255.255', '169.254.0.0', '169.254.255.255'];
  const kept = ['9.255.255.255', '11.0.0.0', '192.167.255.255', '192.169.0.0', '169.253.255.255', '169.255.0.0'];
  // Every second number, because one missing part of a range is easy to overlook.
  for (let n = 0; n <= 255; n++) {
    (n >= 16 && n <= 31 ? hidden : kept).push(`172.${n}.5.4`);
    (n >= 64 && n <= 127 ? hidden : kept).push(`100.${n}.5.4`);
  }
  for (const ip of hidden) assert.equal(clean(`at ${ip} now`), 'at [local ip] now', ip);
  for (const ip of kept) assert.equal(clean(`at ${ip} now`), `at ${ip} now`);
});

test('redactor hides a whole name when another name is part of it', () => {
  for (const users of [['Ann', 'Ann Lee'], ['Ann Lee', 'Ann']]) {
    const clean = createRedactor({ users });
    assert.equal(clean('profile Ann Lee, then Ann'), 'profile [user], then [user]');
  }
  for (const hosts of [['RIG', 'RIG-TWO'], ['RIG-TWO', 'RIG']]) {
    assert.equal(createRedactor({ hosts })('from RIG-TWO to RIG'), 'from [this pc] to [this pc]');
  }
});

test('redactor keeps useful values', () => {
  const clean = createRedactor({ users: ['admin', 'al'], hosts: ['PC'] });
  for (const text of ['driver 32.0.15.6094 (2026-11-02 10:15:42)', 'admin rights, PC, al dente', 'version 10.0.26300', 'id {740FE937-01F7-4482-AA62-C83F0AD3D6D0}',
    '\\\\?\\Volume{1}\\', '1.1.1.1: 6 ms', 'at 10:15:42 std::vector ::1', '::ffff:8.8.8.8', 'C:\\Windows\\System32', 'error 0x80073D02']) assert.equal(clean(text), text);
});

test('checks.ps1 is ASCII and has no changing commands', () => {
  const text = fs.readFileSync(path.join(__dirname, 'checks.ps1'), 'utf8');
  assert.match(text, /^[\x00-\x7F]*$/);
  const verbs = [...text.matchAll(/(?<![\w-])([A-Z][a-z]+)-[A-Z]\w+/g)].map((m) => m[0]);
  const allowed = /^(Get|Test|Select|Sort|Where|Group|ForEach|Measure|New-Object$|Start-Sleep$)/;
  assert.deepEqual([...new Set(verbs.filter((v) => !allowed.test(v)))].filter((v) => !/^(Kernel-Power|Microsoft-Windows|Wi-Fi)$/.test(v)), []);
  assert.doesNotMatch(text, /Invoke-|\biex\b|DownloadString|\.(Delete|MoveTo|CopyTo|SetValue|Create\w*)\(|FromBase64/i);
});

test('current protocol revision', async () => {
  const s = start();
  const found = await s.ask('server/discover', { _meta: meta() });
  assert.deepEqual(found.result.supportedVersions, [VERSION]);
  assert.equal(found.result.resultType, 'complete');
  assert.equal(found.result._meta['io.modelcontextprotocol/serverInfo'].name, 'lyra');
  const list = (await s.ask('tools/list', { _meta: meta() })).result;
  assert.ok(list.ttlMs >= 0 && list.cacheScope === 'public');
  assert.equal(list.tools.length, 7);
  for (const tool of list.tools) assert.ok(tool.annotations.readOnlyHint && !tool.annotations.destructiveHint);
  const old = await s.ask('tools/list', { _meta: meta('1900-01-01') });
  assert.equal(old.error.code, -32022);
  assert.deepEqual(old.error.data.supported, [VERSION]);
  assert.equal((await s.ask('tools/list', {})).error.code, -32602);
  assert.equal((await s.ask('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': VERSION } })).error.code, -32602);
  assert.equal((await s.ask('ping', { _meta: meta() })).error.code, -32601);
  await s.stop();
});

test('older revisions with initialize', async () => {
  const s = start();
  const hello = (version) => s.ask('initialize', { protocolVersion: version, capabilities: {}, clientInfo: { name: 't', version: '1' } });
  assert.equal((await hello('2025-06-18')).result.protocolVersion, '2025-06-18');
  assert.equal((await hello('2099-01-01')).result.protocolVersion, '2025-11-25');
  s.raw(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }));
  assert.deepEqual((await s.ask('ping')).result, {});
  const list = (await s.ask('tools/list')).result;
  assert.equal(list.tools.length, 7);
  assert.equal(list.resultType, undefined);
  await s.stop();
});

test('wrong input is refused', async () => {
  const s = start();
  for (const [name, args] of [['recent_errors', { days: '7; calc' }], ['recent_errors', { days: 31 }], ['recent_errors', { days: 1.5 }],
    ['current_load', { command: 'whoami' }], ['pc_report', { include_programs: 'yes' }], ['disk_space', []], ['disk_space', { constructor: 1 }]]) {
    assert.equal((await s.call(name, args)).result.isError, true, `${name} ${JSON.stringify(args)}`);
  }
  assert.equal((await s.call('run_command', {})).error.code, -32602);
  assert.equal((await s.ask('no/such', { _meta: meta() })).error.code, -32601);
  s.raw('{broken'); s.raw('[]'); s.raw('null'); s.raw('{"jsonrpc":"2.0","id":null,"method":"ping"}');
  await s.ask('tools/list', { _meta: meta() });
  assert.deepEqual(s.seen.filter((m) => m.id === undefined).map((m) => m.error.code), [-32700, -32600, -32600, -32600]);
  await s.stop();
});

test('a cancelled request gets no answer', async () => {
  const s = start();
  s.ask('tools/call', { name: 'network_check', _meta: meta() }, 'slow');
  setTimeout(() => s.raw(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 'slow' } })), 500);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal((await s.ask('tools/list', { _meta: meta() })).result.tools.length, 7);
  assert.equal(s.seen.some((m) => m.id === 'slow'), false);
  await s.stop();
});

test('processor load matches a known load', { skip: process.platform !== 'win32' }, async () => {
  const s = start();
  const busy = spawn(process.execPath, ['-e', 'const end = Date.now() + 15000; while (Date.now() < end);']);
  try {
    const text = (await s.call('current_load')).result.content[0].text;
    const total = Number(/CPU in use: ([\d.]+) %/.exec(text)?.[1]);
    const list = [.../^ {2}.+?: ([\d.]+) %, processes/gm[Symbol.matchAll](text)].reduce((sum, m) => sum + Number(m[1]), 0);
    assert.ok(total >= 50 / os.cpus().length, `one busy thread, but the total is ${total} %`);
    assert.ok(total + 5 >= list, `the total is ${total} %, but the programs add up to ${list} %`);
  } finally { busy.kill(); await s.stop(); }
});

test('works when the parent process points to PowerShell 7 modules', { skip: process.platform !== 'win32' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lyra-test-'));
  try {
    const module = path.join(dir, 'Microsoft.PowerShell.Utility');
    fs.mkdirSync(module);
    fs.writeFileSync(path.join(module, 'Microsoft.PowerShell.Utility.psd1'), "@{ ModuleVersion='7.0.0.0'; PowerShellVersion='7.0'; CmdletsToExport=@('Group-Object','Sort-Object','Select-Object') }");
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath'));
    const s = start({ ...env, PSModulePath: dir });
    assert.match((await s.call('current_load')).result.content[0].text, /Most memory:\n {2}\S/);
    await s.stop();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('every check reads this PC and hides personal details', { skip: process.platform !== 'win32', concurrency: true }, async (t) => {
  const s = start();
  const personal = [os.userInfo().username, os.hostname()].filter((n) => n.length >= 3);
  const expected = { pc_report: '=== Windows ===', current_load: 'Memory in use:', disk_space: 'Drives:', recent_errors: 'System log', startup_programs: 'Start with Windows:', security_status: 'Firewall:', network_check: 'Router:|not connected' };
  const withPrograms = s.call('pc_report', { include_programs: true });
  await Promise.all(Object.entries(expected).map(([name, words]) => t.test(name, async () => {
    const { result } = await s.call(name, {});
    const text = result.content[0].text;
    assert.equal(result.isError, false, text);
    assert.match(text, new RegExp(words));
    assert.doesNotMatch(text, /S-1-5-21-|(?<![\d.])192\.168\.\d/);
    assert.doesNotMatch(text, /=== (Installed|Startup) programs/);
    for (const name of personal) assert.ok(!text.toLowerCase().includes(name.toLowerCase()), 'a personal name is still in the text');
  })));
  const all = (await withPrograms).result.content[0].text;
  assert.match(all, /=== Installed programs[\s\S]+=== Report ===/);
  await s.stop();
});
