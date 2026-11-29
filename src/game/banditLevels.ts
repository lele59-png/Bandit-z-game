import { BanditLevel, SectorConfig, VfsNode } from './types';

export const SECTORS: SectorConfig[] = [
  {
    id: 1,
    name: 'SEKTOR 01 // VAULT DASAR',
    subtitle: 'Bandit 00–06: Navigasi Filesystem & Pencarian Linux',
    levelRange: [0, 6],
    accentColor: 0x10b981,
    fogColor: 0x061016,
    ambientHex: '#10b981',
    droneSpeed: 2.8,
    laserSpeed: 1.4,
  },
  {
    id: 2,
    name: 'SEKTOR 02 // KRIPTO & KOMPRESI',
    subtitle: 'Bandit 07–13: Dekoding, Pipe, Hexdump & Arsip',
    levelRange: [7, 13],
    accentColor: 0x06b6d4,
    fogColor: 0x060f1c,
    ambientHex: '#06b6d4',
    droneSpeed: 3.4,
    laserSpeed: 1.8,
  },
  {
    id: 3,
    name: 'SEKTOR 03 // JARINGAN & PORT',
    subtitle: 'Bandit 14–20: Socket, TLS, Port Scan & Privilege',
    levelRange: [14, 20],
    accentColor: 0xf59e0b,
    fogColor: 0x120d06,
    ambientHex: '#f59e0b',
    droneSpeed: 4.0,
    laserSpeed: 2.2,
  },
  {
    id: 4,
    name: 'SEKTOR 04 // OTOMASI & SHELL',
    subtitle: 'Bandit 21–26: Cron Daemon, Checksum & Shell Escape',
    levelRange: [21, 26],
    accentColor: 0xa855f7,
    fogColor: 0x0e0717,
    ambientHex: '#a855f7',
    droneSpeed: 4.5,
    laserSpeed: 2.5,
  },
  {
    id: 5,
    name: 'SEKTOR 05 // GIT FORENSIK & INTI',
    subtitle: 'Bandit 27–33: Git Audit, UpperShell & Citadel Core',
    levelRange: [27, 33],
    accentColor: 0xf43f5e,
    fogColor: 0x14060b,
    ambientHex: '#f43f5e',
    droneSpeed: 5.0,
    laserSpeed: 2.9,
  },
];

// Deterministic puzzle tokens for Bandit 0 -> 34 progression
export const BANDIT_PASSWORDS: Record<number, string> = {
  0: 'bandit0',
  1: 'boJ9jbbUNNfktd78OOpsqOltutMc3MY1',
  2: 'CV1DtqXWVFXTvM2F0k09SHz0YwRINYA9',
  3: 'UmHadQclWmgdLOKQ3YNgjWxGoRMb5luK',
  4: 'pIwrPrtPN36QITSp3EQaw936yaFoFgAB',
  5: 'koReBOKuIDDepwhWk7jZC0RTdopnAYKh',
  6: 'DXjZPULLxYr17uwoI01bNLQbtFemEgo7',
  7: 'HKBPTKQnIay4Fw76bEy8PVxKEDZPT325',
  8: 'cvX2JJa4CFALtqS87jk27qwqGhBM9plV',
  9: 'UsvVyFSfZZWbi6wgC7dAFyFuR6jQQUhR',
  10: 'truKLdjsbJ5g7yyJ2X2R0o3a5HQJFuLk',
  11: 'IFukwKGsFW8MOq3IRFqrxE1hxTNEbUPR',
  12: '5Te8Y4drgCRfCx8ugdwuEX8KFC6k2EUu',
  13: '8ZjyCRiBWFYco3991eD47f9aD6p9',
  14: '4wcYUJFw0k0XLShlDzztnTBHiqxU3b3e',
  15: 'BfMYroe26WYalil77FoDi9qh59eK5xNr',
  16: 'cluFn7wTiGryunymYOu4RcffSxQluehd',
  17: 'xLYHr006377v9806y65079434v9y863w',
  18: 'kfBf3eYk5BPBRzwjqutbbfE887SVc5Yd',
  19: 'IueksS7Ubh8G3DCwVzrTd8rAVOwq3M5x',
  20: 'GbKksEFF4yrVs6il55v6sY5aV525a19r',
  21: 'gE269g2h3mw3pwgrj0Fr9U27h8B7s8P5',
  22: 'Yk7owGAcWjwMVRwrTesJEwB7WVOiILLI',
  23: 'jc1udXuA1tiHqjIsL8yaapX5XIAI6i0n',
  24: 'UoMYTrfrBFHyQXmg6gzctqAwOmw1IohZ',
  25: 'uNG9O58gUE7snukf3bvZ0rxhtnjzSGzG',
  26: '5czgV9L3Xx8JPOyRbXh6lQbmIOWvPT6Z',
  27: '3ba3118a22e93127a4ed485be72ef5ea',
  28: '0ef186ac70e04ea33b4c1853d2526fa2',
  29: 'bbc96594b4e001778eee9975372716b2',
  30: '5b90576bedb2cc04c86a9e924ce42faf',
  31: '47e603bb428404d265f59c42920d81e5',
  32: '56a9bf19c63d650ce78e6ec0354ee45e',
  33: 'c9c3199ddf4121b10cf581a98d51caee',
  34: 'OTW_CITADEL_ROOT_MASTER_2026',
};

function makeFile(
  content: string,
  opts: Partial<VfsNode> = {}
): VfsNode {
  return {
    type: 'file',
    content,
    owner: opts.owner ?? 'bandit',
    group: opts.group ?? 'bandit',
    sizeBytes: opts.sizeBytes ?? content.length,
    executable: opts.executable ?? false,
    encoding: opts.encoding ?? 'ascii',
    hidden: opts.hidden ?? false,
  };
}

function makeDir(children: Record<string, VfsNode>, owner = 'bandit'): VfsNode {
  return {
    type: 'dir',
    owner,
    group: owner,
    children,
  };
}

function rot13(str: string): string {
  return str.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function makeBaseHome(levelNum: number, extra: Record<string, VfsNode>): Record<string, VfsNode> {
  const user = `bandit${levelNum}`;
  const nextPass = BANDIT_PASSWORDS[levelNum + 1];
  return {
    home: makeDir({
      [user]: makeDir(extra, user),
    }),
    etc: makeDir({
      bandit_pass: makeDir({
        [user]: makeFile(BANDIT_PASSWORDS[levelNum] + '\n', { owner: user, group: user }),
        [`bandit${levelNum + 1}`]: makeFile(nextPass + '\n', {
          owner: `bandit${levelNum + 1}`,
          group: `bandit${levelNum + 1}`,
        }),
      }),
    }),
    tmp: makeDir({}),
    var: makeDir({
      spool: makeDir({}),
    }),
    usr: makeDir({
      bin: makeDir({}),
    }),
  };
}

export const BANDIT_LEVELS: BanditLevel[] = [
  // ================= SECTOR 1: BANDIT 0 - 6 =================
  {
    level: 0,
    sectorId: 1,
    title: 'Bandit 00 -> 01: File Pertama',
    goalId: 'Baca file readme di direktori home',
    briefing:
      'Selamat datang di Vault Dasar. Password untuk Bandit Level 1 tersimpan di dalam file bernama "readme" pada direktori home kamu. Gunakan terminal laptop untuk membacanya lalu autentikasi ke node berikutnya.',
    commandsSuggested: ['ls', 'cat readme', 'submit <password>'],
    hints: [
      'Ketik `ls` untuk melihat daftar file di direktori saat ini.',
      'Gunakan `cat readme` untuk menampilkan isi file tersebut.',
      'Salin password yang muncul lalu jalankan `submit <password>` atau klik tombol Autentikasi di bawah.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[0],
    password: BANDIT_PASSWORDS[1],
    homeDir: '/home/bandit0',
    vfsRoot: makeBaseHome(0, {
      readme: makeFile(
        `Selamat datang di OverTheWire Bandit!\nPassword untuk bandit1 adalah:\n${BANDIT_PASSWORDS[1]}\n`
      ),
    }),
  },
  {
    level: 1,
    sectorId: 1,
    title: 'Bandit 01 -> 02: Nama File Dash (-)',
    goalId: 'Baca file yang bernama "-" (tanda hubung)',
    briefing:
      'File berisi password di direktori home ini bernama "-" (satu karakter dash). Di Linux, perintah seperti `cat -` akan membaca dari standard input, bukan file.',
    commandsSuggested: ['ls -la', 'cat ./-', 'cat < -'],
    hints: [
      'Gunakan `ls` untuk melihat file `-` di direktori home.',
      'Karena `-` dianggap opsi stdin, tambahkan path relatif `./` di depannya.',
      'Jalankan `cat ./-` atau `cat < -` untuk membaca isinya.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[1],
    password: BANDIT_PASSWORDS[2],
    homeDir: '/home/bandit1',
    vfsRoot: makeBaseHome(1, {
      '-': makeFile(`${BANDIT_PASSWORDS[2]}\n`, { owner: 'bandit1' }),
    }),
  },
  {
    level: 2,
    sectorId: 1,
    title: 'Bandit 02 -> 03: Spasi dalam Nama File',
    goalId: 'Baca file "--spaces in this filename--"',
    briefing:
      'Password berada di dalam file bernama `--spaces in this filename--`. Terminal memisahkan argumen berdasarkan spasi dan tanda `--` dianggap akhir opsi.',
    commandsSuggested: ['ls', 'cat ./"--spaces in this filename--"'],
    hints: [
      'Gunakan tanda kutip atau backslash `\\` agar spasi tidak memecah nama file.',
      'Tambahkan `./` di depan karena nama file dimulai dengan `--`.',
      'Jalankan `cat "./--spaces in this filename--"` atau `cat -- "--spaces in this filename--"`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[2],
    password: BANDIT_PASSWORDS[3],
    homeDir: '/home/bandit2',
    vfsRoot: makeBaseHome(2, {
      '--spaces in this filename--': makeFile(`${BANDIT_PASSWORDS[3]}\n`, { owner: 'bandit2' }),
    }),
  },
  {
    level: 3,
    sectorId: 1,
    title: 'Bandit 03 -> 04: File Tersembunyi',
    goalId: 'Temukan file tersembunyi di dalam folder inhere',
    briefing:
      'Password level 4 disembunyikan di dalam folder `inhere`. File berawalan titik (.) di Linux tidak muncul pada perintah `ls` biasa.',
    commandsSuggested: ['cd inhere', 'ls -la', 'cat ...Hiding-From-You'],
    hints: [
      'Masuk ke direktori dengan `cd inhere`.',
      'Gunakan `ls -la` atau `ls -a` untuk menampilkan file tersembunyi.',
      'Baca file tersebut dengan `cat ...Hiding-From-You`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[3],
    password: BANDIT_PASSWORDS[4],
    homeDir: '/home/bandit3',
    vfsRoot: makeBaseHome(3, {
      inhere: makeDir({
        '...Hiding-From-You': makeFile(`${BANDIT_PASSWORDS[4]}\n`, { hidden: true }),
      }),
    }),
  },
  {
    level: 4,
    sectorId: 1,
    title: 'Bandit 04 -> 05: Hanya Satu yang Bisa Dibaca',
    goalId: 'Identifikasi satu-satunya file ASCII text di inhere/',
    briefing:
      'Di dalam folder `inhere` terdapat sepuluh file (`-file00` hingga `-file09`), namun hampir semuanya berisi data biner acak. Hanya satu file yang berupa teks human-readable.',
    commandsSuggested: ['file ./inhere/*', 'cat ./inhere/-file07'],
    hints: [
      'Gunakan perintah `file ./inhere/*` untuk memeriksa tipe setiap file sekaligus.',
      'Cari file yang bertipe `ASCII text`.',
      'Baca `-file07` menggunakan `cat ./inhere/-file07`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[4],
    password: BANDIT_PASSWORDS[5],
    homeDir: '/home/bandit4',
    vfsRoot: makeBaseHome(4, {
      inhere: makeDir({
        '-file00': makeFile('\x00\x9f\x12BIN_NOISE_DATA\xff\x81', { encoding: 'binary' }),
        '-file01': makeFile('\x1b\x44RAW_BINARY_STREAM\x02\xee', { encoding: 'binary' }),
        '-file02': makeFile('\x7fELF_CORRUPT_CHUNK\x00\x11', { encoding: 'binary' }),
        '-file03': makeFile('\xfe\xed\xfa\xceHEX_GARBAGE\x99', { encoding: 'binary' }),
        '-file04': makeFile('\x89PNG\r\nBINARY_BLOB\x1a\n', { encoding: 'binary' }),
        '-file05': makeFile('\xca\xfe\xba\xbeNOISE_05\x00', { encoding: 'binary' }),
        '-file06': makeFile('\xde\xad\xbe\xefNOISE_06\x01', { encoding: 'binary' }),
        '-file07': makeFile(`${BANDIT_PASSWORDS[5]}\n`, { encoding: 'ascii' }),
        '-file08': makeFile('\x11\x22\x33BINARY_08\x44', { encoding: 'binary' }),
        '-file09': makeFile('\xaa\xbb\xccBINARY_09\xdd', { encoding: 'binary' }),
      }),
    }),
  },
  {
    level: 5,
    sectorId: 1,
    title: 'Bandit 05 -> 06: Pencarian Berdasarkan Properti',
    goalId: 'Cari file 1033 bytes, human-readable, non-executable di inhere/',
    briefing:
      'Direktori `inhere` kini berisi banyak subdirektori (`maybehere00` .. `maybehere07`). Target kamu adalah file yang bersifat human-readable, berukuran tepat 1033 bytes, dan TIDAK executable.',
    commandsSuggested: ['find inhere -type f -size 1033c ! -executable', 'cat <path>'],
    hints: [
      'Gunakan `find inhere -type f -size 1033c` untuk mencari file berukuran 1033 byte.',
      'Tambahkan `! -executable` pada perintah `find` untuk mengecualikan file executable.',
      'Jalankan `cat inhere/maybehere07/.file2` setelah menemukannya.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[5],
    password: BANDIT_PASSWORDS[6],
    homeDir: '/home/bandit5',
    vfsRoot: makeBaseHome(5, {
      inhere: makeDir({
        maybehere00: makeDir({
          '-file1': makeFile('junk data...', { sizeBytes: 512 }),
          '.file1': makeFile('exec decoy...', { sizeBytes: 1033, executable: true }),
        }),
        maybehere03: makeDir({
          spaces: makeFile('binary decoy...', { sizeBytes: 1033, encoding: 'binary' }),
        }),
        maybehere07: makeDir({
          '.file2': makeFile(`${BANDIT_PASSWORDS[6]}\n`, {
            sizeBytes: 1033,
            executable: false,
            hidden: true,
          }),
        }),
      }),
    }),
  },
  {
    level: 6,
    sectorId: 1,
    title: 'Bandit 06 -> 07: Pencarian Global System',
    goalId: 'Cari file di seluruh sistem milik bandit7, grup bandit6, 33 bytes',
    briefing:
      'Password tersimpan di suatu tempat di seluruh filesystem server! File tersebut dimiliki oleh user `bandit7`, grup `bandit6`, dan berukuran tepat 33 bytes.',
    commandsSuggested: ['find / -user bandit7 -group bandit6 -size 33c 2>/dev/null'],
    hints: [
      'Mulai pencarian dari root `/` menggunakan `find /`.',
      'Filter dengan `-user bandit7 -group bandit6 -size 33c` dan buang error dengan `2>/dev/null`.',
      'File berada di `/var/lib/dpkg/info/bandit7.password`. Baca dengan `cat`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[6],
    password: BANDIT_PASSWORDS[7],
    homeDir: '/home/bandit6',
    vfsRoot: {
      ...makeBaseHome(6, {}),
      var: makeDir({
        lib: makeDir({
          dpkg: makeDir({
            info: makeDir({
              'bandit7.password': makeFile(`${BANDIT_PASSWORDS[7]}\n`, {
                owner: 'bandit7',
                group: 'bandit6',
                sizeBytes: 33,
              }),
            }),
          }),
        }),
      }),
    },
  },

  // ================= SECTOR 2: BANDIT 7 - 13 =================
  {
    level: 7,
    sectorId: 2,
    title: 'Bandit 07 -> 08: Menyaring Kata Kunci (grep)',
    goalId: 'Temukan password di samping kata "millionth" pada data.txt',
    briefing:
      'Memasuki Sektor Kripto. File `data.txt` berisi ribuan baris kamus kata acak. Password untuk Bandit 8 terletak tepat di sebelah kata `millionth`.',
    commandsSuggested: ['grep millionth data.txt'],
    hints: [
      'Membaca seluruh `data.txt` dengan `cat` terlalu panjang.',
      'Gunakan `grep` untuk mencari pola kata di dalam file.',
      'Jalankan `grep millionth data.txt`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[7],
    password: BANDIT_PASSWORDS[8],
    homeDir: '/home/bandit7',
    vfsRoot: makeBaseHome(7, {
      'data.txt': makeFile(
        [
          'aardvark   9928311a',
          'abacus     1120938b',
          'cybervault 8827162c',
          'firewall   4451920d',
          `millionth  ${BANDIT_PASSWORDS[8]}`,
          'overwire   3312098e',
          'terminal   7741239f',
          'zeroday    6610923g',
        ].join('\n') + '\n'
      ),
    }),
  },
  {
    level: 8,
    sectorId: 2,
    title: 'Bandit 08 -> 09: Baris Unik (sort & uniq)',
    goalId: 'Temukan satu baris yang hanya muncul satu kali di data.txt',
    briefing:
      'Semua baris di `data.txt` muncul berulang kali, KECUALI satu baris unik yang merupakan password untuk level berikutnya.',
    commandsSuggested: ['sort data.txt | uniq -u'],
    hints: [
      'Perintah `uniq` hanya mendeteksi duplikat jika baris-barisnya berdekatan.',
      'Urutkan dulu dengan `sort data.txt` lalu pipe `|` ke `uniq -u`.',
      'Jalankan `sort data.txt | uniq -u`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[8],
    password: BANDIT_PASSWORDS[9],
    homeDir: '/home/bandit8',
    vfsRoot: makeBaseHome(8, {
      'data.txt': makeFile(
        [
          'x9A2kLmPqR7vT1wZ0yB3cN5mQ8sD4fG6',
          'K7pL2mN9qR4sT6vW8xY1zA3bC5dE7fG9',
          'x9A2kLmPqR7vT1wZ0yB3cN5mQ8sD4fG6',
          BANDIT_PASSWORDS[9],
          'Z1x2C3v4B5n6M7a8S9d0F1g2H3j4K5l6',
          'K7pL2mN9qR4sT6vW8xY1zA3bC5dE7fG9',
          'Z1x2C3v4B5n6M7a8S9d0F1g2H3j4K5l6',
        ].join('\n') + '\n'
      ),
    }),
  },
  {
    level: 9,
    sectorId: 2,
    title: 'Bandit 09 -> 10: Ekstrak String Biner',
    goalId: 'Cari string teks di data.txt yang diawali beberapa tanda "="',
    briefing:
      '`data.txt` penuh dengan data biner yang korup. Password berada di antara beberapa string yang dapat dibaca manusia dan diawali oleh beberapa karakter `=`.',
    commandsSuggested: ['strings data.txt | grep ==='],
    hints: [
      'Gunakan perintah `strings` untuk mengekstrak teks ASCII dari file biner.',
      'Pipe hasilnya ke `grep ==` untuk menyaring baris dengan tanda sama dengan.',
      'Jalankan `strings data.txt | grep ===`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[9],
    password: BANDIT_PASSWORDS[10],
    homeDir: '/home/bandit9',
    vfsRoot: makeBaseHome(9, {
      'data.txt': makeFile(
        `\x00\x01\x02BINARY_CORRUPT_HEADER\xff\xfe\n=== the\n\x12\x34NOISE\n========== password\n\x88\x99\n========== is\n\xaa\xbb\n========== ${BANDIT_PASSWORDS[10]}\n\x00\xffEND`,
        { encoding: 'binary' }
      ),
    }),
  },
  {
    level: 10,
    sectorId: 2,
    title: 'Bandit 10 -> 11: Dekode Base64',
    goalId: 'Dekode data.txt yang terenkode Base64',
    briefing:
      'File `data.txt` berisi string yang telah di-encode menggunakan Base64. Dekode isinya untuk mendapatkan password Bandit 11.',
    commandsSuggested: ['cat data.txt', 'base64 -d data.txt'],
    hints: [
      'Lihat isi file terlebih dahulu dengan `cat data.txt`.',
      'Gunakan utilitas `base64` dengan flag `-d` (decode).',
      'Jalankan `base64 -d data.txt`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[10],
    password: BANDIT_PASSWORDS[11],
    homeDir: '/home/bandit10',
    vfsRoot: makeBaseHome(10, {
      'data.txt': makeFile(
        btoa(`The password is ${BANDIT_PASSWORDS[11]}`) + '\n',
        { encoding: 'base64' }
      ),
    }),
  },
  {
    level: 11,
    sectorId: 2,
    title: 'Bandit 11 -> 12: Sandi ROT13 (tr)',
    goalId: 'Dekode teks ROT13 di data.txt menggunakan perintah tr',
    briefing:
      'Seluruh huruf alfabet (A-Z, a-z) di dalam `data.txt` telah digeser sejauh 13 posisi (ROT13). Gunakan transliterasi karakter `tr` untuk memulihkannya.',
    commandsSuggested: ["cat data.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m'"],
    hints: [
      'Lihat teks sandi dengan `cat data.txt`.',
      'ROT13 menggeser A-M menjadi N-Z dan sebaliknya.',
      "Jalankan `cat data.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m'`.",
    ],
    currentUserPassword: BANDIT_PASSWORDS[11],
    password: BANDIT_PASSWORDS[12],
    homeDir: '/home/bandit11',
    vfsRoot: makeBaseHome(11, {
      'data.txt': makeFile(
        rot13(`The password is ${BANDIT_PASSWORDS[12]}`) + '\n',
        { encoding: 'rot13' }
      ),
    }),
  },
  {
    level: 12,
    sectorId: 2,
    title: 'Bandit 12 -> 13: Hexdump & Kompresi Berlapis',
    goalId: 'Balikkan hexdump lalu ekstrak gzip/bzip2/tar berulang kali',
    briefing:
      'File `data.txt` adalah hexdump dari file yang telah dikompresi berkali-kali (gzip -> bzip2 -> tar). Ubah kembali ke biner menggunakan `xxd -r`, cek tipe filenya dengan `file`, lalu dekompresi berurutan!',
    commandsSuggested: [
      'mkdir /tmp/work && cp data.txt /tmp/work/',
      'xxd -r data.txt > data.bin',
      'file data.bin',
      'gzip -d / bzip2 -d / tar -xf',
    ],
    hints: [
      'Jalankan `xxd -r data.txt > data.gz` lalu cek dengan `file data.gz`.',
      'Ikuti tipe arsip: ganti ekstensi/dekompresi dengan `gzip -d`, `bzip2 -d`, dan `tar -xf` secara bertahap.',
      'Setelah layer terakhir terbuka (`data6.txt`), baca isinya dengan `cat`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[12],
    password: BANDIT_PASSWORDS[13],
    homeDir: '/home/bandit12',
    vfsRoot: makeBaseHome(12, {
      'data.txt': makeFile(
        '00000000: 1f8b 0808 1a2b 3c4d 0203 6461 7461 322e  .....+<M..data2.\n00000010: 627a 3200 425a 6839 3141 5926 5359 7a9f  bz2.BZh91AY&SYz.\n',
        { encoding: 'hexdump' }
      ),
    }),
  },
  {
    level: 13,
    sectorId: 2,
    title: 'Bandit 13 -> 14: Kunci SSH Privat',
    goalId: 'Login ke bandit14@localhost menggunakan file sshkey.private',
    briefing:
      'Di direktori home tidak ada file password, melainkan file kunci autentikasi `sshkey.private`. Gunakan kunci tersebut untuk masuk ke akun `bandit14` di port 2220 dan baca `/etc/bandit_pass/bandit14`.',
    commandsSuggested: [
      'ls -la',
      'ssh -i sshkey.private bandit14@localhost -p 2220',
      'cat /etc/bandit_pass/bandit14',
    ],
    hints: [
      'Gunakan flag `-i` pada `ssh` untuk menentukan file identity key.',
      'Jalankan `ssh -i sshkey.private bandit14@localhost -p 2220`.',
      'Setelah masuk sebagai bandit14, jalankan `cat /etc/bandit_pass/bandit14`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[13],
    password: BANDIT_PASSWORDS[14],
    homeDir: '/home/bandit13',
    specialMode: 'ssh_key_login',
    vfsRoot: makeBaseHome(13, {
      'sshkey.private': makeFile(
        '--- SIMULATED OTW BANDIT14 IDENTITY KEY ---\nKEY-ID: OTW-B14-ACCESS-TOKEN\n--- END IDENTITY KEY ---\n'
      ),
    }),
  },

  // ================= SECTOR 3: BANDIT 14 - 20 =================
  {
    level: 14,
    sectorId: 3,
    title: 'Bandit 14 -> 15: Socket TCP Port 30000',
    goalId: 'Kirim password saat ini ke localhost port 30000 via netcat',
    briefing:
      'Memasuki Sektor Jaringan. Layanan daemon sedang mendengarkan di `localhost` port `30000`. Kirimkan password level 14 saat ini ke port tersebut untuk menerima password level 15.',
    commandsSuggested: [
      'cat /etc/bandit_pass/bandit14',
      `echo ${BANDIT_PASSWORDS[14]} | nc localhost 30000`,
    ],
    hints: [
      'Cek password kamu saat ini di `/etc/bandit_pass/bandit14`.',
      'Gunakan `nc` (netcat) untuk terhubung ke `localhost 30000`.',
      `Jalankan: echo ${BANDIT_PASSWORDS[14]} | nc localhost 30000`,
    ],
    currentUserPassword: BANDIT_PASSWORDS[14],
    password: BANDIT_PASSWORDS[15],
    homeDir: '/home/bandit14',
    specialMode: 'nc_port_30000',
    vfsRoot: makeBaseHome(14, {}),
  },
  {
    level: 15,
    sectorId: 3,
    title: 'Bandit 15 -> 16: Koneksi Terenkripsi SSL/TLS',
    goalId: 'Kirim password saat ini ke port 30001 menggunakan OpenSSL',
    briefing:
      'Port `30001` di `localhost` mewajibkan koneksi terenkripsi SSL/TLS. Netcat biasa akan ditolak; gunakan `openssl s_client` untuk mengirimkan password level 15.',
    commandsSuggested: [
      `echo ${BANDIT_PASSWORDS[15]} | openssl s_client -connect localhost:30001 -quiet`,
    ],
    hints: [
      'Gunakan `openssl s_client -connect localhost:30001` untuk membuka terowongan TLS.',
      'Pipe password bandit15 ke perintah tersebut.',
      `Jalankan: echo ${BANDIT_PASSWORDS[15]} | openssl s_client -connect localhost:30001`,
    ],
    currentUserPassword: BANDIT_PASSWORDS[15],
    password: BANDIT_PASSWORDS[16],
    homeDir: '/home/bandit15',
    specialMode: 'ssl_port_30001',
    vfsRoot: makeBaseHome(15, {}),
  },
  {
    level: 16,
    sectorId: 3,
    title: 'Bandit 16 -> 17: Port Scanning (nmap) + SSL',
    goalId: 'Pindai port 31000-32000, temukan layanan SSL yang membalas dengan key',
    briefing:
      'Sebuah layanan tersembunyi mendengarkan di antara port `31000` sampai `32000` pada `localhost`. Gunakan `nmap` untuk memindai port yang terbuka dan mendukung SSL, lalu kirim password bandit16 untuk mendapatkan kunci login bandit17!',
    commandsSuggested: [
      'nmap -sV -p 31000-32000 localhost',
      `echo ${BANDIT_PASSWORDS[16]} | openssl s_client -connect localhost:31790`,
      'ssh -i key.priv bandit17@localhost -p 2220',
    ],
    hints: [
      'Pindai rentang port dengan `nmap -p 31000-32000 localhost`.',
      'Dari port yang terbuka, port `31790` menjalankan layanan SSL echo/key.',
      `Kirim password bandit16 ke port 31790 via openssl, lalu login atau cat /etc/bandit_pass/bandit17.`,
    ],
    currentUserPassword: BANDIT_PASSWORDS[16],
    password: BANDIT_PASSWORDS[17],
    homeDir: '/home/bandit16',
    specialMode: 'nmap_ssl_31790',
    vfsRoot: makeBaseHome(16, {}),
  },
  {
    level: 17,
    sectorId: 3,
    title: 'Bandit 17 -> 18: Komparasi File (diff)',
    goalId: 'Bandingkan passwords.old dan passwords.new untuk menemukan baris baru',
    briefing:
      'Terdapat dua file daftar sandi: `passwords.old` dan `passwords.new`. Password untuk `bandit18` adalah satu-satunya baris yang berubah pada `passwords.new`.',
    commandsSuggested: ['diff passwords.old passwords.new'],
    hints: [
      'Jangan membandingkan secara manual—gunakan utilitas `diff`.',
      'Jalankan `diff passwords.old passwords.new`.',
      'Baris yang diawali tanda `>` adalah nilai baru di `passwords.new`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[17],
    password: BANDIT_PASSWORDS[18],
    homeDir: '/home/bandit17',
    vfsRoot: makeBaseHome(17, {
      'passwords.old': makeFile(
        'alpha111\nbeta222\ngamma333\nOLD_DEPRECATED_PASS_991\ndelta444\nepsilon555\n'
      ),
      'passwords.new': makeFile(
        `alpha111\nbeta222\ngamma333\n${BANDIT_PASSWORDS[18]}\ndelta444\nepsilon555\n`
      ),
    }),
  },
  {
    level: 18,
    sectorId: 3,
    title: 'Bandit 18 -> 19: Jebakan .bashrc Auto-Logout',
    goalId: 'Baca file readme meski .bashrc langsung menutup sesi interaktif',
    briefing:
      'Seseorang memodifikasi `.bashrc` milik `bandit18` sehingga sesi SSH langsung keluar dengan pesan "Byebye!". Eksekusi perintah langsung lewat argumen SSH untuk membaca `readme` sebelum shell interaktif berjalan!',
    commandsSuggested: ['ssh bandit18@localhost -p 2220 "cat readme"'],
    hints: [
      'Jika kamu login SSH biasa ke bandit18, sesi langsung terputus.',
      'Kamu bisa menuliskan perintah di akhir argumen `ssh` agar langsung dieksekusi.',
      'Jalankan: `ssh bandit18@localhost -p 2220 "cat readme"`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[18],
    password: BANDIT_PASSWORDS[19],
    homeDir: '/home/bandit18',
    specialMode: 'bashrc_logout',
    vfsRoot: makeBaseHome(18, {
      '.bashrc': makeFile('echo "Byebye !"\nexit 0\n', { hidden: true }),
      readme: makeFile(`${BANDIT_PASSWORDS[19]}\n`),
    }),
  },
  {
    level: 19,
    sectorId: 3,
    title: 'Bandit 19 -> 20: Biner SetUID',
    goalId: 'Gunakan ./bandit20-do untuk membaca /etc/bandit_pass/bandit20',
    briefing:
      'Biner `./bandit20-do` memiliki bit SetUID milik `bandit20`, artinya perintah apa pun yang dijalankan melaluinya akan dieksekusi dengan hak akses `bandit20`.',
    commandsSuggested: ['./bandit20-do id', './bandit20-do cat /etc/bandit_pass/bandit20'],
    hints: [
      'Cek hak akses biner dengan `ls -la`.',
      'Jalankan `./bandit20-do id` untuk melihat bahwa euid berubah menjadi bandit20.',
      'Jalankan `./bandit20-do cat /etc/bandit_pass/bandit20`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[19],
    password: BANDIT_PASSWORDS[20],
    homeDir: '/home/bandit19',
    specialMode: 'suid_bandit20',
    vfsRoot: makeBaseHome(19, {
      'bandit20-do': makeFile('[ELF SETUID BINARY -> bandit20]', {
        executable: true,
        owner: 'bandit20',
      }),
    }),
  },
  {
    level: 20,
    sectorId: 3,
    title: 'Bandit 20 -> 21: Loopback Listener & suconnect',
    goalId: 'Buka listener netcat dengan password bandit20 lalu panggil ./suconnect',
    briefing:
      'Biner `./suconnect <port>` akan terhubung ke `localhost:<port>`, membaca baris yang dikirim, dan jika cocok dengan password bandit20 saat ini, ia akan membalas dengan password bandit21.',
    commandsSuggested: [
      `echo ${BANDIT_PASSWORDS[20]} | nc -l -p 4444 &`,
      './suconnect 4444',
    ],
    hints: [
      'Jalankan listener netcat di background dengan `&` yang mengirimkan password bandit20.',
      `Contoh: echo ${BANDIT_PASSWORDS[20]} | nc -l -p 4444 &`,
      'Kemudian jalankan `./suconnect 4444` untuk memicu verifikasi.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[20],
    password: BANDIT_PASSWORDS[21],
    homeDir: '/home/bandit20',
    specialMode: 'suconnect_port',
    vfsRoot: makeBaseHome(20, {
      suconnect: makeFile('[ELF SETUID BINARY -> suconnect]', {
        executable: true,
        owner: 'bandit21',
      }),
    }),
  },

  // ================= SECTOR 4: BANDIT 21 - 26 =================
  {
    level: 21,
    sectorId: 4,
    title: 'Bandit 21 -> 22: Investigasi Cron Job',
    goalId: 'Baca konfigurasi /etc/cron.d/cronjob_bandit22 dan file outputnya',
    briefing:
      'Memasuki Sektor Otomasi. Sebuah tugas terjadwal (`cron`) berjalan rutin di sistem. Periksa `/etc/cron.d/` untuk menemukan skrip yang dijalankan oleh `bandit22` dan temukan di mana ia menyimpan password.',
    commandsSuggested: [
      'ls -la /etc/cron.d',
      'cat /etc/cron.d/cronjob_bandit22',
      'cat /usr/bin/cronjob_bandit22.sh',
      'cat /tmp/t7O6lds9S0RqQh9aMcz6ShpAoZKF7fgv',
    ],
    hints: [
      'Lihat isi `/etc/cron.d/cronjob_bandit22` untuk mengetahui lokasi skrip.',
      'Baca skrip `/usr/bin/cronjob_bandit22.sh` dengan `cat`.',
      'Baca file output di `/tmp/t7O6lds9S0RqQh9aMcz6ShpAoZKF7fgv`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[21],
    password: BANDIT_PASSWORDS[22],
    homeDir: '/home/bandit21',
    specialMode: 'cron_22',
    vfsRoot: {
      ...makeBaseHome(21, {}),
      etc: makeDir({
        ...makeBaseHome(21, {}).etc.children,
        'cron.d': makeDir({
          cronjob_bandit22: makeFile(
            '@reboot bandit22 /usr/bin/cronjob_bandit22.sh &> /dev/null\n* * * * * bandit22 /usr/bin/cronjob_bandit22.sh &> /dev/null\n'
          ),
        }),
      }),
      usr: makeDir({
        bin: makeDir({
          'cronjob_bandit22.sh': makeFile(
            '#!/bin/bash\nchmod 644 /tmp/t7O6lds9S0RqQh9aMcz6ShpAoZKF7fgv\ncat /etc/bandit_pass/bandit22 > /tmp/t7O6lds9S0RqQh9aMcz6ShpAoZKF7fgv\n',
            { executable: true }
          ),
        }),
      }),
      tmp: makeDir({
        t7O6lds9S0RqQh9aMcz6ShpAoZKF7fgv: makeFile(`${BANDIT_PASSWORDS[22]}\n`),
      }),
    },
  },
  {
    level: 22,
    sectorId: 4,
    title: 'Bandit 22 -> 23: Nama File Hash MD5',
    goalId: 'Hitung hash MD5 dari "I am user bandit23" untuk membaca file di /tmp',
    briefing:
      'Skrip `cronjob_bandit23.sh` membuat nama file di `/tmp/` menggunakan hash MD5 dari string `"I am user $myname"`. Hitung target hash untuk `bandit23` dan baca filenya.',
    commandsSuggested: [
      'cat /usr/bin/cronjob_bandit23.sh',
      'echo I am user bandit23 | md5sum',
      'cat /tmp/8ca319486bfbbc3663ea0fbe81326349',
    ],
    hints: [
      'Periksa logika skrip di `/usr/bin/cronjob_bandit23.sh`.',
      'Jalankan `echo I am user bandit23 | md5sum` untuk mendapatkan nama file target.',
      'Baca `/tmp/8ca319486bfbbc3663ea0fbe81326349`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[22],
    password: BANDIT_PASSWORDS[23],
    homeDir: '/home/bandit22',
    specialMode: 'cron_23',
    vfsRoot: {
      ...makeBaseHome(22, {}),
      etc: makeDir({
        ...makeBaseHome(22, {}).etc.children,
        'cron.d': makeDir({
          cronjob_bandit23: makeFile(
            '* * * * * bandit23 /usr/bin/cronjob_bandit23.sh &> /dev/null\n'
          ),
        }),
      }),
      usr: makeDir({
        bin: makeDir({
          'cronjob_bandit23.sh': makeFile(
            '#!/bin/bash\nmyname=$(whoami)\nmytarget=$(echo I am user $myname | md5sum | cut -d " " -f 1)\necho "Copying passwordfile /etc/bandit_pass/$myname to /tmp/$mytarget"\ncat /etc/bandit_pass/$myname > /tmp/$mytarget\n',
            { executable: true }
          ),
        }),
      }),
      tmp: makeDir({
        '8ca319486bfbbc3663ea0fbe81326349': makeFile(`${BANDIT_PASSWORDS[23]}\n`),
      }),
    },
  },
  {
    level: 23,
    sectorId: 4,
    title: 'Bandit 23 -> 24: Injeksi Skrip Spool Cron',
    goalId: 'Tulis skrip ke /var/spool/bandit24/foo untuk menyalin password bandit24',
    briefing:
      'Cronjob `bandit24` mengeksekusi setiap skrip yang diletakkan di `/var/spool/bandit24/foo/` lalu menghapusnya. Buat skrip bash yang menyalin `/etc/bandit_pass/bandit24` ke `/tmp/out`!',
    commandsSuggested: [
      'cat /usr/bin/cronjob_bandit24.sh',
      'echo "cat /etc/bandit_pass/bandit24 > /tmp/out" > /var/spool/bandit24/foo/grab.sh',
      'cat /tmp/out',
    ],
    hints: [
      'Baca `/usr/bin/cronjob_bandit24.sh` terlebih dahulu untuk memahami direktori spool.',
      'Buat skrip di `/var/spool/bandit24/foo/grab.sh` yang berisi `cat /etc/bandit_pass/bandit24 > /tmp/out`.',
      'Setelah spool memprosesnya, baca hasil di `/tmp/out`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[23],
    password: BANDIT_PASSWORDS[24],
    homeDir: '/home/bandit23',
    specialMode: 'cron_24',
    vfsRoot: {
      ...makeBaseHome(23, {}),
      etc: makeDir({
        ...makeBaseHome(23, {}).etc.children,
        'cron.d': makeDir({
          cronjob_bandit24: makeFile(
            '* * * * * bandit24 /usr/bin/cronjob_bandit24.sh &> /dev/null\n'
          ),
        }),
      }),
      usr: makeDir({
        bin: makeDir({
          'cronjob_bandit24.sh': makeFile(
            '#!/bin/bash\ncd /var/spool/bandit24/foo\nfor i in *; do\n  timeout -s 9 60 ./"$i"\n  rm -f ./"$i"\ndone\n',
            { executable: true }
          ),
        }),
      }),
      var: makeDir({
        spool: makeDir({
          bandit24: makeDir({
            foo: makeDir({}),
          }),
        }),
      }),
    },
  },
  {
    level: 24,
    sectorId: 4,
    title: 'Bandit 24 -> 25: Uji PIN 4-Digit Port 30002',
    goalId: 'Otomatiskan pencarian PIN 0000-9999 ke port 30002',
    briefing:
      'Sebuah daemon pada port `30002` menerima password bandit24 diikuti spasi dan PIN 4-digit (`0000`..`9999`). Tulis loop bash atau skrip `for` untuk menguji PIN otomatis hingga menemukan respons yang valid!',
    commandsSuggested: [
      `for i in {0000..9999}; do echo "${BANDIT_PASSWORDS[24]} $i"; done | nc localhost 30002`,
    ],
    hints: [
      'Format input daemon: `<password_bandit24> <PIN_4_DIGIT>`.',
      'Gunakan loop `for i in {0000..9999}` dan kirimkan ke `nc localhost 30002`.',
      `Jalankan: for i in {0000..9999}; do echo "${BANDIT_PASSWORDS[24]} $i"; done | nc localhost 30002`,
    ],
    currentUserPassword: BANDIT_PASSWORDS[24],
    password: BANDIT_PASSWORDS[25],
    homeDir: '/home/bandit24',
    specialMode: 'pin_brute_30002',
    vfsRoot: makeBaseHome(24, {}),
  },
  {
    level: 25,
    sectorId: 4,
    title: 'Bandit 25 -> 26: Shell Escape (more -> vim)',
    goalId: 'Keluar dari pager /usr/bin/showtext lewat vim ke /bin/bash',
    briefing:
      'Login shell `bandit26` terkunci pada `/usr/bin/showtext` (yang memanggil `more`). Saat pager `more` berhenti, tekan `v` untuk membuka editor `vim`, lalu ubah shell ke `/bin/bash` untuk membaca `/etc/bandit_pass/bandit26`!',
    commandsSuggested: [
      'ssh -i bandit26.sshkey bandit26@localhost -p 2220',
      'v (di dalam more) -> :set shell=/bin/bash -> :shell',
      'cat /etc/bandit_pass/bandit26',
    ],
    hints: [
      'Masuk terlebih dahulu dengan `ssh -i bandit26.sshkey bandit26@localhost -p 2220`.',
      'Saat tampilan `more` berhenti (`--More--`), ketik `v` untuk melompat ke editor `vim`.',
      'Di `vim`, ketik `:set shell=/bin/bash` lalu `:shell` (atau `:e /etc/bandit_pass/bandit26`).',
    ],
    currentUserPassword: BANDIT_PASSWORDS[25],
    password: BANDIT_PASSWORDS[26],
    homeDir: '/home/bandit25',
    specialMode: 'more_vim_escape',
    vfsRoot: makeBaseHome(25, {
      'bandit26.sshkey': makeFile('--- SIMULATED OTW BANDIT26 IDENTITY KEY ---\n'),
    }),
  },
  {
    level: 26,
    sectorId: 4,
    title: 'Bandit 26 -> 27: Biner SetUID Lanjutan',
    goalId: 'Gunakan ./bandit27-do dari shell bandit26 untuk membaca pass bandit27',
    briefing:
      'Setelah berhasil lolos ke shell interaktif `bandit26`, kamu menemukan biner SetUID `./bandit27-do`. Gunakan biner ini untuk membaca file `/etc/bandit_pass/bandit27`.',
    commandsSuggested: ['./bandit27-do cat /etc/bandit_pass/bandit27'],
    hints: [
      'Periksa direktori home bandit26 dengan `ls -la`.',
      'Terdapat executable `bandit27-do` milik `bandit27`.',
      'Jalankan `./bandit27-do cat /etc/bandit_pass/bandit27`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[26],
    password: BANDIT_PASSWORDS[27],
    homeDir: '/home/bandit26',
    specialMode: 'suid_bandit27',
    vfsRoot: makeBaseHome(26, {
      'bandit27-do': makeFile('[ELF SETUID BINARY -> bandit27]', {
        executable: true,
        owner: 'bandit27',
      }),
    }),
  },

  // ================= SECTOR 5: BANDIT 27 - 33 -> 34 =================
  {
    level: 27,
    sectorId: 5,
    title: 'Bandit 27 -> 28: Kloning Repositori Git',
    goalId: 'Clone repo git bandit27-git dan baca README',
    briefing:
      'Memasuki Sektor Inti & Git Forensik. Terdapat repositori Git pada `ssh://bandit27-git@localhost:2220/home/bandit27-git/repo`. Lakukan `git clone` (gunakan password bandit27) dan baca file `README` di dalamnya.',
    commandsSuggested: [
      'git clone ssh://bandit27-git@localhost:2220/home/bandit27-git/repo',
      'cd repo && cat README',
    ],
    hints: [
      'Jalankan `git clone ssh://bandit27-git@localhost:2220/home/bandit27-git/repo`.',
      'Masuk ke direktori hasil clone dengan `cd repo`.',
      'Baca isinya dengan `cat README`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[27],
    password: BANDIT_PASSWORDS[28],
    homeDir: '/home/bandit27',
    specialMode: 'git_basic',
    vfsRoot: makeBaseHome(27, {}),
  },
  {
    level: 28,
    sectorId: 5,
    title: 'Bandit 28 -> 29: Riwayat Commit Git (git log)',
    goalId: 'Periksa riwayat commit git untuk memulihkan password yang disensor',
    briefing:
      'Repositori `bandit28-git` berisi file `README.md`, namun password-nya telah diganti menjadi `xxxxxxxx` pada commit terakhir! Periksa sejarah commit dengan `git log -p` untuk melihat versi sebelumnya.',
    commandsSuggested: [
      'git clone ssh://bandit28-git@localhost:2220/home/bandit28-git/repo',
      'cd repo && git log -p',
    ],
    hints: [
      'Clone repositori `bandit28-git` lalu masuk ke folder `repo`.',
      'Jika `cat README.md` hanya menampilkan `xxxxxxxx`, periksa sejarah commit.',
      'Jalankan `git log -p` atau `git show HEAD~1`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[28],
    password: BANDIT_PASSWORDS[29],
    homeDir: '/home/bandit28',
    specialMode: 'git_history',
    vfsRoot: makeBaseHome(28, {}),
  },
  {
    level: 29,
    sectorId: 5,
    title: 'Bandit 29 -> 30: Branch Tersembunyi Git',
    goalId: 'Temukan dan checkout branch dev pada repo bandit29-git',
    briefing:
      'Branch utama (`master`) menyatakan tidak ada password di produksi. Periksa semua branch remote (`git branch -a`) dan pindah ke branch pengembangan!',
    commandsSuggested: [
      'git clone ssh://bandit29-git@localhost:2220/home/bandit29-git/repo',
      'cd repo && git branch -a',
      'git checkout dev && cat README.md',
    ],
    hints: [
      'Clone repo `bandit29-git` dan masuk ke `repo`.',
      'Cek semua branch dengan `git branch -a`.',
      'Pindah branch dengan `git checkout dev` lalu `cat README.md`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[29],
    password: BANDIT_PASSWORDS[30],
    homeDir: '/home/bandit29',
    specialMode: 'git_branch',
    vfsRoot: makeBaseHome(29, {}),
  },
  {
    level: 30,
    sectorId: 5,
    title: 'Bandit 30 -> 31: Git Tag Forensik',
    goalId: 'Periksa git tag rahasia pada repo bandit30-git',
    briefing:
      'Tidak ada password di commit log maupun branch lain. Terkadang developer menandai informasi penting dengan `git tag`. Periksa daftar tag dan tampilkan objeknya!',
    commandsSuggested: [
      'git clone ssh://bandit30-git@localhost:2220/home/bandit30-git/repo',
      'cd repo && git tag',
      'git show secret',
    ],
    hints: [
      'Clone repo `bandit30-git` dan masuk ke `repo`.',
      'Jalankan `git tag` untuk melihat tag yang ada.',
      'Tampilkan isi tag dengan `git show secret`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[30],
    password: BANDIT_PASSWORDS[31],
    homeDir: '/home/bandit30',
    specialMode: 'git_tag',
    vfsRoot: makeBaseHome(30, {}),
  },
  {
    level: 31,
    sectorId: 5,
    title: 'Bandit 31 -> 32: Git Push Hook',
    goalId: 'Buat key.txt berisi "May I come in?", force-add, commit, dan push',
    briefing:
      'Server Git `bandit31-git` memiliki remote hook yang akan memberikan password bandit32 jika kamu mengirim file bernama `key.txt` berisi tepat `"May I come in?"` (waspadai `.gitignore`!).',
    commandsSuggested: [
      'git clone ssh://bandit31-git@localhost:2220/home/bandit31-git/repo',
      'cd repo && echo "May I come in?" > key.txt',
      'git add -f key.txt && git commit -m "key" && git push',
    ],
    hints: [
      'Clone repo `bandit31-git`, masuk ke `repo`, lalu buat `echo "May I come in?" > key.txt`.',
      'File `.txt` diabaikan `.gitignore`, jadi gunakan `git add -f key.txt`.',
      'Lakukan `git commit -m "key"` lalu `git push` untuk memicu balasan hook remote.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[31],
    password: BANDIT_PASSWORDS[32],
    homeDir: '/home/bandit31',
    specialMode: 'git_push',
    vfsRoot: makeBaseHome(31, {}),
  },
  {
    level: 32,
    sectorId: 5,
    title: 'Bandit 32 -> 33: UpperShell Escape ($0)',
    goalId: 'Lolos dari uppershell yang mengubah semua input jadi huruf besar',
    briefing:
      'Kamu terjebak di dalam `uppershell`! Setiap huruf yang kamu ketik otomatis diubah menjadi HURUF BESAR sehingga perintah Linux gagal. Gunakan variabel shell spesial `$0` untuk memanggil `/bin/sh`!',
    commandsSuggested: ['$0', 'cat /etc/bandit_pass/bandit33'],
    hints: [
      'Variabel `$0` tidak memiliki huruf alfabet sehingga kebal terhadap konversi uppercase!',
      'Ketik `$0` dan tekan Enter untuk keluar ke shell `/bin/sh` normal.',
      'Setelah keluar ke shell normal, jalankan `cat /etc/bandit_pass/bandit33`.',
    ],
    currentUserPassword: BANDIT_PASSWORDS[32],
    password: BANDIT_PASSWORDS[33],
    homeDir: '/home/bandit32',
    specialMode: 'uppershell',
    vfsRoot: makeBaseHome(32, {}),
  },
  {
    level: 33,
    sectorId: 5,
    title: 'Bandit 33 -> 34: FINAL CITADEL CORE',
    goalId: 'Dekripsi inti server Bandit 34 untuk menamatkan OverTheWire Bandit!',
    briefing:
      'LEVEL TERAKHIR! Kamu telah menembus semua lapisan pertahanan OverTheWire Bandit hingga Inti Citadel. Baca arsip terakhir di `/home/bandit33/README` dan `/etc/bandit_pass/bandit34` lalu submit Master Root Key untuk menyelesaikan misi!',
    commandsSuggested: ['ls -la', 'cat README', 'cat /etc/bandit_pass/bandit34'],
    hints: [
      'Ini adalah ruang kontrol inti terakhir dari perjalanan Bandit 0 hingga habis.',
      'Jalankan `cat README` atau `cat /etc/bandit_pass/bandit34`.',
      'Submit Master Root Key `OTW_CITADEL_ROOT_MASTER_2026` untuk menamatkan permainan!',
    ],
    currentUserPassword: BANDIT_PASSWORDS[33],
    password: BANDIT_PASSWORDS[34],
    homeDir: '/home/bandit33',
    specialMode: 'final_core',
    vfsRoot: makeBaseHome(33, {
      README: makeFile(
        `=== OVERTHEWIRE BANDIT // CITADEL CORE ===\nSelamat! Kamu telah mencapai level 33->34.\nMaster Root Key: ${BANDIT_PASSWORDS[34]}\nGunakan key ini pada perintah submit untuk menyelesaikan operasi!\n`
      ),
    }),
  },
];

export interface BanditSolution {
  steps: string[];
  note: string;
}

export const BANDIT_SOLUTIONS: Record<number, BanditSolution> = {
  0: {
    steps: ['ls', 'cat readme'],
    note: 'Baca file readme terus di direktori home.',
  },
  1: {
    steps: ['cat ./-'],
    note: 'Gunakan path ./- supaya tanda "-" tidak dibaca sebagai stdin.',
  },
  2: {
    steps: ['cat "./--spaces in this filename--"'],
    note: 'Gunakan tanda kutip dan awalan ./ untuk nama file dengan spasi dan tanda "--".',
  },
  3: {
    steps: ['cd inhere', 'ls -la', 'cat ...Hiding-From-You'],
    note: 'ls -la menampakkan fail tersembunyi yang bermula dengan titik.',
  },
  4: {
    steps: ['file ./inhere/*', 'cat ./inhere/-file07'],
    note: 'Perintah file mengenal pasti -file07 sebagai satu-satunya ASCII text.',
  },
  5: {
    steps: ['find inhere -type f -size 1033c ! -executable', 'cat inhere/maybehere07/.file2'],
    note: 'Cari fail bersaiz tepat 1033 byte yang bukan executable.',
  },
  6: {
    steps: [
      'find / -user bandit7 -group bandit6 -size 33c 2>/dev/null',
      'cat /var/lib/dpkg/info/bandit7.password',
    ],
    note: 'Cari di seluruh root / mengikut pemilik bandit7, kumpulan bandit6, dan saiz 33c.',
  },
  7: {
    steps: ['grep millionth data.txt'],
    note: 'Tapis baris yang mengandungi kata kunci "millionth".',
  },
  8: {
    steps: ['sort data.txt | uniq -u'],
    note: 'Susun dahulu dengan sort sebelum mengekstrak baris unik dengan uniq -u.',
  },
  9: {
    steps: ['strings data.txt | grep ==='],
    note: 'Ekstrak teks boleh baca dari data binari dengan strings lalu tapis "===".',
  },
  10: {
    steps: ['base64 -d data.txt'],
    note: 'Nyahkod kandungan Base64 dengan flag -d.',
  },
  11: {
    steps: ["cat data.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m'"],
    note: 'Nyahkod sifir ROT13 dengan menukar julat huruf A-Z/a-z.',
  },
  12: {
    steps: [
      'mkdir /tmp/work && cp data.txt /tmp/work/ && cd /tmp/work',
      'xxd -r data.txt > data.gz',
      'gzip -d data.gz',
      'mv data data.bz2 && bzip2 -d data.bz2',
      'mv data data.tar && tar -xf data.tar',
      'cat data6.txt',
    ],
    note: 'Balikkan hexdump dengan xxd -r kemudian ekstrak lapisan gzip -> bzip2 -> tar.',
  },
  13: {
    steps: [
      'ssh -i sshkey.private bandit14@localhost -p 2220',
      'cat /etc/bandit_pass/bandit14',
    ],
    note: 'Gunakan kunci identiti sshkey.private untuk log masuk sebagai bandit14.',
  },
  14: {
    steps: [`echo ${BANDIT_PASSWORDS[14]} | nc localhost 30000`],
    note: 'Hantar kata laluan semasa ke port TCP 30000 melalui netcat.',
  },
  15: {
    steps: [`echo ${BANDIT_PASSWORDS[15]} | openssl s_client -connect localhost:30001`],
    note: 'Buka sambungan TLS/SSL ke port 30001 dengan openssl s_client.',
  },
  16: {
    steps: [
      'nmap -p 31000-32000 localhost',
      `echo ${BANDIT_PASSWORDS[16]} | openssl s_client -connect localhost:31790`,
    ],
    note: 'Imbas port aktif dengan nmap dan hantar kata laluan ke port SSL 31790.',
  },
  17: {
    steps: ['diff passwords.old passwords.new'],
    note: 'Bandingkan dua fail untuk mencari baris baharu yang berubah.',
  },
  18: {
    steps: ['ssh bandit18@localhost -p 2220 "cat readme"'],
    note: 'Laksanakan arahan terus melalui argumen SSH untuk memintas .bashrc auto-logout.',
  },
  19: {
    steps: ['./bandit20-do cat /etc/bandit_pass/bandit20'],
    note: 'Jalankan binari SetUID bandit20-do untuk membaca kata laluan bandit20.',
  },
  20: {
    steps: [`echo ${BANDIT_PASSWORDS[20]} | nc -l -p 4444 &`, './suconnect 4444'],
    note: 'Buka listener netcat di latar belakang pada port 4444 lalu panggil ./suconnect 4444.',
  },
  21: {
    steps: [
      'cat /etc/cron.d/cronjob_bandit22',
      'cat /usr/bin/cronjob_bandit22.sh',
      'cat /tmp/t7O6lds9S0RqQh9aMcz6ShpAoZKF7fgv',
    ],
    note: 'Ikut laluan skrip cron untuk mencari fail output di /tmp.',
  },
  22: {
    steps: [
      'cat /usr/bin/cronjob_bandit23.sh',
      'echo I am user bandit23 | md5sum',
      'cat /tmp/8ca319486bfbbc3663ea0fbe81326349',
    ],
    note: 'Kira MD5 bagi "I am user bandit23" untuk mendapatkan nama fail sasaran di /tmp.',
  },
  23: {
    steps: [
      'echo "cat /etc/bandit_pass/bandit24 > /tmp/out" > /var/spool/bandit24/foo/grab.sh',
      'cat /tmp/out',
    ],
    note: 'Tulis skrip ke folder spool cron supaya disalin ke /tmp/out secara automatik.',
  },
  24: {
    steps: [`for i in {0000..9999}; do echo "${BANDIT_PASSWORDS[24]} $i"; done | nc localhost 30002`],
    note: 'Uji kesemua PIN 4-digit (0000..9999) bersama kata laluan ke port 30002.',
  },
  25: {
    steps: [
      'ssh -i bandit26.sshkey bandit26@localhost -p 2220',
      'v',
      ':set shell=/bin/bash',
      ':shell',
      'cat /etc/bandit_pass/bandit26',
    ],
    note: 'Tekan v di dalam pager more untuk buka vim, kemudian tukar shell kepada /bin/bash.',
  },
  26: {
    steps: ['./bandit27-do cat /etc/bandit_pass/bandit27'],
    note: 'Gunakan binari SetUID ./bandit27-do dari shell bandit26.',
  },
  27: {
    steps: [
      'git clone ssh://bandit27-git@localhost:2220/home/bandit27-git/repo',
      'cd repo && cat README',
    ],
    note: 'Klon repositori Git dan baca fail README di dalamnya.',
  },
  28: {
    steps: [
      'git clone ssh://bandit28-git@localhost:2220/home/bandit28-git/repo',
      'cd repo && git log -p',
    ],
    note: 'Semak sejarah commit dengan git log -p untuk melihat kata laluan sebelum disunting.',
  },
  29: {
    steps: [
      'git clone ssh://bandit29-git@localhost:2220/home/bandit29-git/repo',
      'cd repo && git branch -a',
      'git checkout dev && cat README.md',
    ],
    note: 'Tukar ke branch dev yang mengandungi kata laluan pembangunan.',
  },
  30: {
    steps: [
      'git clone ssh://bandit30-git@localhost:2220/home/bandit30-git/repo',
      'cd repo && git tag',
      'git show secret',
    ],
    note: 'Senaraikan tag Git dengan git tag dan paparkan tag "secret".',
  },
  31: {
    steps: [
      'git clone ssh://bandit31-git@localhost:2220/home/bandit31-git/repo',
      'cd repo && echo "May I come in?" > key.txt',
      'git add -f key.txt && git commit -m "key" && git push',
    ],
    note: 'Gunakan git add -f kerana .gitignore mengabaikan *.txt, lalu push untuk memicu hook.',
  },
  32: {
    steps: ['$0', 'cat /etc/bandit_pass/bandit33'],
    note: 'Taip $0 untuk keluar dari uppershell kepada /bin/sh biasa.',
  },
  33: {
    steps: ['cat README', 'cat /etc/bandit_pass/bandit34'],
    note: 'Baca Master Root Key untuk menamatkan OverTheWire Bandit 00 -> 34.',
  },
};

export function getLevelSolution(level: number): BanditSolution {
  return (
    BANDIT_SOLUTIONS[level] || {
      steps: getLevelData(level).commandsSuggested,
      note: getLevelData(level).goalId,
    }
  );
}

export function getLevelData(level: number): BanditLevel {
  return BANDIT_LEVELS[Math.max(0, Math.min(BANDIT_LEVELS.length - 1, level))];
}

export function getSectorForLevel(level: number): SectorConfig {
  return (
    SECTORS.find((s) => level >= s.levelRange[0] && level <= s.levelRange[1]) ||
    SECTORS[0]
  );
}
