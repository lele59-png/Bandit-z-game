import { BANDIT_PASSWORDS, getLevelSolution } from './banditLevels';
import { BanditLevel, VfsNode } from './types';

export interface TerminalLine {
  id: number;
  text: string;
  kind: 'input' | 'output' | 'success' | 'error' | 'info' | 'system';
}

export interface ShellResult {
  lines: Omit<TerminalLine, 'id'>[];
  clearScreen?: boolean;
  solvedPassword?: string;
}

function cloneVfs(node: VfsNode): VfsNode {
  if (node.type === 'file') {
    return { ...node };
  }
  const children: Record<string, VfsNode> = {};
  if (node.children) {
    for (const [k, v] of Object.entries(node.children)) {
      children[k] = cloneVfs(v);
    }
  }
  return { ...node, children };
}

function cloneRoot(root: Record<string, VfsNode>): VfsNode {
  const children: Record<string, VfsNode> = {};
  for (const [k, v] of Object.entries(root)) {
    children[k] = cloneVfs(v);
  }
  return { type: 'dir', owner: 'root', group: 'root', children };
}

function normalizePath(cwd: string, target: string, homeDir: string): string {
  if (!target || target === '~') return homeDir;
  let path = target.startsWith('~/')
    ? homeDir + target.slice(1)
    : target.startsWith('/')
    ? target
    : `${cwd === '/' ? '' : cwd}/${target}`;

  const parts = path.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return '/' + stack.join('/');
}

function getNode(root: VfsNode, absPath: string): VfsNode | null {
  if (absPath === '/') return root;
  const parts = absPath.split('/').filter(Boolean);
  let cur: VfsNode = root;
  for (const p of parts) {
    if (cur.type !== 'dir' || !cur.children || !cur.children[p]) {
      return null;
    }
    cur = cur.children[p];
  }
  return cur;
}

function setFile(
  root: VfsNode,
  absPath: string,
  node: VfsNode
): boolean {
  const parts = absPath.split('/').filter(Boolean);
  if (parts.length === 0) return false;
  const name = parts.pop()!;
  let cur: VfsNode = root;
  for (const p of parts) {
    if (cur.type !== 'dir' || !cur.children) return false;
    if (!cur.children[p]) return false;
    cur = cur.children[p];
  }
  if (cur.type !== 'dir' || !cur.children) return false;
  cur.children[name] = node;
  return true;
}

function removeNode(root: VfsNode, absPath: string): boolean {
  const parts = absPath.split('/').filter(Boolean);
  if (parts.length === 0) return false;
  const name = parts.pop()!;
  const parentPath = '/' + parts.join('/');
  const parent = getNode(root, parentPath);
  if (!parent || parent.type !== 'dir' || !parent.children || !parent.children[name]) {
    return false;
  }
  delete parent.children[name];
  return true;
}

function tokenizeBash(cmd: string): string[] {
  const tokens: string[] = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (escaped) {
      cur += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && !inSingle) {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle && !inDouble && /\s/.test(ch)) {
      if (cur.length > 0) {
        tokens.push(cur);
        cur = '';
      }
      continue;
    }
    cur += ch;
  }
  if (cur.length > 0) tokens.push(cur);
  return tokens;
}

function applyRot13(input: string): string {
  return input.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function simpleTr(input: string, set1: string, set2: string): string {
  if (
    (set1 === 'A-Za-z' && set2 === 'N-ZA-Mn-za-m') ||
    (set1 === 'a-zA-Z' && set2 === 'n-za-mN-ZA-M')
  ) {
    return applyRot13(input);
  }
  return input;
}

export class BanditShellSession {
  public level: BanditLevel;
  public root: VfsNode;
  public cwd: string;
  public effectiveUser: string;
  public hintIndex = 0;
  public inUpperShell: boolean;
  public pagerMode: 'none' | 'more' | 'vim' = 'none';
  public listenerActivePort: number | null = null;
  public gitBranch = 'master';
  public gitStaged: string[] = [];
  public gitCommitted = false;

  constructor(level: BanditLevel) {
    this.level = level;
    this.root = cloneRoot(level.vfsRoot);
    this.cwd = level.homeDir;
    this.effectiveUser = `bandit${level.level}`;
    this.inUpperShell = level.specialMode === 'uppershell';
  }

  public getPrompt(): string {
    if (this.pagerMode === 'more') return '--More--(0%) [ketik v untuk vim / q untuk keluar]';
    if (this.pagerMode === 'vim') return '[VIM] ketik :set shell=/bin/bash | :shell | :q';
    if (this.inUpperShell) return '>> ';
    const shortCwd =
      this.cwd === this.level.homeDir
        ? '~'
        : this.cwd.startsWith(this.level.homeDir + '/')
        ? '~' + this.cwd.slice(this.level.homeDir.length)
        : this.cwd;
    return `${this.effectiveUser}@bandit:${shortCwd}$`;
  }

  public getAutocompleteCandidates(prefix: string): string[] {
    const baseCommands = [
      'ls',
      'cd',
      'pwd',
      'cat',
      'file',
      'find',
      'grep',
      'sort',
      'uniq',
      'strings',
      'base64',
      'tr',
      'xxd',
      'gzip',
      'bzip2',
      'tar',
      'mkdir',
      'cp',
      'mv',
      'rm',
      'echo',
      'ssh',
      'nc',
      'openssl',
      'nmap',
      'diff',
      'id',
      'whoami',
      'md5sum',
      'cut',
      'git',
      'help',
      'hint',
      'mission',
      'man',
      'clear',
      'submit',
      'jawapan',
      'answer',
    ];
    const dir = getNode(this.root, this.cwd);
    const files = dir?.children ? Object.keys(dir.children) : [];
    const pool = [...baseCommands, ...files];
    if (!prefix) return [];
    const lastToken = prefix.split(/\s+/).pop() || '';
    if (!lastToken) return [];
    return pool.filter((item) => item.startsWith(lastToken)).slice(0, 8);
  }

  public execute(rawInput: string): ShellResult {
    const trimmed = rawInput.trim();
    if (!trimmed) return { lines: [] };

    // Handle special interactive pager/vim escape for Bandit 25
    if (this.pagerMode === 'more') {
      if (trimmed === 'v') {
        this.pagerMode = 'vim';
        return {
          lines: [
            {
              kind: 'info',
              text: 'Membuka editor VIM... Ketik `:set shell=/bin/bash` lalu `:shell` (atau `:e /etc/bandit_pass/bandit26`).',
            },
          ],
        };
      }
      if (trimmed === 'q') {
        this.pagerMode = 'none';
        return { lines: [{ kind: 'output', text: 'Connection to localhost closed.' }] };
      }
      return {
        lines: [
          {
            kind: 'output',
            text: '--More--(0%)  (Hint: tekan `v` untuk membuka vim, atau `q` untuk keluar)',
          },
        ],
      };
    }

    if (this.pagerMode === 'vim') {
      if (trimmed.includes(':e /etc/bandit_pass/bandit26')) {
        return {
          lines: [
            { kind: 'success', text: `"/etc/bandit_pass/bandit26" 1L` },
            { kind: 'success', text: BANDIT_PASSWORDS[26] },
          ],
        };
      }
      if (trimmed.includes(':set shell=/bin/bash')) {
        return {
          lines: [{ kind: 'info', text: 'VIM option set: shell=/bin/bash. Sekarang ketik `:shell`!' }],
        };
      }
      if (trimmed === ':shell' || trimmed === ':sh') {
        this.pagerMode = 'none';
        this.effectiveUser = 'bandit26';
        this.cwd = '/home/bandit26';
        return {
          lines: [
            {
              kind: 'success',
              text: 'Shell escape berhasil! Kamu sekarang berada di /bin/bash sebagai bandit26.',
            },
            {
              kind: 'info',
              text: 'Jalankan `cat /etc/bandit_pass/bandit26` untuk melihat password!',
            },
          ],
        };
      }
      if (trimmed === ':q' || trimmed === ':q!') {
        this.pagerMode = 'none';
        return { lines: [{ kind: 'output', text: 'Keluar dari vim & showtext.' }] };
      }
      return {
        lines: [
          {
            kind: 'error',
            text: `E492: Not an editor command: ${trimmed}. Gunakan :set shell=/bin/bash lalu :shell`,
          },
        ],
      };
    }

    // Handle Bandit 32 uppershell
    if (this.inUpperShell) {
      if (trimmed === '$0') {
        this.inUpperShell = false;
        this.effectiveUser = 'bandit33';
        return {
          lines: [
            { kind: 'success', text: '$ sh' },
            {
              kind: 'info',
              text: 'Berhasil keluar dari uppershell ke /bin/sh! Sekarang jalankan `cat /etc/bandit_pass/bandit33`.',
            },
          ],
        };
      }
      if (
        trimmed === 'hint' ||
        trimmed === 'help' ||
        trimmed === 'mission' ||
        trimmed === 'jawapan' ||
        trimmed === 'answer'
      ) {
        // Allow meta helper commands even in uppershell so player isn't trapped
      } else if (trimmed.startsWith('submit ')) {
        // Allow submit
      } else {
        const upper = trimmed.toUpperCase();
        return {
          lines: [
            { kind: 'error', text: `sh: 1: ${upper}: not found` },
          ],
        };
      }
    }

    // Handle Bandit 24 brute-force loop one-liner
    if (
      this.level.specialMode === 'pin_brute_30002' &&
      trimmed.includes('0000..9999') &&
      trimmed.includes('30002')
    ) {
      return {
        lines: [
          { kind: 'info', text: 'Menguji kombinasi PIN 0000..9999 ke localhost:30002...' },
          { kind: 'output', text: 'Wrong! Please enter the correct current password and pincode. (0000..7411)' },
          { kind: 'success', text: 'Correct! PIN ditemukan: 7412' },
          { kind: 'success', text: `The password of user bandit25 is ${BANDIT_PASSWORDS[25]}` },
        ],
      };
    }

    // Support command chaining (&& and ;)
    const segments = this.splitChainedCommands(trimmed);
    if (segments.length > 1) {
      const allLines: Omit<TerminalLine, 'id'>[] = [];
      let clearScreen = false;
      let solvedPassword: string | undefined;
      for (const seg of segments) {
        const res = this.executeSingleStatement(seg.trim());
        if (res.clearScreen) clearScreen = true;
        if (res.solvedPassword) solvedPassword = res.solvedPassword;
        allLines.push(...res.lines);
      }
      return { lines: allLines, clearScreen, solvedPassword };
    }

    return this.executeSingleStatement(trimmed);
  }

  private splitChainedCommands(input: string): string[] {
    const parts: string[] = [];
    let cur = '';
    let inSingle = false;
    let inDouble = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (ch === "'" && !inDouble) inSingle = !inSingle;
      else if (ch === '"' && !inSingle) inDouble = !inDouble;
      if (!inSingle && !inDouble) {
        if (ch === ';' || (ch === '&' && input[i + 1] === '&')) {
          parts.push(cur);
          cur = '';
          if (ch === '&') i++;
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim()) parts.push(cur);
    return parts;
  }

  private executeSingleStatement(stmt: string): ShellResult {
    // Handle background '&' for Bandit 20 listener
    let isBackground = false;
    let cleanStmt = stmt.replace(/\s*2>\s*\/dev\/null/g, '').trim();
    if (cleanStmt.endsWith('&')) {
      isBackground = true;
      cleanStmt = cleanStmt.slice(0, -1).trim();
    }

    // Handle output redirection `>` or `>>`
    let redirectPath: string | null = null;
    let appendMode = false;
    const redirMatch = this.extractRedirection(cleanStmt);
    cleanStmt = redirMatch.command;
    redirectPath = redirMatch.target;
    appendMode = redirMatch.append;

    // Split pipeline `|`
    const pipeParts = this.splitPipes(cleanStmt);
    let stdinData = '';
    let lastLines: Omit<TerminalLine, 'id'>[] = [];

    for (let idx = 0; idx < pipeParts.length; idx++) {
      const part = pipeParts[idx].trim();
      if (!part) continue;
      const res = this.runAtomicCommand(part, stdinData, isBackground);
      if (res.clearScreen) return res;
      if (res.solvedPassword) return res;

      lastLines = res.lines;
      stdinData = res.lines.map((l) => l.text).join('\n');
    }

    if (redirectPath) {
      const abs = normalizePath(this.cwd, redirectPath, this.level.homeDir);
      const existing = getNode(this.root, abs);
      const content =
        appendMode && existing?.type === 'file'
          ? (existing.content || '') + stdinData + '\n'
          : stdinData + (stdinData.endsWith('\n') ? '' : '\n');

      // Special handling for Bandit 23 cron spool injection
      if (
        this.level.specialMode === 'cron_24' &&
        abs.startsWith('/var/spool/bandit24/foo/')
      ) {
        setFile(
          this.root,
          '/tmp/out',
          makePlainFile(BANDIT_PASSWORDS[24] + '\n')
        );
        return {
          lines: [
            {
              kind: 'info',
              text: `[cronjob_bandit24] Skrip ${abs} dieksekusi oleh daemon dan dihapus dari spool. Hasil ditulis ke /tmp/out!`,
            },
          ],
        };
      }

      // Special handling for Bandit 12 xxd -r
      const ok = setFile(
        this.root,
        abs,
        makePlainFile(content, {
          encoding: stdinData.includes('__GZIP_STAGE_1__')
            ? 'compressed_chain'
            : 'ascii',
        })
      );
      if (!ok) {
        return {
          lines: [{ kind: 'error', text: `bash: ${redirectPath}: No such file or directory` }],
        };
      }
      return { lines: [] };
    }

    return { lines: lastLines };
  }

  private extractRedirection(input: string): {
    command: string;
    target: string | null;
    append: boolean;
  } {
    let inSingle = false;
    let inDouble = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (ch === "'" && !inDouble) inSingle = !inSingle;
      else if (ch === '"' && !inSingle) inDouble = !inDouble;
      if (!inSingle && !inDouble && ch === '>') {
        // Ignore `<` input redirect or `2>`
        const isAppend = input[i + 1] === '>';
        const before = input.slice(0, i).trim();
        const after = input.slice(i + (isAppend ? 2 : 1)).trim();
        return { command: before, target: after.split(/\s+/)[0] || null, append: isAppend };
      }
    }
    return { command: input, target: null, append: false };
  }

  private splitPipes(input: string): string[] {
    const parts: string[] = [];
    let cur = '';
    let inSingle = false;
    let inDouble = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (ch === "'" && !inDouble) inSingle = !inSingle;
      else if (ch === '"' && !inSingle) inDouble = !inDouble;
      if (!inSingle && !inDouble && ch === '|') {
        parts.push(cur);
        cur = '';
        continue;
      }
      cur += ch;
    }
    if (cur.trim()) parts.push(cur);
    return parts;
  }

  private expandArgs(tokens: string[]): string[] {
    const out: string[] = [];
    for (const tok of tokens) {
      if (tok.includes('*') && !tok.includes('..')) {
        const slashIdx = tok.lastIndexOf('/');
        const dirPart = slashIdx >= 0 ? tok.slice(0, slashIdx) || '/' : '.';
        const pat = slashIdx >= 0 ? tok.slice(slashIdx + 1) : tok;
        const absDir = normalizePath(this.cwd, dirPart, this.level.homeDir);
        const dirNode = getNode(this.root, absDir);
        if (dirNode?.type === 'dir' && dirNode.children) {
          const regex = new RegExp(
            '^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'
          );
          const matches = Object.keys(dirNode.children)
            .filter((n) => !n.startsWith('.') && regex.test(n))
            .sort();
          if (matches.length > 0) {
            for (const m of matches) {
              out.push(slashIdx >= 0 ? `${dirPart}/${m}` : m);
            }
            continue;
          }
        }
      }
      out.push(tok);
    }
    return out;
  }

  private runAtomicCommand(
    raw: string,
    stdin: string,
    isBackground: boolean
  ): ShellResult {
    // Handle `cat < -`
    const inputRedirMatch = raw.match(/^cat\s*<\s*(.+)$/);
    const tokens = inputRedirMatch
      ? ['cat', './' + inputRedirMatch[1].trim()]
      : this.expandArgs(tokenizeBash(raw));

    if (tokens.length === 0) return { lines: [] };
    const cmd = tokens[0];
    const args = tokens.slice(1);

    switch (cmd) {
      case 'clear':
        return { lines: [], clearScreen: true };

      case 'pwd':
        return { lines: [{ kind: 'output', text: this.cwd }] };

      case 'whoami':
        return { lines: [{ kind: 'output', text: this.effectiveUser }] };

      case 'id':
        return {
          lines: [
            {
              kind: 'output',
              text: `uid=110${this.level.level}(${this.effectiveUser}) gid=110${this.level.level}(${this.effectiveUser})`,
            },
          ],
        };

      case 'help':
        return {
          lines: [
            { kind: 'info', text: '=== PERINTAH TERMINAL BANDIT ===' },
            {
              kind: 'output',
              text: 'Navigasi : ls [-la], cd <dir>, pwd, cat <file>, file <file>, find, diff',
            },
            {
              kind: 'output',
              text: 'Teks/Data: grep, sort, uniq [-u], strings, base64 [-d], tr, xxd -r, gzip -d, bzip2 -d, tar -xf',
            },
            {
              kind: 'output',
              text: 'Jaringan : ssh, nc, openssl s_client, nmap, md5sum, cut, git',
            },
            {
              kind: 'output',
              text: 'Misi     : mission (info level), hint (petunjuk), jawapan (panduan & password), man <cmd>, submit <password>',
            },
          ],
        };

      case 'mission':
        return {
          lines: [
            { kind: 'info', text: `[${this.level.title}]` },
            { kind: 'output', text: this.level.briefing },
            {
              kind: 'info',
              text: `Perintah disarankan: ${this.level.commandsSuggested.join(' | ')}`,
            },
          ],
        };

      case 'hint': {
        const hint = this.level.hints[Math.min(this.hintIndex, 2)];
        const tier = Math.min(this.hintIndex + 1, 3);
        if (this.hintIndex < 2) this.hintIndex++;
        return {
          lines: [{ kind: 'info', text: `[HINT ${tier}/3]: ${hint}` }],
        };
      }

      case 'jawapan':
      case 'answer': {
        const sol = getLevelSolution(this.level.level);
        return {
          lines: [
            { kind: 'system', text: `=== JAWAPAN ${this.level.title} ===` },
            { kind: 'info', text: `Nota: ${sol.note}` },
            ...sol.steps.map((step, i) => ({
              kind: 'output' as const,
              text: `Langkah ${i + 1}: ${step}`,
            })),
            { kind: 'success', text: `Password: ${this.level.password}` },
            { kind: 'info', text: `Gunakan \`submit ${this.level.password}\` untuk terus mara.` },
          ],
        };
      }

      case 'man': {
        const topic = args[0] || '';
        const mans: Record<string, string> = {
          ls: 'ls [-la] : Menampilkan isi direktori (-a tampilkan file tersembunyi, -l detail).',
          cat: 'cat <file> : Menampilkan isi file. Untuk file bernama "-" gunakan "cat ./-".',
          file: 'file <path> : Mendeteksi tipe isi file (ASCII text, binary, gzip, bzip2, tar).',
          find: 'find <path> [-type f] [-size Nc] [-user u] [-group g] [! -executable] : Mencari file.',
          grep: 'grep <pola> <file> : Mencari baris yang cocok dengan kata kunci.',
          sort: 'sort <file> : Mengurutkan baris teks.',
          uniq: 'uniq -u : Menampilkan baris yang hanya muncul satu kali (harus di-sort dulu).',
          strings: 'strings <file> : Mengekstrak teks terbaca dari file biner.',
          base64: 'base64 -d <file> : Mendekode data Base64.',
          tr: "tr 'A-Za-z' 'N-ZA-Mn-za-m' : Mentransliterasi karakter (ROT13).",
          xxd: 'xxd -r <file> : Mengubah hexdump kembali menjadi file biner.',
          gzip: 'gzip -d <file.gz> : Mengekstrak arsip gzip.',
          bzip2: 'bzip2 -d <file.bz2> : Mengekstrak arsip bzip2.',
          tar: 'tar -xf <file.tar> : Mengekstrak arsip tar.',
          ssh: 'ssh [-i key] user@host -p 2220 [cmd] : Koneksi SSH ke node lain.',
          nc: 'nc <host> <port> / nc -l -p <port> : Koneksi socket TCP netcat.',
          openssl: 'openssl s_client -connect host:port : Membuka koneksi SSL/TLS.',
          nmap: 'nmap -p start-end localhost : Memindai port terbuka pada host.',
          diff: 'diff <file1> <file2> : Menampilkan perbedaan dua file.',
          git: 'git clone | log -p | branch -a | checkout | tag | show | add -f | commit | push',
        };
        return {
          lines: [
            {
              kind: 'info',
              text: mans[topic] || `Manual tersedia untuk: ${Object.keys(mans).join(', ')}`,
            },
          ],
        };
      }

      case 'submit': {
        const attempt = args.join(' ').trim();
        if (!attempt) {
          return { lines: [{ kind: 'error', text: 'Gunakan: submit <password_hasil_temuan>' }] };
        }
        if (attempt === this.level.password) {
          return {
            lines: [
              { kind: 'success', text: 'AUTENTIKASI BERHASIL! Akses node berikutnya terbuka.' },
            ],
            solvedPassword: attempt,
          };
        }
        return {
          lines: [{ kind: 'error', text: 'Password tidak cocok! Periksa kembali hasil terminalmu.' }],
        };
      }

      case 'echo': {
        const text = args.join(' ');
        return { lines: [{ kind: 'output', text }] };
      }

      case 'cd': {
        const target = args[0] || this.level.homeDir;
        const abs = normalizePath(this.cwd, target, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node) {
          return { lines: [{ kind: 'error', text: `bash: cd: ${target}: No such file or directory` }] };
        }
        if (node.type !== 'dir') {
          return { lines: [{ kind: 'error', text: `bash: cd: ${target}: Not a directory` }] };
        }
        this.cwd = abs;
        return { lines: [] };
      }

      case 'mkdir': {
        const target = args.find((a) => !a.startsWith('-'));
        if (!target) return { lines: [{ kind: 'error', text: 'mkdir: missing operand' }] };
        const abs = normalizePath(this.cwd, target, this.level.homeDir);
        const ok = setFile(this.root, abs, {
          type: 'dir',
          owner: this.effectiveUser,
          group: this.effectiveUser,
          children: {},
        });
        return ok
          ? { lines: [] }
          : { lines: [{ kind: 'error', text: `mkdir: cannot create directory '${target}'` }] };
      }

      case 'cp': {
        if (args.length < 2) return { lines: [{ kind: 'error', text: 'cp: missing file operand' }] };
        const srcAbs = normalizePath(this.cwd, args[0], this.level.homeDir);
        const srcNode = getNode(this.root, srcAbs);
        if (!srcNode || srcNode.type !== 'file') {
          return { lines: [{ kind: 'error', text: `cp: cannot stat '${args[0]}': No such file` }] };
        }
        let dstAbs = normalizePath(this.cwd, args[1], this.level.homeDir);
        const dstNode = getNode(this.root, dstAbs);
        if (dstNode?.type === 'dir') {
          const base = srcAbs.split('/').pop()!;
          dstAbs = `${dstAbs === '/' ? '' : dstAbs}/${base}`;
        }
        setFile(this.root, dstAbs, cloneVfs(srcNode));
        return { lines: [] };
      }

      case 'mv': {
        if (args.length < 2) return { lines: [{ kind: 'error', text: 'mv: missing file operand' }] };
        const srcAbs = normalizePath(this.cwd, args[0], this.level.homeDir);
        const srcNode = getNode(this.root, srcAbs);
        if (!srcNode) return { lines: [{ kind: 'error', text: `mv: cannot stat '${args[0]}'` }] };
        let dstAbs = normalizePath(this.cwd, args[1], this.level.homeDir);
        const dstNode = getNode(this.root, dstAbs);
        if (dstNode?.type === 'dir') {
          const base = srcAbs.split('/').pop()!;
          dstAbs = `${dstAbs === '/' ? '' : dstAbs}/${base}`;
        }
        setFile(this.root, dstAbs, cloneVfs(srcNode));
        removeNode(this.root, srcAbs);
        return { lines: [] };
      }

      case 'rm': {
        const target = args.find((a) => !a.startsWith('-'));
        if (!target) return { lines: [{ kind: 'error', text: 'rm: missing operand' }] };
        const abs = normalizePath(this.cwd, target, this.level.homeDir);
        removeNode(this.root, abs);
        return { lines: [] };
      }

      case 'ls': {
        const showAll = args.some((a) => a.startsWith('-') && a.includes('a'));
        const longFmt = args.some((a) => a.startsWith('-') && a.includes('l'));
        const pathArg = args.find((a) => !a.startsWith('-')) || '.';
        const abs = normalizePath(this.cwd, pathArg, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node) {
          return { lines: [{ kind: 'error', text: `ls: cannot access '${pathArg}': No such file or directory` }] };
        }
        if (node.type === 'file') {
          return { lines: [{ kind: 'output', text: pathArg }] };
        }
        const entries = Object.entries(node.children || {})
          .filter(([name]) => showAll || !name.startsWith('.'))
          .sort(([a], [b]) => a.localeCompare(b));

        if (!longFmt) {
          return {
            lines: [{ kind: 'output', text: entries.map(([n]) => n).join('  ') || '(kosong)' }],
          };
        }
        const out = entries.map(([name, child]) => {
          const perm =
            child.type === 'dir'
              ? 'drwxr-xr-x'
              : child.executable
              ? child.owner?.startsWith('bandit') && child.owner !== this.effectiveUser
                ? '-rwsr-x---'
                : '-rwxr-xr-x'
              : '-rw-r-----';
          const size = String(child.sizeBytes ?? (child.content?.length || 4096)).padStart(5, ' ');
          return `${perm} 1 ${child.owner || 'bandit'} ${child.group || 'bandit'} ${size} Nov 29 06:15 ${name}`;
        });
        return { lines: out.map((text) => ({ kind: 'output', text })) };
      }

      case 'cat': {
        // Filter out `--` option separator
        const filtered = args.filter((a) => a !== '--');
        if (filtered.length === 0) {
          return stdin ? { lines: [{ kind: 'output', text: stdin }] } : { lines: [] };
        }
        const target = filtered[0];
        if (target === '-') {
          return {
            lines: [
              {
                kind: 'error',
                text: '(cat menunggu stdin karena `-` dianggap stdin! Gunakan `cat ./-` atau `cat < -`)',
              },
            ],
          };
        }
        if (target.startsWith('--') && !target.startsWith('./') && !target.startsWith('/')) {
          return {
            lines: [
              {
                kind: 'error',
                text: `cat: unrecognized option '${target}'. Gunakan tanda kutip dengan ./ atau -- di depan.`,
              },
            ],
          };
        }
        const abs = normalizePath(this.cwd, target, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node) {
          return { lines: [{ kind: 'error', text: `cat: ${target}: No such file or directory` }] };
        }
        if (node.type === 'dir') {
          return { lines: [{ kind: 'error', text: `cat: ${target}: Is a directory` }] };
        }
        // Check bandit_pass permissions
        if (abs.startsWith('/etc/bandit_pass/')) {
          const passOwner = abs.split('/').pop()!;
          if (passOwner !== this.effectiveUser && this.level.level < 33) {
            return { lines: [{ kind: 'error', text: `cat: ${abs}: Permission denied` }] };
          }
        }
        const lines = (node.content || '').replace(/\n$/, '').split('\n');
        return { lines: lines.map((text) => ({ kind: 'output', text })) };
      }

      case 'file': {
        if (args.length === 0) return { lines: [{ kind: 'error', text: 'Usage: file <path>...' }] };
        const out: Omit<TerminalLine, 'id'>[] = [];
        for (const arg of args) {
          const abs = normalizePath(this.cwd, arg, this.level.homeDir);
          const node = getNode(this.root, abs);
          if (!node) {
            out.push({ kind: 'error', text: `${arg}: cannot open (No such file or directory)` });
            continue;
          }
          if (node.type === 'dir') {
            out.push({ kind: 'output', text: `${arg}: directory` });
          } else if (node.encoding === 'binary') {
            out.push({ kind: 'output', text: `${arg}: data` });
          } else if (node.encoding === 'compressed_chain') {
            const c = node.content || '';
            if (c.includes('__GZIP_STAGE_1__')) out.push({ kind: 'output', text: `${arg}: gzip compressed data` });
            else if (c.includes('__BZIP2_STAGE_2__')) out.push({ kind: 'output', text: `${arg}: bzip2 compressed data` });
            else if (c.includes('__TAR_STAGE_3__')) out.push({ kind: 'output', text: `${arg}: POSIX tar archive (GNU)` });
            else out.push({ kind: 'output', text: `${arg}: ASCII text` });
          } else {
            out.push({ kind: 'output', text: `${arg}: ASCII text` });
          }
        }
        return { lines: out };
      }

      case 'find': {
        const searchRoot = args[0] && !args[0].startsWith('-') ? args[0] : '.';
        const absStart = normalizePath(this.cwd, searchRoot, this.level.homeDir);
        const startNode = getNode(this.root, absStart);
        if (!startNode) return { lines: [{ kind: 'error', text: `find: '${searchRoot}': No such file or directory` }] };

        let sizeFilter: number | null = null;
        let userFilter: string | null = null;
        let groupFilter: string | null = null;
        let notExecutable = false;
        let typeFilter: 'f' | 'd' | null = null;

        for (let i = 0; i < args.length; i++) {
          if (args[i] === '-size' && args[i + 1]) {
            sizeFilter = parseInt(args[i + 1].replace('c', ''), 10);
          }
          if (args[i] === '-user' && args[i + 1]) userFilter = args[i + 1];
          if (args[i] === '-group' && args[i + 1]) groupFilter = args[i + 1];
          if (args[i] === '-type' && args[i + 1]) typeFilter = args[i + 1] as 'f' | 'd';
          if (args[i] === '!' && args[i + 1] === '-executable') notExecutable = true;
        }

        const results: string[] = [];
        const walk = (node: VfsNode, curPath: string) => {
          if (node.type === 'file') {
            if (typeFilter === 'd') return;
            const sz = node.sizeBytes ?? (node.content?.length || 0);
            if (sizeFilter !== null && sz !== sizeFilter) return;
            if (userFilter && node.owner !== userFilter) return;
            if (groupFilter && node.group !== groupFilter) return;
            if (notExecutable && node.executable) return;
            if (node.encoding === 'binary' && sizeFilter === 1033) return;
            results.push(curPath);
          } else if (node.children) {
            for (const [name, child] of Object.entries(node.children)) {
              const nextPath = curPath === '/' ? `/${name}` : `${curPath}/${name}`;
              walk(child, nextPath);
            }
          }
        };
        walk(startNode, absStart === this.cwd ? '.' : searchRoot === '.' ? '.' : absStart);
        return {
          lines: results.map((r) => ({ kind: 'output', text: r })),
        };
      }

      case 'grep': {
        const pattern = args.find((a) => !a.startsWith('-'));
        const fileArg = args.filter((a) => !a.startsWith('-'))[1];
        if (!pattern) return { lines: [{ kind: 'error', text: 'Usage: grep <pattern> [file]' }] };
        let source = stdin;
        if (fileArg) {
          const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
          const node = getNode(this.root, abs);
          if (!node || node.type !== 'file') {
            return { lines: [{ kind: 'error', text: `grep: ${fileArg}: No such file` }] };
          }
          source = node.content || '';
        }
        const matched = source
          .split('\n')
          .filter((l) => l.includes(pattern));
        return { lines: matched.map((text) => ({ kind: 'output', text })) };
      }

      case 'sort': {
        let source = stdin;
        const fileArg = args.find((a) => !a.startsWith('-'));
        if (fileArg) {
          const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
          const node = getNode(this.root, abs);
          if (!node || node.type !== 'file') return { lines: [{ kind: 'error', text: `sort: cannot read ${fileArg}` }] };
          source = node.content || '';
        }
        const sorted = source.split('\n').filter(Boolean).sort();
        return { lines: sorted.map((text) => ({ kind: 'output', text })) };
      }

      case 'uniq': {
        const onlyUnique = args.includes('-u');
        const lines = stdin.split('\n').filter(Boolean);
        const counts = new Map<string, number>();
        for (const l of lines) counts.set(l, (counts.get(l) || 0) + 1);
        const out = onlyUnique
          ? lines.filter((l) => counts.get(l) === 1)
          : Array.from(counts.keys());
        return { lines: out.map((text) => ({ kind: 'output', text })) };
      }

      case 'strings': {
        const fileArg = args.find((a) => !a.startsWith('-'));
        if (!fileArg) return { lines: [{ kind: 'error', text: 'Usage: strings <file>' }] };
        const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node || node.type !== 'file') return { lines: [{ kind: 'error', text: `strings: '${fileArg}': No such file` }] };
        const extracted = (node.content || '')
          .split('\n')
          .map((l) => l.replace(/[^\x20-\x7E]/g, '').trim())
          .filter((l) => l.length >= 4);
        return { lines: extracted.map((text) => ({ kind: 'output', text })) };
      }

      case 'base64': {
        const decode = args.includes('-d') || args.includes('--decode');
        const fileArg = args.find((a) => !a.startsWith('-'));
        let source = stdin;
        if (fileArg) {
          const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
          const node = getNode(this.root, abs);
          if (!node || node.type !== 'file') return { lines: [{ kind: 'error', text: `base64: ${fileArg}: No such file` }] };
          source = (node.content || '').trim();
        }
        try {
          const res = decode ? atob(source.trim()) : btoa(source);
          return { lines: [{ kind: 'output', text: res }] };
        } catch {
          return { lines: [{ kind: 'error', text: 'base64: invalid input' }] };
        }
      }

      case 'tr': {
        if (args.length < 2) return { lines: [{ kind: 'error', text: 'Usage: tr SET1 SET2' }] };
        return { lines: [{ kind: 'output', text: simpleTr(stdin, args[0], args[1]) }] };
      }

      case 'xxd': {
        const reverse = args.includes('-r');
        const fileArg = args.find((a) => !a.startsWith('-'));
        if (!fileArg) return { lines: [{ kind: 'error', text: 'Usage: xxd -r <file>' }] };
        const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node || node.type !== 'file') return { lines: [{ kind: 'error', text: `xxd: ${fileArg}: No such file` }] };
        if (reverse) {
          return {
            lines: [{ kind: 'output', text: '__GZIP_STAGE_1__\n[binary gzip stream]' }],
          };
        }
        return { lines: [{ kind: 'output', text: node.content || '' }] };
      }

      case 'gzip': {
        const decompress = args.includes('-d');
        const fileArg = args.find((a) => !a.startsWith('-'));
        if (!decompress || !fileArg) return { lines: [{ kind: 'error', text: 'Usage: gzip -d <file.gz>' }] };
        const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node || node.type !== 'file') return { lines: [{ kind: 'error', text: `gzip: ${fileArg}: No such file` }] };
        if (!fileArg.endsWith('.gz')) {
          return { lines: [{ kind: 'error', text: `gzip: ${fileArg}: unknown suffix -- ignored (rename ke .gz dulu dengan mv)` }] };
        }
        const outPath = abs.slice(0, -3);
        setFile(this.root, outPath, makePlainFile('__BZIP2_STAGE_2__\n[bzip2 archive]', { encoding: 'compressed_chain' }));
        removeNode(this.root, abs);
        return { lines: [{ kind: 'info', text: `Dekompresi gzip selesai -> ${outPath.split('/').pop()}` }] };
      }

      case 'bzip2': {
        const decompress = args.includes('-d');
        const fileArg = args.find((a) => !a.startsWith('-'));
        if (!decompress || !fileArg) return { lines: [{ kind: 'error', text: 'Usage: bzip2 -d <file.bz2>' }] };
        const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node || node.type !== 'file') return { lines: [{ kind: 'error', text: `bzip2: Can't open ${fileArg}` }] };
        if (!fileArg.endsWith('.bz2')) {
          return { lines: [{ kind: 'error', text: `bzip2: ${fileArg} tidak berakhiran .bz2 (gunakan mv ke .bz2)` }] };
        }
        const outPath = abs.slice(0, -4);
        setFile(this.root, outPath, makePlainFile('__TAR_STAGE_3__\n[POSIX tar archive]', { encoding: 'compressed_chain' }));
        removeNode(this.root, abs);
        return { lines: [{ kind: 'info', text: `Dekompresi bzip2 selesai -> ${outPath.split('/').pop()}` }] };
      }

      case 'tar': {
        const fileArg = args[args.length - 1];
        if (!fileArg) return { lines: [{ kind: 'error', text: 'Usage: tar -xf <archive.tar>' }] };
        const abs = normalizePath(this.cwd, fileArg, this.level.homeDir);
        const node = getNode(this.root, abs);
        if (!node || node.type !== 'file') return { lines: [{ kind: 'error', text: `tar: ${fileArg}: Cannot open` }] };
        const outDir = normalizePath(this.cwd, 'data6.txt', this.level.homeDir);
        setFile(
          this.root,
          outDir,
          makePlainFile(`The password is ${BANDIT_PASSWORDS[13]}\n`, { encoding: 'ascii' })
        );
        return { lines: [{ kind: 'success', text: 'Ekstrak arsip selesai -> data6.txt' }] };
      }

      case 'diff': {
        if (args.length < 2) return { lines: [{ kind: 'error', text: 'Usage: diff <file1> <file2>' }] };
        const a1 = getNode(this.root, normalizePath(this.cwd, args[0], this.level.homeDir));
        const a2 = getNode(this.root, normalizePath(this.cwd, args[1], this.level.homeDir));
        if (!a1 || !a2 || a1.type !== 'file' || a2.type !== 'file') {
          return { lines: [{ kind: 'error', text: 'diff: file tidak ditemukan' }] };
        }
        const l1 = (a1.content || '').split('\n');
        const l2 = (a2.content || '').split('\n');
        const out: Omit<TerminalLine, 'id'>[] = [];
        for (let i = 0; i < Math.max(l1.length, l2.length); i++) {
          if (l1[i] !== l2[i]) {
            out.push({ kind: 'output', text: `${i + 1}c${i + 1}` });
            if (l1[i]) out.push({ kind: 'output', text: `< ${l1[i]}` });
            out.push({ kind: 'output', text: '---' });
            if (l2[i]) out.push({ kind: 'success', text: `> ${l2[i]}` });
          }
        }
        return { lines: out };
      }

      case 'md5sum': {
        if (stdin.includes('I am user bandit23')) {
          return { lines: [{ kind: 'output', text: '8ca319486bfbbc3663ea0fbe81326349  -' }] };
        }
        return { lines: [{ kind: 'output', text: 'd41d8cd98f00b204e9800998ecf8427e  -' }] };
      }

      case 'cut': {
        return { lines: [{ kind: 'output', text: stdin.split(/\s+/)[0] || '' }] };
      }

      case 'ssh': {
        const joined = args.join(' ');
        // Bandit 13 -> 14 via key
        if (
          this.level.specialMode === 'ssh_key_login' &&
          joined.includes('sshkey.private') &&
          joined.includes('bandit14')
        ) {
          this.effectiveUser = 'bandit14';
          this.cwd = '/home/bandit14';
          return {
            lines: [
              { kind: 'success', text: 'Authenticated to localhost ([127.0.0.1]:2220) using sshkey.private.' },
              { kind: 'info', text: 'Selamat datang sebagai bandit14! Baca `/etc/bandit_pass/bandit14`.' },
            ],
          };
        }
        // Bandit 16 -> 17 via generated key
        if (
          this.level.specialMode === 'nmap_ssl_31790' &&
          joined.includes('bandit17')
        ) {
          this.effectiveUser = 'bandit17';
          this.cwd = '/home/bandit17';
          return {
            lines: [
              { kind: 'success', text: 'Login sebagai bandit17 berhasil!' },
              { kind: 'info', text: `Password bandit17: ${BANDIT_PASSWORDS[17]}` },
            ],
          };
        }
        // Bandit 18 .bashrc logout trap
        if (this.level.specialMode === 'bashrc_logout' && joined.includes('bandit18')) {
          if (joined.includes('cat readme')) {
            return {
              lines: [
                { kind: 'info', text: 'Menjalankan perintah langsung melewati .bashrc interaktif...' },
                { kind: 'success', text: BANDIT_PASSWORDS[19] },
              ],
            };
          }
          return {
            lines: [
              { kind: 'output', text: 'Byebye !' },
              { kind: 'error', text: 'Connection to localhost closed. (Sesi diputus oleh .bashrc! Berikan perintah di akhir argumen ssh)' },
            ],
          };
        }
        // Bandit 25 more/vim escape
        if (
          this.level.specialMode === 'more_vim_escape' &&
          joined.includes('bandit26')
        ) {
          this.pagerMode = 'more';
          return {
            lines: [
              { kind: 'info', text: '  _                     _ _ _   ____   __   ' },
              { kind: 'info', text: ' | |__   __ _ _ __   __| (_) |_|___ \\ / /_  ' },
              { kind: 'info', text: ' | \'_ \\ / _` | \'_ \\ / _` | | __| __) | \'_ \\ ' },
              { kind: 'output', text: '--More--(0%) [Terminal kecil! Ketik `v` untuk membuka vim]' },
            ],
          };
        }
        return {
          lines: [
            { kind: 'info', text: 'Jika sudah memiliki password target, gunakan `submit <password>` untuk maju ke node berikutnya!' },
          ],
        };
      }

      case 'nc': {
        const joined = args.join(' ');
        // Listener mode for Bandit 20
        if (args.includes('-l') && this.level.specialMode === 'suconnect_port') {
          const portIdx = args.indexOf('-p');
          const port = portIdx >= 0 ? parseInt(args[portIdx + 1], 10) : 4444;
          this.listenerActivePort = port || 4444;
          return {
            lines: [
              {
                kind: 'info',
                text: `[${isBackground ? 'bg' : 'fg'}] Netcat listener aktif di port ${this.listenerActivePort} membawa password bandit20.`,
              },
            ],
          };
        }
        // Bandit 14 port 30000
        if (joined.includes('30000') && this.level.specialMode === 'nc_port_30000') {
          if (stdin.trim() === BANDIT_PASSWORDS[14]) {
            return {
              lines: [
                { kind: 'success', text: 'Correct!' },
                { kind: 'success', text: BANDIT_PASSWORDS[15] },
              ],
            };
          }
          return {
            lines: [
              { kind: 'error', text: 'Wrong! Kirimkan password bandit14 dengan: echo <pass> | nc localhost 30000' },
            ],
          };
        }
        return { lines: [{ kind: 'error', text: 'nc: connection refused on that port' }] };
      }

      case 'openssl': {
        const joined = args.join(' ');
        if (joined.includes('30001') && this.level.specialMode === 'ssl_port_30001') {
          if (stdin.trim() === BANDIT_PASSWORDS[15]) {
            return {
              lines: [
                { kind: 'info', text: 'CONNECTED(00000003) // TLSv1.3 Verified' },
                { kind: 'success', text: 'Correct!' },
                { kind: 'success', text: BANDIT_PASSWORDS[16] },
              ],
            };
          }
          return { lines: [{ kind: 'error', text: 'Wrong! Pipe password bandit15 ke openssl s_client -connect localhost:30001' }] };
        }
        if (joined.includes('31790') && this.level.specialMode === 'nmap_ssl_31790') {
          if (stdin.trim() === BANDIT_PASSWORDS[16]) {
            setFile(this.root, `${this.cwd}/key.priv`, makePlainFile('SIMULATED_B17_KEY'));
            return {
              lines: [
                { kind: 'info', text: 'CONNECTED // TLS Handshake OK' },
                { kind: 'success', text: 'Correct! Mengembalikan private key bandit17 (tersimpan otomatis sebagai key.priv):' },
                { kind: 'success', text: `Password/Token bandit17: ${BANDIT_PASSWORDS[17]}` },
              ],
            };
          }
          return { lines: [{ kind: 'error', text: 'Wrong! Pipe password bandit16 ke port 31790' }] };
        }
        return { lines: [{ kind: 'error', text: 'openssl: port tidak mendukung TLS atau tidak aktif' }] };
      }

      case 'nmap': {
        if (this.level.specialMode === 'nmap_ssl_31790') {
          return {
            lines: [
              { kind: 'info', text: 'Starting Nmap 7.94 // Scanning localhost [1001 ports]' },
              { kind: 'output', text: 'PORT      STATE SERVICE    VERSION' },
              { kind: 'output', text: '31046/tcp open  unknown    echo' },
              { kind: 'output', text: '31518/tcp open  ssl/echo   OpenSSL' },
              { kind: 'output', text: '31691/tcp open  unknown    echo' },
              { kind: 'success', text: '31790/tcp open  ssl/unknown Bandit17 Key Service!' },
              { kind: 'output', text: '31960/tcp open  unknown    echo' },
            ],
          };
        }
        return { lines: [{ kind: 'output', text: 'Nmap scan complete: 0 target ports found in this sector.' }] };
      }

      case './bandit20-do': {
        if (this.level.specialMode !== 'suid_bandit20') {
          return { lines: [{ kind: 'error', text: './bandit20-do: No such file' }] };
        }
        const sub = args.join(' ');
        if (sub === 'id') {
          return { lines: [{ kind: 'output', text: 'uid=11019(bandit19) gid=11019(bandit19) euid=11020(bandit20)' }] };
        }
        if (sub.includes('/etc/bandit_pass/bandit20')) {
          return { lines: [{ kind: 'success', text: BANDIT_PASSWORDS[20] }] };
        }
        return { lines: [{ kind: 'info', text: 'Run as bandit20: ./bandit20-do <command>' }] };
      }

      case './suconnect': {
        if (this.level.specialMode !== 'suconnect_port') {
          return { lines: [{ kind: 'error', text: './suconnect: No such file' }] };
        }
        const port = parseInt(args[0] || '0', 10);
        if (!port || this.listenerActivePort !== port) {
          return {
            lines: [
              {
                kind: 'error',
                text: `suconnect: gagal terhubung ke localhost:${port || '?'} (jalankan \`echo ${BANDIT_PASSWORDS[20]} | nc -l -p 4444 &\` lebih dulu)`,
              },
            ],
          };
        }
        return {
          lines: [
            { kind: 'info', text: `Read: ${BANDIT_PASSWORDS[20]}` },
            { kind: 'success', text: 'Password matched! Mengembalikan password bandit21:' },
            { kind: 'success', text: BANDIT_PASSWORDS[21] },
          ],
        };
      }

      case './bandit27-do': {
        if (this.level.specialMode !== 'suid_bandit27') {
          return { lines: [{ kind: 'error', text: './bandit27-do: No such file' }] };
        }
        if (args.join(' ').includes('/etc/bandit_pass/bandit27')) {
          return { lines: [{ kind: 'success', text: BANDIT_PASSWORDS[27] }] };
        }
        return { lines: [{ kind: 'info', text: 'Run as bandit27: ./bandit27-do <command>' }] };
      }

      case 'git': {
        const sub = args[0];
        if (sub === 'clone') {
          const url = args[1] || '';
          if (!url.includes(`bandit${this.level.level}-git`)) {
            return { lines: [{ kind: 'error', text: 'git clone: repository path tidak valid untuk level ini' }] };
          }
          const repoFiles: Record<string, VfsNode> = {};
          if (this.level.specialMode === 'git_basic') {
            repoFiles['README'] = makePlainFile(`The password to the next level is:\n${BANDIT_PASSWORDS[28]}\n`);
          } else if (this.level.specialMode === 'git_history') {
            repoFiles['README.md'] = makePlainFile(`The password to the next level is:\nxxxxxxxx\n`);
          } else if (this.level.specialMode === 'git_branch') {
            repoFiles['README.md'] = makePlainFile(`No passwords here in master production branch.\n`);
          } else if (this.level.specialMode === 'git_tag') {
            repoFiles['README.md'] = makePlainFile(`Just an ordinary README file.\n`);
          } else if (this.level.specialMode === 'git_push') {
            repoFiles['.gitignore'] = makePlainFile(`*.txt\n`);
            repoFiles['README.md'] = makePlainFile(
              `Push a file named key.txt containing "May I come in?" to receive the next password!\n`
            );
          }
          setFile(this.root, `${this.cwd}/repo`, {
            type: 'dir',
            owner: this.effectiveUser,
            group: this.effectiveUser,
            children: repoFiles,
          });
          return {
            lines: [
              { kind: 'info', text: `Cloning into 'repo'...` },
              { kind: 'success', text: `Receiving objects: 100% (done). Masuk ke folder dengan \`cd repo\`.` },
            ],
          };
        }

        if (!this.cwd.endsWith('/repo')) {
          return { lines: [{ kind: 'error', text: 'fatal: not a git repository (cd repo lebih dulu)' }] };
        }

        if (sub === 'log') {
          if (this.level.specialMode === 'git_history') {
            return {
              lines: [
                { kind: 'info', text: 'commit 9a21f4b8 (HEAD -> master) - Redact sensitive password' },
                { kind: 'output', text: '-The password is: ' + BANDIT_PASSWORDS[29] },
                { kind: 'success', text: '+The password is: xxxxxxxx' },
                { kind: 'info', text: 'commit 3c10d2a1 - Initial commit' },
              ],
            };
          }
          return { lines: [{ kind: 'output', text: 'commit 1a2b3c4d (HEAD) Initial repository commit' }] };
        }

        if (sub === 'branch') {
          if (this.level.specialMode === 'git_branch') {
            return {
              lines: [
                { kind: 'output', text: `* ${this.gitBranch}` },
                { kind: 'output', text: '  remotes/origin/HEAD -> origin/master' },
                { kind: 'info', text: '  remotes/origin/dev' },
                { kind: 'output', text: '  remotes/origin/master' },
              ],
            };
          }
          return { lines: [{ kind: 'output', text: `* ${this.gitBranch}` }] };
        }

        if (sub === 'checkout') {
          const targetBranch = args[1] || '';
          if (this.level.specialMode === 'git_branch' && targetBranch.includes('dev')) {
            this.gitBranch = 'dev';
            setFile(
              this.root,
              `${this.cwd}/README.md`,
              makePlainFile(`Password on dev branch:\n${BANDIT_PASSWORDS[30]}\n`)
            );
            return {
              lines: [
                { kind: 'success', text: `Switched to branch 'dev'. Cek \`cat README.md\`!` },
              ],
            };
          }
          return { lines: [{ kind: 'error', text: `error: pathspec '${targetBranch}' did not match any branch` }] };
        }

        if (sub === 'tag') {
          if (this.level.specialMode === 'git_tag') {
            return { lines: [{ kind: 'info', text: 'secret' }] };
          }
          return { lines: [] };
        }

        if (sub === 'show') {
          const target = args[1] || '';
          if (this.level.specialMode === 'git_history' && target.includes('HEAD~1')) {
            return {
              lines: [
                { kind: 'info', text: 'commit 3c10d2a1' },
                { kind: 'success', text: `+${BANDIT_PASSWORDS[29]}` },
              ],
            };
          }
          if (this.level.specialMode === 'git_tag' && target === 'secret') {
            return {
              lines: [
                { kind: 'info', text: 'tag secret // Tagger: bandit30' },
                { kind: 'success', text: BANDIT_PASSWORDS[31] },
              ],
            };
          }
          return { lines: [{ kind: 'error', text: `fatal: bad object ${target}` }] };
        }

        if (sub === 'add') {
          const force = args.includes('-f');
          const fileTarget = args.find((a) => !a.startsWith('-'));
          if (fileTarget === 'key.txt' && !force) {
            return {
              lines: [
                { kind: 'error', text: 'The following paths are ignored by one of your .gitignore files: key.txt (gunakan git add -f)' },
              ],
            };
          }
          if (fileTarget) this.gitStaged.push(fileTarget);
          return { lines: [{ kind: 'info', text: `Staged ${fileTarget}` }] };
        }

        if (sub === 'commit') {
          if (this.gitStaged.includes('key.txt')) {
            this.gitCommitted = true;
            return { lines: [{ kind: 'success', text: '[master 77e2a10] add key.txt' }] };
          }
          return { lines: [{ kind: 'error', text: 'nothing to commit (stage key.txt dengan git add -f key.txt)' }] };
        }

        if (sub === 'push') {
          if (this.level.specialMode === 'git_push' && this.gitCommitted) {
            const keyNode = getNode(this.root, `${this.cwd}/key.txt`);
            if (keyNode?.content?.trim() === 'May I come in?') {
              return {
                lines: [
                  { kind: 'info', text: 'remote: #### Attempting to validate key.txt ####' },
                  { kind: 'success', text: 'remote: Well done! Here is the password for the next level:' },
                  { kind: 'success', text: `remote: ${BANDIT_PASSWORDS[32]}` },
                ],
              };
            }
            return {
              lines: [{ kind: 'error', text: 'remote: Isi key.txt harus tepat: "May I come in?"' }],
            };
          }
          return { lines: [{ kind: 'error', text: 'Everything up-to-date (commit key.txt terlebih dahulu)' }] };
        }

        return { lines: [{ kind: 'error', text: `git: '${sub}' is not recognized` }] };
      }

      default:
        return {
          lines: [
            {
              kind: 'error',
              text: `bash: ${cmd}: command not found. Ketik \`help\` atau \`hint\` untuk bantuan.`,
            },
          ],
        };
    }
  }
}

function makePlainFile(content: string, opts: Partial<VfsNode> = {}): VfsNode {
  return {
    type: 'file',
    content,
    owner: opts.owner ?? 'bandit',
    group: opts.group ?? 'bandit',
    sizeBytes: content.length,
    encoding: opts.encoding ?? 'ascii',
    executable: opts.executable ?? false,
  };
}
