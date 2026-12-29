// Blood-my-PHP Baseline Packages (100% Pure JavaScript)
// Implements Blood's core std.* modules and pure-compute first-party pkg/* libraries
// for the browser ephemeral Web Worker sandbox (FTP PHP 8 + JS compatible).

(function (global) {
  "use strict";

  // --------------------------------------------------------------------------
  // Pure-JS SHA-256 + HMAC-SHA256 + CRC32 + FNV-1a
  // --------------------------------------------------------------------------

  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
    return new Uint8Array(out);
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder().decode(bytes);
    return String.fromCharCode(...bytes);
  }

  function sha256Bytes(msgBytes) {
    const bitLen = msgBytes.length * 8;
    const paddedLen = Math.ceil((msgBytes.length + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(msgBytes);
    buf[msgBytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const ov = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => ov.setUint32(idx * 4, val, false));
    return out;
  }

  function bytesToHex(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
    return s;
  }

  function hexToBytes(hex) {
    const clean = hex.trim();
    if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) return null;
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  function hmacSha256Bytes(keyBytes, msgBytes) {
    const block = 64;
    let k = keyBytes.length > block ? sha256Bytes(keyBytes) : keyBytes;
    const padK = new Uint8Array(block);
    padK.set(k);
    const ipad = new Uint8Array(block + msgBytes.length);
    const opad = new Uint8Array(block + 32);
    for (let i = 0; i < block; i++) {
      ipad[i] = padK[i] ^ 0x36;
      opad[i] = padK[i] ^ 0x5c;
    }
    ipad.set(msgBytes, block);
    opad.set(sha256Bytes(ipad), block);
    return sha256Bytes(opad);
  }

  function b64EncodeBytes(bytes, urlSafe = false) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    let s = btoa(bin);
    if (urlSafe) s = s.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
    return s;
  }

  function b64DecodeBytes(str) {
    let s = str.trim().replaceAll("-", "+").replaceAll("_", "/");
    while (s.length % 4 !== 0) s += "=";
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function crc32(str) {
    const bytes = utf8Bytes(str);
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function fnv1a(str) {
    const bytes = utf8Bytes(str);
    let h = 2166136261;
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  // --------------------------------------------------------------------------
  // Value <-> JS conversion helpers (for std.json, toml, yaml, sql)
  // --------------------------------------------------------------------------

  function valToJs(v, api) {
    switch (v.k) {
      case "Unit": return null;
      case "Int":
      case "Float":
      case "Bool":
      case "Str": return v.v;
      case "Vec":
      case "Tuple": return v.items.map((x) => valToJs(x, api));
      case "Map": {
        const obj = {};
        for (const [k, val] of v.entries) obj[k] = valToJs(val, api);
        return obj;
      }
      case "Struct": {
        const obj = {};
        for (const [k, val] of v.fields) obj[k] = valToJs(val, api);
        return obj;
      }
      case "Enum":
        if (v.tag === "None") return null;
        if (v.tag === "Some" && v.fields.length) return valToJs(v.fields[0], api);
        return api.valToStr(v);
      default: return api.valToStr(v);
    }
  }

  function jsToVal(x, api) {
    if (x === null || x === undefined) return api.VEnum("None");
    if (typeof x === "boolean") return api.VBool(x);
    if (typeof x === "number") return Number.isInteger(x) ? api.VInt(x) : api.VFloat(x);
    if (typeof x === "string") return api.VStr(x);
    if (Array.isArray(x)) return api.VVec(x.map((el) => jsToVal(el, api)));
    if (typeof x === "object") {
      return api.VMap(Object.entries(x).map(([k, v]) => [k, jsToVal(v, api)]));
    }
    return api.VStr(String(x));
  }

  // --------------------------------------------------------------------------
  // Parsers: CSV, TOML, YAML, Semver, Diff, Markdown, SQLite-in-Memory
  // --------------------------------------------------------------------------

  function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ",") { row.push(field); field = ""; }
        else if (ch === "\r") { /* skip */ }
        else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
        else field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  const MAX_STR_BYTES = 131072; // 128 KiB cap for repeat/pad outputs
  const MAX_DIFF_CELLS = 1000000;

  function isSafeKey(k) {
    return typeof k === "string" && k.length > 0 && !DANGEROUS_KEYS.has(k);
  }

  function stripCommentOutsideQuotes(line) {
    let inSingle = false, inDouble = false, escaped = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (escaped) { escaped = false; continue; }
      if (inDouble && ch === "\\") { escaped = true; continue; }
      if (!inSingle && ch === '"') { inDouble = !inDouble; continue; }
      if (!inDouble && ch === "'") { inSingle = !inSingle; continue; }
      if (!inSingle && !inDouble && ch === "#") return line.slice(0, i);
    }
    return line;
  }

  function splitTomlArray(inner) {
    const out = [];
    let cur = "", inS = false, inD = false, esc = false, depth = 0;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (esc) { cur += ch; esc = false; continue; }
      if (inD && ch === "\\") { cur += ch; esc = true; continue; }
      if (!inS && ch === '"') { inD = !inD; cur += ch; continue; }
      if (!inD && ch === "'") { inS = !inS; cur += ch; continue; }
      if (!inS && !inD) {
        if (ch === "[") depth++;
        else if (ch === "]") depth--;
        else if (ch === "," && depth === 0) { out.push(cur); cur = ""; continue; }
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out;
  }

  function parseTomlScalar(raw) {
    const s = raw.trim();
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      return s.slice(1, -1).replaceAll('\\"', '"').replaceAll("\\n", "\n");
    }
    if (s === "true") return true;
    if (s === "false") return false;
    if (s.startsWith("[") && s.endsWith("]")) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [];
      return splitTomlArray(inner).map((p) => parseTomlScalar(p));
    }
    if (/^-?\d+$/.test(s)) return parseInt(s, 10);
    if (/^-?\d+\.\d+$/.test(s)) return parseFloat(s);
    return s;
  }

  function parseToml(text) {
    const root = Object.create(null);
    let target = root;
    for (const rawLine of text.split(/\r?\n/)) {
      const line = stripCommentOutsideQuotes(rawLine).trim();
      if (!line) continue;
      if (line.startsWith("[") && line.endsWith("]")) {
        const sec = line.slice(1, -1).trim();
        target = root;
        for (const segRaw of sec.split(".")) {
          const seg = segRaw.trim();
          if (!isSafeKey(seg)) continue;
          if (!Object.prototype.hasOwnProperty.call(target, seg) || typeof target[seg] !== "object" || target[seg] === null) {
            target[seg] = Object.create(null);
          }
          target = target[seg];
        }
        continue;
      }
      const eq = line.indexOf("=");
      if (eq > 0) {
        const k = line.slice(0, eq).trim();
        if (!isSafeKey(k)) continue;
        target[k] = parseTomlScalar(line.slice(eq + 1));
      }
    }
    return root;
  }

  function parseYaml(text) {
    const root = Object.create(null);
    // Each stack frame: { indent, obj, parentObj, parentKey, lastKey }
    const stack = [{ indent: -1, obj: root, parentObj: null, parentKey: null, lastKey: null }];
    for (const rawLine of text.split(/\r?\n/)) {
      const noComment = stripCommentOutsideQuotes(rawLine);
      if (!noComment.trim()) continue;
      const indent = noComment.match(/^(\s*)/)[1].length;
      const trimmed = noComment.trim();
      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
      const top = stack[stack.length - 1];
      if (trimmed.startsWith("- ")) {
        const val = parseTomlScalar(trimmed.slice(2));
        if (top.lastKey && isSafeKey(top.lastKey)) {
          if (!Array.isArray(top.obj[top.lastKey])) top.obj[top.lastKey] = [];
          top.obj[top.lastKey].push(val);
        } else if (top.parentObj && top.parentKey && isSafeKey(top.parentKey)) {
          if (!Array.isArray(top.parentObj[top.parentKey])) {
            top.parentObj[top.parentKey] = [];
            top.obj = top.parentObj[top.parentKey];
          }
          top.parentObj[top.parentKey].push(val);
        }
        continue;
      }
      const colon = trimmed.indexOf(":");
      if (colon > 0) {
        const key = trimmed.slice(0, colon).trim();
        if (!isSafeKey(key)) continue;
        const rest = trimmed.slice(colon + 1).trim();
        if (rest === "") {
          const child = Object.create(null);
          top.obj[key] = child;
          top.lastKey = key;
          stack.push({ indent, obj: child, parentObj: top.obj, parentKey: key, lastKey: null });
        } else {
          top.obj[key] = parseTomlScalar(rest);
          top.lastKey = key;
        }
      }
    }
    return root;
  }

  function diffLines(aText, bText, tickFn) {
    const a = aText.split(/\r?\n/);
    const b = bText.split(/\r?\n/);
    const m = a.length, n = b.length;
    if ((m + 1) * (n + 1) > MAX_DIFF_CELLS) {
      throw new Error(`diff.lines input too large (${m}x${n} lines exceeds sandbox budget)`);
    }
    const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
      if (tickFn) {
        const err = tickFn();
        if (err) throw new Error(err.msg);
      }
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const out = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) { out.push("  " + a[i]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push("- " + a[i]); i++; }
      else { out.push("+ " + b[j]); j++; }
    }
    while (i < m) out.push("- " + a[i++]);
    while (j < n) out.push("+ " + b[j++]);
    return out.join("\n");
  }

  function fuzzyScore(query, target) {
    const q = query.toLowerCase();
    const t = target.toLowerCase();
    if (!q) return 0;
    let qi = 0, score = 0, streak = 0;
    for (let ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) {
        streak++;
        score += 10 + streak * 5 + (ti === 0 || t[ti - 1] === "_" || t[ti - 1] === " " ? 15 : 0);
        qi++;
      } else {
        streak = 0;
      }
    }
    return qi === q.length ? score - (t.length - q.length) : -1;
  }

  function escapeHtml(s) {
    return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }

  function markdownToHtml(md) {
    const lines = md.split(/\r?\n/);
    const out = [];
    let inList = false;
    const inline = (s) =>
      escapeHtml(s)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
          const clean = url.trim();
          const safe = /^(https?:|mailto:|\/|#)/i.test(clean) ? clean : "#";
          return `<a href="${safe}">${label}</a>`;
        });
    for (const line of lines) {
      const h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
      } else if (/^[-*]\s+/.test(line)) {
        if (!inList) { out.push("<ul>"); inList = true; }
        out.push(`<li>${inline(line.replace(/^[-*]\s+/, ""))}</li>`);
      } else if (line.trim() === "") {
        if (inList) { out.push("</ul>"); inList = false; }
      } else {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push(`<p>${inline(line)}</p>`);
      }
    }
    if (inList) out.push("</ul>");
    return out.join("\n");
  }

  function gcd(a, b) {
    a = Math.abs(Math.trunc(a));
    b = Math.abs(Math.trunc(b));
    while (b !== 0) { const t = a % b; a = b; b = t; }
    return a || 1;
  }

  // --------------------------------------------------------------------------
  // Lightweight In-Memory SQLite Engine (for `provide { sql.sqlite.Memory }`)
  // --------------------------------------------------------------------------

  function parseSqlArgList(text) {
    const out = [];
    let cur = "", inQ = false, depth = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        cur += ch;
        if (ch === "'" && text[i + 1] !== "'") inQ = false;
        else if (ch === "'" && text[i + 1] === "'") { cur += text[++i]; }
      } else {
        if (ch === "'") { inQ = true; cur += ch; }
        else if (ch === "(") { depth++; cur += ch; }
        else if (ch === ")") { depth--; cur += ch; }
        else if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function evalSqlLiteral(tok, params, pIdx) {
    const t = tok.trim();
    if (t === "?") return pIdx.i < params.length ? params[pIdx.i++] : null;
    if (t.toUpperCase() === "NULL") return null;
    if (t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replaceAll("''", "'");
    if (/^-?\d+$/.test(t)) return parseInt(t, 10);
    if (/^-?\d+\.\d+$/.test(t)) return parseFloat(t);
    return t;
  }

  function splitSqlStatements(rawSql) {
    const out = [];
    let cur = "", inQ = false;
    for (let i = 0; i < rawSql.length; i++) {
      const ch = rawSql[i];
      if (inQ) {
        cur += ch;
        if (ch === "'" && rawSql[i + 1] === "'") cur += rawSql[++i];
        else if (ch === "'") inQ = false;
      } else {
        if (ch === "'") { inQ = true; cur += ch; }
        else if (ch === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function extractSqlTuples(valuesStr) {
    const tuples = [];
    let inQ = false, depth = 0, start = -1;
    for (let i = 0; i < valuesStr.length; i++) {
      const ch = valuesStr[i];
      if (inQ) {
        if (ch === "'" && valuesStr[i + 1] === "'") i++;
        else if (ch === "'") inQ = false;
      } else {
        if (ch === "'") inQ = true;
        else if (ch === "(") { if (depth === 0) start = i + 1; depth++; }
        else if (ch === ")") {
          depth--;
          if (depth === 0 && start >= 0) {
            tuples.push(valuesStr.slice(start, i));
            start = -1;
          }
        }
      }
    }
    return tuples;
  }

  function splitSqlLogical(clause, kw) {
    const out = [];
    let cur = "", inQ = false;
    const upper = clause.toUpperCase();
    const token = ` ${kw} `;
    for (let i = 0; i < clause.length; i++) {
      const ch = clause[i];
      if (inQ) {
        cur += ch;
        if (ch === "'" && clause[i + 1] === "'") cur += clause[++i];
        else if (ch === "'") inQ = false;
      } else {
        if (ch === "'") { inQ = true; cur += ch; }
        else if (upper.startsWith(token, i)) {
          out.push(cur.trim());
          cur = "";
          i += token.length - 1;
        } else {
          cur += ch;
        }
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function evalSqlAtom(row, cond, params, pIdx) {
    const c = cond.trim();
    const isNullM = c.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+IS\s+(NOT\s+)?NULL$/i);
    if (isNullM) {
      const v = row[isNullM[1]];
      return isNullM[2] ? (v !== null && v !== undefined) : (v === null || v === undefined);
    }
    const m = c.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(=|!=|<>|>=|<=|>|<|LIKE)\s*(.+)$/i);
    if (!m) throw new Error(`SQL error: unsupported WHERE condition '${c}'`);
    const lhs = row[m[1]];
    const op = m[2].toUpperCase();
    const rhs = evalSqlLiteral(m[3], params, pIdx);
    if (lhs === null || lhs === undefined || rhs === null || rhs === undefined) {
      return false;
    }
    if (op === "=") return lhs === rhs;
    if (op === "!=" || op === "<>") return lhs !== rhs;
    if (op === ">") return lhs > rhs;
    if (op === ">=") return lhs >= rhs;
    if (op === "<") return lhs < rhs;
    if (op === "<=") return lhs <= rhs;
    if (op === "LIKE") {
      const re = new RegExp("^" + String(rhs).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll("%", ".*").replaceAll("_", ".") + "$", "i");
      return re.test(String(lhs));
    }
    return false;
  }

  function matchSqlWhere(row, whereClause, params, pIdx) {
    if (!whereClause) return true;
    const orBranches = splitSqlLogical(whereClause, "OR");
    let anyTrue = false;
    for (const branch of orBranches) {
      const andParts = splitSqlLogical(branch, "AND");
      let branchOk = true;
      for (const cond of andParts) {
        // Evaluate every condition to keep placeholder consumption deterministic
        const condRes = evalSqlAtom(row, cond, params, pIdx);
        if (!condRes) branchOk = false;
      }
      if (branchOk) anyTrue = true;
    }
    return anyTrue;
  }

  function execSql(db, rawSql, params = []) {
    const stmts = splitSqlStatements(rawSql);
    let lastRows = [];
    let affected = 0;

    for (const stmt of stmts) {
      const pIdx = { i: 0 };

      // CREATE TABLE name (col1 TYPE, col2 TYPE, ...)
      const ct = stmt.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]+)\)$/i);
      if (ct) {
        const name = ct[1].toLowerCase();
        const cols = parseSqlArgList(ct[2]).map((def) => def.trim().split(/\s+/)[0]);
        if (!db.has(name)) db.set(name, { cols, rows: [] });
        continue;
      }

      // INSERT INTO name [(cols)] VALUES (...), (...)
      const ins = stmt.match(/^INSERT\s+INTO\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:\(([^)]+)\))?\s*VALUES\s*([\s\S]+)$/i);
      if (ins) {
        const tbl = db.get(ins[1].toLowerCase());
        if (!tbl) throw new Error(`SQL error: no such table '${ins[1]}'`);
        const cols = ins[2] ? ins[2].split(",").map((c) => c.trim()) : tbl.cols;
        const tuples = extractSqlTuples(ins[3]);
        for (const tup of tuples) {
          const vals = parseSqlArgList(tup);
          const row = {};
          for (const c of tbl.cols) row[c] = null;
          cols.forEach((c, idx) => { row[c] = evalSqlLiteral(vals[idx] ?? "NULL", params, pIdx); });
          tbl.rows.push(row);
          affected++;
        }
        continue;
      }

      // SELECT cols FROM name [WHERE ...] [ORDER BY col [ASC|DESC]] [LIMIT n]
      const sel = stmt.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+WHERE\s+([\s\S]+?))?(?:\s+ORDER\s+BY\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i);
      if (sel) {
        const tbl = db.get(sel[2].toLowerCase());
        if (!tbl) throw new Error(`SQL error: no such table '${sel[2]}'`);
        const selCols = sel[1].trim();
        const whereStr = sel[3] ? sel[3].trim() : null;
        const orderCol = sel[4] || null;
        const orderDir = (sel[5] || "ASC").toUpperCase();
        const limit = sel[6] ? parseInt(sel[6], 10) : null;

        let matched = tbl.rows.filter((r) => matchSqlWhere(r, whereStr, params, { i: pIdx.i }));
        if (orderCol) {
          matched = [...matched].sort((a, b) => {
            if (a[orderCol] < b[orderCol]) return orderDir === "DESC" ? 1 : -1;
            if (a[orderCol] > b[orderCol]) return orderDir === "DESC" ? -1 : 1;
            return 0;
          });
        }
        if (limit !== null) matched = matched.slice(0, limit);

        if (/^COUNT\(\*\)$/i.test(selCols)) {
          lastRows = [{ count: matched.length }];
        } else if (selCols === "*") {
          lastRows = matched.map((r) => ({ ...r }));
        } else {
          const cols = selCols.split(",").map((c) => c.trim());
          lastRows = matched.map((r) => {
            const o = {};
            for (const c of cols) o[c] = r[c] ?? null;
            return o;
          });
        }
        continue;
      }

      // UPDATE name SET col = val [WHERE ...]
      const upd = stmt.match(/^UPDATE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i);
      if (upd) {
        const tbl = db.get(upd[1].toLowerCase());
        if (!tbl) throw new Error(`SQL error: no such table '${upd[1]}'`);
        const assigns = parseSqlArgList(upd[2]).map((a) => {
          const eq = a.indexOf("=");
          if (eq < 0) throw new Error(`SQL error: malformed SET assignment '${a}'`);
          return [a.slice(0, eq).trim(), a.slice(eq + 1).trim()];
        });
        const whereStr = upd[3] ? upd[3].trim() : null;
        for (const r of tbl.rows) {
          const rowIdx = { i: pIdx.i };
          const setVals = assigns.map(([k, v]) => [k, evalSqlLiteral(v, params, rowIdx)]);
          if (matchSqlWhere(r, whereStr, params, rowIdx)) {
            for (const [k, v] of setVals) r[k] = v;
            affected++;
          }
        }
        continue;
      }

      // DELETE FROM name [WHERE ...]
      const del = stmt.match(/^DELETE\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+WHERE\s+([\s\S]+))?$/i);
      if (del) {
        const tbl = db.get(del[1].toLowerCase());
        if (!tbl) throw new Error(`SQL error: no such table '${del[1]}'`);
        const whereStr = del[2] ? del[2].trim() : null;
        const before = tbl.rows.length;
        tbl.rows = tbl.rows.filter((r) => !matchSqlWhere(r, whereStr, params, { i: pIdx.i }));
        affected += before - tbl.rows.length;
        continue;
      }

      throw new Error(`SQL error: unsupported statement '${stmt.slice(0, 48)}'`);
    }

    return { rows: lastRows, affected };
  }

  // --------------------------------------------------------------------------
  // Package Catalog (for Playground UI reference drawer)
  // --------------------------------------------------------------------------

  const PACKAGE_CATALOG = [
    { group: "std", name: "std.text", fns: ["join", "show", "to_upper", "to_lower", "repeat", "reverse", "pad_left", "pad_right", "chars"] },
    { group: "std", name: "std.bytes", fns: ["Bytes.new", "of_str", ".push_str", ".push_byte", ".push_u64", ".to_str", ".len"] },
    { group: "std", name: "std.num / f64 / i64 / u64", fns: ["parse_i64", "parse_u64", "parse_f64", "min", "max", "clamp", "abs", "sqrt", "pow", "floor", "ceil", "round", "sin", "cos", "PI", "E"] },
    { group: "std", name: "std.json", fns: ["encode", "decode", "format_pretty"] },
    { group: "std", name: "std.time / std.sys.Clock", fns: ["Clock.wall", "Clock.now", "utc", "local", "format_date", "format_time", "format_rfc3339", "parse_rfc3339", "is_leap", "days_in_month", "Timer.start"] },
    { group: "std", name: "std.sys (MemFs / Env / Stdio)", fns: ["Fs.read_text", "write_text", "Fs.exists", "Fs.list", "Fs.remove", "Env.var", "Env.set", "Stdio.write_out", "Stdio.eprintln"] },
    { group: "std", name: "std.enc", fns: ["hex_str", "hex_decode", "base64_str", "base64_decode", "url_encode", "url_decode"] },
    { group: "std", name: "std.hash", fns: ["sha256", "crc32", "fnv1a"] },
    { group: "std", name: "std.uuid", fns: ["v4", "v7", "nil", "is_valid"] },
    { group: "std", name: "std.rand", fns: ["u64", "f64", "range", "bool", "pick", "shuffle"] },
    { group: "std", name: "std.path / std.url / std.mime", fns: ["path.join", "path.parent", "path.basename", "path.extension", "path.normalize", "url.parse", "mime.from_path"] },
    { group: "std", name: "std.log / std.sort / Collections", fns: ["log.info/warn/error", "Set.new", "OrderedMap.new", "BTreeMap.new", "VecDeque.new", "sort.binary_search"] },
    { group: "pkg", name: "sql / bsqlite (sql.sqlite.Memory)", fns: ["exec_script", "exec", "query", "query_as", "text", "int", "float", "null"] },
    { group: "pkg", name: "math", fns: ["PI", "TAU", "E", "sqrt", "pow", "sin", "cos", "tan", "lerp", "gcd", "lcm", "factorial", "is_prime", "sum", "mean", "median"] },
    { group: "pkg", name: "csv / toml / yaml", fns: ["csv.parse", "csv.parse_records", "csv.encode", "toml.parse", "yaml.parse"] },
    { group: "pkg", name: "regex", fns: ["is_match", "find", "find_all", "replace", "split"] },
    { group: "pkg", name: "diff / fuzzy", fns: ["diff.lines", "fuzzy.score", "fuzzy.is_match", "fuzzy.rank"] },
    { group: "pkg", name: "semver", fns: ["parse", "compare", "is_valid", "bump_major", "bump_minor", "bump_patch"] },
    { group: "pkg", name: "md / html / xml", fns: ["md.to_html", "html.escape", "html.unescape", "html.strip_tags", "xml.escape"] },
    { group: "pkg", name: "color", fns: ["rgb", "parse_hex", "to_hex", "mix", "lighten", "darken"] },
    { group: "pkg", name: "kv / cache", fns: ["Kv.new", "Lru.new(cap)"] },
    { group: "pkg", name: "graph / trie", fns: ["Graph.new (add_edge, bfs, shortest_path)", "Trie.new (insert, contains, autocomplete)"] },
    { group: "pkg", name: "rational / decimal", fns: ["Rational.new(n, d)", "Decimal.parse(s)"] },
    { group: "pkg", name: "jwt / verify", fns: ["jwt.encode_hs256", "jwt.verify_hs256", "jwt.decode", "verify.for_all"] },
  ];

  // --------------------------------------------------------------------------
  // Static Constants Resolver (e.g. `math.PI`, `std.f64.PI`)
  // --------------------------------------------------------------------------

  function lookupConstant(prefix, name, api) {
    if ((prefix === "math" || prefix === "std.f64" || prefix === "std.f32" || prefix === "std.num")) {
      if (name === "PI") return api.VFloat(Math.PI);
      if (name === "TAU") return api.VFloat(Math.PI * 2);
      if (name === "E") return api.VFloat(Math.E);
      if (name === "SQRT2") return api.VFloat(Math.SQRT2);
    }
    if ((prefix === "std.i64" || prefix === "std.u64") && name === "MIN") {
      return api.VInt(prefix === "std.u64" ? 0 : Number.MIN_SAFE_INTEGER);
    }
    return null;
  }

  // --------------------------------------------------------------------------
  // Static / Namespace Function Dispatcher
  // --------------------------------------------------------------------------

  function callPackagePath(path, args, api) {
    const s0 = () => (args.length ? api.valToStr(args[0]) : "");
    const s1 = () => (args.length > 1 ? api.valToStr(args[1]) : "");
    const s2 = () => (args.length > 2 ? api.valToStr(args[2]) : "");
    const n0 = () => (args.length && (args[0].k === "Int" || args[0].k === "Float") ? args[0].v : 0);
    const n1 = () => (args.length > 1 && (args[1].k === "Int" || args[1].k === "Float") ? args[1].v : 0);
    const n2 = () => (args.length > 2 && (args[2].k === "Int" || args[2].k === "Float") ? args[2].v : 0);

    switch (path) {
      // --- std.text ---
      case "std.text.to_upper": return { f: "Ok", val: api.VStr(s0().toUpperCase()) };
      case "std.text.to_lower": return { f: "Ok", val: api.VStr(s0().toLowerCase()) };
      case "std.text.repeat": {
        const str = s0();
        const count = Math.max(0, Math.trunc(n1()));
        if (str.length * count > MAX_STR_BYTES) {
          return { f: "Err", msg: `std.text.repeat output exceeds sandbox cap (${MAX_STR_BYTES} bytes)` };
        }
        return { f: "Ok", val: api.VStr(str.repeat(count)) };
      }
      case "std.text.reverse": return { f: "Ok", val: api.VStr(Array.from(s0()).reverse().join("")) };
      case "std.text.pad_left": {
        const target = Math.max(0, Math.trunc(n1()));
        if (target > MAX_STR_BYTES) return { f: "Err", msg: `std.text.pad_left width exceeds sandbox cap (${MAX_STR_BYTES})` };
        return { f: "Ok", val: api.VStr(s0().padStart(target, s2() || " ")) };
      }
      case "std.text.pad_right": {
        const target = Math.max(0, Math.trunc(n1()));
        if (target > MAX_STR_BYTES) return { f: "Err", msg: `std.text.pad_right width exceeds sandbox cap (${MAX_STR_BYTES})` };
        return { f: "Ok", val: api.VStr(s0().padEnd(target, s2() || " ")) };
      }
      case "std.text.chars": return { f: "Ok", val: api.VVec(Array.from(s0()).map((c) => api.VStr(c))) };

      // --- std.bytes ---
      case "std.bytes.Bytes.new":
      case "std.bytes.Bytes.with_capacity":
        return { f: "Ok", val: { k: "Bytes", data: [] } };
      case "std.bytes.of_str":
        return { f: "Ok", val: api.VVec(Array.from(utf8Bytes(s0())).map(api.VInt)) };

      // --- std.json ---
      case "std.json.encode":
        return { f: "Ok", val: api.VStr(JSON.stringify(args.length ? valToJs(args[0], api) : null)) };
      case "std.json.format_pretty": {
        try {
          const parsed = typeof args[0] === "object" && args[0].k === "Str" ? JSON.parse(args[0].v) : valToJs(args[0], api);
          return { f: "Ok", val: api.VStr(JSON.stringify(parsed, null, 2)) };
        } catch (err) {
          return { f: "Raised", val: api.VStruct("Bad", [["msg", api.VStr(err.message)]]) };
        }
      }
      case "std.json.decode": {
        try {
          return { f: "Ok", val: jsToVal(JSON.parse(s0()), api) };
        } catch (err) {
          return { f: "Raised", val: api.VStruct("Bad", [["msg", api.VStr(err.message)]]) };
        }
      }

      // --- std.enc ---
      case "std.enc.hex_str":
      case "std.enc.hex_encode": {
        if (args.length && args[0].k === "Vec") {
          return { f: "Ok", val: api.VStr(bytesToHex(new Uint8Array(args[0].items.map((x) => x.v & 0xff)))) };
        }
        return { f: "Ok", val: api.VStr(bytesToHex(utf8Bytes(s0()))) };
      }
      case "std.enc.hex_decode": {
        const b = hexToBytes(s0());
        if (!b) return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        return { f: "Ok", val: api.VStr(bytesToUtf8(b)) };
      }
      case "std.enc.base64_str":
      case "std.enc.base64_encode":
        return { f: "Ok", val: api.VStr(b64EncodeBytes(utf8Bytes(s0()), false)) };
      case "std.enc.base64_decode": {
        try {
          return { f: "Ok", val: api.VStr(bytesToUtf8(b64DecodeBytes(s0()))) };
        } catch (_) {
          return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        }
      }
      case "std.enc.url_encode":
      case "std.url.encode":
        return { f: "Ok", val: api.VStr(encodeURIComponent(s0())) };
      case "std.enc.url_decode":
      case "std.url.decode": {
        try { return { f: "Ok", val: api.VStr(decodeURIComponent(s0())) }; }
        catch (_) { return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) }; }
      }

      // --- std.hash ---
      case "std.hash.sha256":
        return { f: "Ok", val: api.VStr(bytesToHex(sha256Bytes(utf8Bytes(s0())))) };
      case "std.hash.crc32":
        return { f: "Ok", val: api.VInt(crc32(s0())) };
      case "std.hash.fnv1a":
        return { f: "Ok", val: api.VInt(fnv1a(s0())) };

      // --- std.uuid ---
      case "std.uuid.nil":
        return { f: "Ok", val: api.VStr("00000000-0000-0000-0000-000000000000") };
      case "std.uuid.is_valid":
        return { f: "Ok", val: api.VBool(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s0())) };
      case "std.uuid.v4":
      case "std.uuid.v7": {
        const b = new Uint8Array(16);
        if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(b);
        else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
        if (path === "std.uuid.v7") {
          const ts = Date.now();
          b[0] = (ts / 0x10000000000) & 0xff;
          b[1] = (ts / 0x100000000) & 0xff;
          b[2] = (ts >>> 24) & 0xff;
          b[3] = (ts >>> 16) & 0xff;
          b[4] = (ts >>> 8) & 0xff;
          b[5] = ts & 0xff;
          b[6] = (b[6] & 0x0f) | 0x70;
        } else {
          b[6] = (b[6] & 0x0f) | 0x40;
        }
        b[8] = (b[8] & 0x3f) | 0x80;
        const h = bytesToHex(b);
        return { f: "Ok", val: api.VStr(`${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`) };
      }

      // --- std.rand ---
      case "std.rand.u64":
      case "std.rand.i64":
        return { f: "Ok", val: api.VInt(Math.floor(Math.random() * 0xffffffff)) };
      case "std.rand.f64":
        return { f: "Ok", val: api.VFloat(Math.random()) };
      case "std.rand.bool":
        return { f: "Ok", val: api.VBool(Math.random() >= 0.5) };
      case "std.rand.range": {
        const lo = Math.trunc(n0()), hi = Math.trunc(n1());
        if (hi <= lo) return { f: "Ok", val: api.VInt(lo) };
        return { f: "Ok", val: api.VInt(lo + Math.floor(Math.random() * (hi - lo))) };
      }
      case "std.rand.pick":
        if (args.length && args[0].k === "Vec" && args[0].items.length) {
          return { f: "Ok", val: api.VEnum("Some", [api.cloneVal(args[0].items[Math.floor(Math.random() * args[0].items.length)])]) };
        }
        return { f: "Ok", val: api.VEnum("None") };
      case "std.rand.shuffle":
        if (args.length && args[0].k === "Vec") {
          const out = args[0].items.map(api.cloneVal);
          for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
          }
          return { f: "Ok", val: api.VVec(out) };
        }
        return { f: "Ok", val: api.VVec([]) };

      // --- std.path ---
      case "std.path.join": {
        const a = s0().replace(/\/+$/, ""), b = s1().replace(/^\/+/, "");
        return { f: "Ok", val: api.VStr(a ? `${a}/${b}` : b) };
      }
      case "std.path.parent": {
        const clean = s0().replace(/\/+$/, "");
        const idx = clean.lastIndexOf("/");
        if (idx < 0) return { f: "Raised", val: api.VStruct("NotFound", []) };
        return { f: "Ok", val: api.VStr(idx === 0 ? "/" : clean.slice(0, idx)) };
      }
      case "std.path.basename": {
        const clean = s0().replace(/\/+$/, "");
        const idx = clean.lastIndexOf("/");
        return { f: "Ok", val: api.VStr(idx < 0 ? clean : clean.slice(idx + 1)) };
      }
      case "std.path.extension": {
        const base = s0().split("/").pop() || "";
        const dot = base.lastIndexOf(".");
        return { f: "Ok", val: dot > 0 ? api.VEnum("Some", [api.VStr(base.slice(dot + 1))]) : api.VEnum("None") };
      }
      case "std.path.normalize": {
        const abs = s0().startsWith("/");
        const stack = [];
        for (const seg of s0().split("/")) {
          if (!seg || seg === ".") continue;
          if (seg === "..") {
            if (stack.length > 0 && stack[stack.length - 1] !== "..") stack.pop();
            else if (!abs) stack.push("..");
          } else {
            stack.push(seg);
          }
        }
        const joined = stack.join("/");
        return { f: "Ok", val: api.VStr(abs ? "/" + joined : (joined || ".")) };
      }

      // --- std.url ---
      case "std.url.parse": {
        try {
          const u = new URL(s0());
          return {
            f: "Ok",
            val: api.VStruct("Url", [
              ["scheme", api.VStr(u.protocol.replace(/:$/, ""))],
              ["host", api.VStr(u.hostname)],
              ["port", api.VStr(u.port)],
              ["path", api.VStr(u.pathname)],
              ["query", api.VStr(u.search.replace(/^\?/, ""))],
              ["fragment", api.VStr(u.hash.replace(/^#/, ""))],
            ]),
          };
        } catch (_) {
          return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        }
      }
      case "std.url.query_parse": {
        const sp = new URLSearchParams(s0().replace(/^\?/, ""));
        const dedup = new Map();
        for (const [k, v] of sp.entries()) dedup.set(k, v);
        return { f: "Ok", val: api.VMap(Array.from(dedup.entries(), ([k, v]) => [k, api.VStr(v)])) };
      }

      // --- std.mime ---
      case "std.mime.from_ext":
      case "std.mime.from_path": {
        const ext = s0().includes(".") ? s0().split(".").pop().toLowerCase() : s0().toLowerCase();
        const table = {
          html: "text/html", htm: "text/html", css: "text/css", js: "application/javascript",
          json: "application/json", xml: "application/xml", svg: "image/svg+xml", png: "image/png",
          jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
          wasm: "application/wasm", pdf: "application/pdf", txt: "text/plain", md: "text/markdown",
          csv: "text/csv", toml: "application/toml", yaml: "application/yaml", zip: "application/zip",
        };
        return { f: "Ok", val: api.VStr(table[ext] || "application/octet-stream") };
      }

      // --- std.time extras ---
      case "std.time.is_leap": {
        const y = Math.trunc(n0());
        return { f: "Ok", val: api.VBool((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) };
      }
      case "std.time.days_in_month": {
        const y = Math.trunc(n0()), m = Math.trunc(n1());
        return { f: "Ok", val: api.VInt(new Date(Date.UTC(y, m, 0)).getUTCDate()) };
      }
      case "std.time.parse_rfc3339": {
        const ms = Date.parse(s0());
        if (Number.isNaN(ms)) return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        return { f: "Ok", val: api.VStruct("Timestamp", [["ms", api.VInt(ms)], ["ns", api.VInt(ms * 1000000)]]) };
      }
      case "std.time.seconds": return { f: "Ok", val: api.VStruct("Duration", [["ms", api.VInt(Math.trunc(n0() * 1000))]]) };
      case "std.time.millis": return { f: "Ok", val: api.VStruct("Duration", [["ms", api.VInt(Math.trunc(n0()))]]) };
      case "std.time.nanos": return { f: "Ok", val: api.VStruct("Duration", [["ms", api.VInt(Math.trunc(n0() / 1000000))]]) };
      case "std.time.Timer.start":
        return { f: "Ok", val: { k: "Timer", startMs: performance.now() } };

      // --- std.sys extras ---
      case "std.sys.Fs.remove": {
        if (!api.hasLayer("std.sys.MemFs")) {
          return { f: "Raised", val: api.VStruct("IoError", [["msg", api.VStr("no Fs service provided")]]) };
        }
        api.memFs.delete(s0());
        return { f: "Ok", val: api.UNIT };
      }
      case "std.sys.Env.var":
        return { f: "Ok", val: api.envVars.has(s0()) ? api.VEnum("Some", [api.VStr(api.envVars.get(s0()))]) : api.VEnum("None") };
      case "std.sys.Env.set":
        api.envVars.set(s0(), s1());
        return { f: "Ok", val: api.UNIT };

      // --- std.log ---
      case "std.log.info":
      case "std.log.warn":
      case "std.log.error":
      case "std.log.debug": {
        const lvl = path.split(".").pop().toUpperCase();
        api.writeStderr(`[${lvl}] ${s0()}\n`);
        return { f: "Ok", val: api.UNIT };
      }

      // --- std.sort ---
      case "std.sort.reverse":
        return { f: "Ok", val: args.length && args[0].k === "Vec" ? api.VVec([...args[0].items].reverse().map(api.cloneVal)) : api.VVec([]) };
      case "std.sort.is_sorted":
        if (args.length && args[0].k === "Vec") {
          for (let i = 1; i < args[0].items.length; i++) {
            const prev = args[0].items[i - 1], cur = args[0].items[i];
            if (!["Int", "Float", "Str", "Bool"].includes(prev.k) || !["Int", "Float", "Str", "Bool"].includes(cur.k)) {
              return { f: "Err", msg: "std.sort.is_sorted requires primitive elements (Int, Float, Str, Bool)" };
            }
            if (prev.v > cur.v) return { f: "Ok", val: api.VBool(false) };
          }
          return { f: "Ok", val: api.VBool(true) };
        }
        return { f: "Ok", val: api.VBool(true) };
      case "std.sort.binary_search":
        if (args.length >= 2 && args[0].k === "Vec") {
          if (!["Int", "Float", "Str", "Bool"].includes(args[1].k)) {
            return { f: "Err", msg: "std.sort.binary_search requires a primitive target" };
          }
          let lo = 0, hi = args[0].items.length - 1;
          const target = args[1].v;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const elem = args[0].items[mid];
            if (!["Int", "Float", "Str", "Bool"].includes(elem.k)) {
              return { f: "Err", msg: "std.sort.binary_search requires primitive elements" };
            }
            if (elem.v === target) return { f: "Ok", val: api.VEnum("Some", [api.VInt(mid)]) };
            if (elem.v < target) lo = mid + 1;
            else hi = mid - 1;
          }
        }
        return { f: "Ok", val: api.VEnum("None") };

      // --- Collections ---
      case "Set.new":
      case "std.Set.new":
        return { f: "Ok", val: { k: "Set", items: [] } };
      case "OrderedMap.new":
      case "std.OrderedMap.new":
      case "BTreeMap.new":
      case "std.BTreeMap.new":
        return { f: "Ok", val: api.VMap([]) };
      case "VecDeque.new":
      case "std.VecDeque.new":
        return { f: "Ok", val: { k: "VecDeque", items: [] } };

      // --- math & std.f64 / std.f32 / std.num ---
      case "math.sqrt": case "std.f64.sqrt": case "std.f32.sqrt": case "std.num.sqrt": return { f: "Ok", val: api.VFloat(Math.sqrt(n0())) };
      case "math.pow": case "std.f64.pow": case "std.num.pow": return { f: "Ok", val: api.VFloat(Math.pow(n0(), n1())) };
      case "math.sin": case "std.f64.sin": case "std.num.sin": return { f: "Ok", val: api.VFloat(Math.sin(n0())) };
      case "math.cos": case "std.f64.cos": case "std.num.cos": return { f: "Ok", val: api.VFloat(Math.cos(n0())) };
      case "math.tan": case "std.f64.tan": case "std.num.tan": return { f: "Ok", val: api.VFloat(Math.tan(n0())) };
      case "math.atan2": return { f: "Ok", val: api.VFloat(Math.atan2(n0(), n1())) };
      case "math.hypot": return { f: "Ok", val: api.VFloat(Math.hypot(n0(), n1())) };
      case "math.log": case "std.f64.log": return { f: "Ok", val: api.VFloat(Math.log(n0())) };
      case "math.log10": return { f: "Ok", val: api.VFloat(Math.log10(n0())) };
      case "math.exp": case "std.f64.exp": return { f: "Ok", val: api.VFloat(Math.exp(n0())) };
      case "math.floor": case "std.f64.floor": case "std.f32.floor": case "std.num.floor": return { f: "Ok", val: api.VFloat(Math.floor(n0())) };
      case "math.ceil": case "std.f64.ceil": case "std.num.ceil": return { f: "Ok", val: api.VFloat(Math.ceil(n0())) };
      case "math.round": case "std.f64.round": case "std.num.round": return { f: "Ok", val: api.VFloat(Math.round(n0())) };
      case "math.abs": case "std.f64.abs": case "std.f32.abs": case "std.num.abs":
        return { f: "Ok", val: args[0] && args[0].k === "Int" ? api.VInt(Math.abs(n0())) : api.VFloat(Math.abs(n0())) };
      case "math.lerp": return { f: "Ok", val: api.VFloat(n0() + (n1() - n0()) * n2()) };
      case "math.clamp": return { f: "Ok", val: api.VFloat(Math.max(n1(), Math.min(n2(), n0()))) };
      case "math.gcd": return { f: "Ok", val: api.VInt(gcd(n0(), n1())) };
      case "math.lcm": return { f: "Ok", val: api.VInt(Math.abs(Math.trunc(n0() * n1())) / gcd(n0(), n1())) };
      case "math.factorial": {
        let r = 1;
        const k = Math.min(18, Math.max(0, Math.trunc(n0())));
        for (let i = 2; i <= k; i++) r *= i;
        return { f: "Ok", val: api.VInt(r) };
      }
      case "math.is_prime": {
        const v = Math.trunc(n0());
        if (v < 2) return { f: "Ok", val: api.VBool(false) };
        if (v === 2) return { f: "Ok", val: api.VBool(true) };
        if (v % 2 === 0) return { f: "Ok", val: api.VBool(false) };
        for (let i = 3; i * i <= v; i += 2) {
          if (api.tick) {
            const te = api.tick();
            if (te) return te;
          }
          if (v % i === 0) return { f: "Ok", val: api.VBool(false) };
        }
        return { f: "Ok", val: api.VBool(true) };
      }
      case "math.sum":
        if (args.length && args[0].k === "Vec") {
          const isF = args[0].items.some((x) => x.k === "Float");
          const total = args[0].items.reduce((a, b) => a + (b.v || 0), 0);
          return { f: "Ok", val: isF ? api.VFloat(total) : api.VInt(total) };
        }
        return { f: "Ok", val: api.VInt(0) };
      case "math.mean":
        if (args.length && args[0].k === "Vec" && args[0].items.length) {
          const total = args[0].items.reduce((a, b) => a + (b.v || 0), 0);
          return { f: "Ok", val: api.VFloat(total / args[0].items.length) };
        }
        return { f: "Ok", val: api.VFloat(0) };
      case "math.median":
        if (args.length && args[0].k === "Vec" && args[0].items.length) {
          const nums = args[0].items.map((x) => x.v || 0).sort((a, b) => a - b);
          const mid = nums.length >> 1;
          const med = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
          return { f: "Ok", val: api.VFloat(med) };
        }
        return { f: "Ok", val: api.VFloat(0) };

      // --- csv ---
      case "csv.parse":
        return { f: "Ok", val: api.VVec(parseCsvRows(s0()).map((r) => api.VVec(r.map(api.VStr)))) };
      case "csv.parse_records": {
        const rows = parseCsvRows(s0());
        if (rows.length < 2) return { f: "Ok", val: api.VVec([]) };
        const hdr = rows[0];
        const recs = rows.slice(1).map((r) => api.VMap(hdr.map((h, i) => [h, api.VStr(r[i] ?? "")])));
        return { f: "Ok", val: api.VVec(recs) };
      }
      case "csv.encode":
        if (args.length && args[0].k === "Vec") {
          const lines = args[0].items.map((row) =>
            (row.k === "Vec" ? row.items : [row]).map((cell) => {
              const str = api.valToStr(cell);
              return /[,"\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str;
            }).join(",")
          );
          return { f: "Ok", val: api.VStr(lines.join("\n")) };
        }
        return { f: "Ok", val: api.VStr("") };

      // --- toml / yaml ---
      case "toml.parse":
        return { f: "Ok", val: jsToVal(parseToml(s0()), api) };
      case "yaml.parse":
        return { f: "Ok", val: jsToVal(parseYaml(s0()), api) };

      // --- regex ---
      case "regex.is_match": {
        try { return { f: "Ok", val: api.VBool(new RegExp(s0()).test(s1())) }; }
        catch (err) { return { f: "Raised", val: api.VStruct("RegexError", [["msg", api.VStr(err.message)]]) }; }
      }
      case "regex.find": {
        try {
          const m = s1().match(new RegExp(s0()));
          return { f: "Ok", val: m ? api.VEnum("Some", [api.VStr(m[0])]) : api.VEnum("None") };
        } catch (err) {
          return { f: "Raised", val: api.VStruct("RegexError", [["msg", api.VStr(err.message)]]) };
        }
      }
      case "regex.find_all": {
        try {
          const matches = Array.from(s1().matchAll(new RegExp(s0(), "g"))).map((m) => api.VStr(m[0]));
          return { f: "Ok", val: api.VVec(matches) };
        } catch (err) {
          return { f: "Raised", val: api.VStruct("RegexError", [["msg", api.VStr(err.message)]]) };
        }
      }
      case "regex.replace": {
        try { return { f: "Ok", val: api.VStr(s1().replace(new RegExp(s0(), "g"), s2())) }; }
        catch (err) { return { f: "Raised", val: api.VStruct("RegexError", [["msg", api.VStr(err.message)]]) }; }
      }
      case "regex.split": {
        try { return { f: "Ok", val: api.VVec(s1().split(new RegExp(s0())).map(api.VStr)) }; }
        catch (err) { return { f: "Raised", val: api.VStruct("RegexError", [["msg", api.VStr(err.message)]]) }; }
      }

      // --- diff / fuzzy ---
      case "diff.lines": {
        try {
          return { f: "Ok", val: api.VStr(diffLines(s0(), s1(), api.tick)) };
        } catch (err) {
          return { f: "Err", msg: err.message };
        }
      }
      case "fuzzy.score":
        return { f: "Ok", val: api.VInt(fuzzyScore(s0(), s1())) };
      case "fuzzy.is_match":
        return { f: "Ok", val: api.VBool(fuzzyScore(s0(), s1()) >= 0) };
      case "fuzzy.rank": {
        if (args.length >= 2 && args[1].k === "Vec") {
          const q = s0();
          const scored = args[1].items
            .map((it) => ({ item: api.valToStr(it), sc: fuzzyScore(q, api.valToStr(it)) }))
            .filter((x) => x.sc >= 0)
            .sort((a, b) => b.sc - a.sc)
            .map((x) => api.VStr(x.item));
          return { f: "Ok", val: api.VVec(scored) };
        }
        return { f: "Ok", val: api.VVec([]) };
      }

      // --- semver ---
      case "semver.parse": {
        const m = s0().trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
        if (!m) return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        return {
          f: "Ok",
          val: api.VStruct("Version", [
            ["major", api.VInt(parseInt(m[1], 10))],
            ["minor", api.VInt(parseInt(m[2], 10))],
            ["patch", api.VInt(parseInt(m[3], 10))],
            ["pre", api.VStr(m[4] || "")],
          ]),
        };
      }
      case "semver.is_valid":
        return { f: "Ok", val: api.VBool(/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(s0().trim())) };
      case "semver.compare": {
        const p = (s) => {
          const m = s.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
          return m ? { nums: [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)], pre: m[4] || "" } : { nums: [0, 0, 0], pre: "" };
        };
        const a = p(s0()), b = p(s1());
        for (let i = 0; i < 3; i++) {
          if (a.nums[i] !== b.nums[i]) return { f: "Ok", val: api.VInt(a.nums[i] > b.nums[i] ? 1 : -1) };
        }
        if (a.pre === b.pre) return { f: "Ok", val: api.VInt(0) };
        if (!a.pre && b.pre) return { f: "Ok", val: api.VInt(1) };
        if (a.pre && !b.pre) return { f: "Ok", val: api.VInt(-1) };
        return { f: "Ok", val: api.VInt(a.pre > b.pre ? 1 : -1) };
      }
      case "semver.bump_major":
      case "semver.bump_minor":
      case "semver.bump_patch": {
        const m = s0().trim().match(/^v?(\d+)\.(\d+)\.(\d+)/);
        if (!m) return { f: "Ok", val: api.VStr(s0()) };
        let [ma, mi, pa] = [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
        if (path.endsWith("major")) { ma++; mi = 0; pa = 0; }
        else if (path.endsWith("minor")) { mi++; pa = 0; }
        else pa++;
        return { f: "Ok", val: api.VStr(`${ma}.${mi}.${pa}`) };
      }

      // --- md / html / xml ---
      case "md.to_html": return { f: "Ok", val: api.VStr(markdownToHtml(s0())) };
      case "html.escape": case "xml.escape": return { f: "Ok", val: api.VStr(escapeHtml(s0())) };
      case "html.unescape":
        return { f: "Ok", val: api.VStr(s0().replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&")) };
      case "html.strip_tags": case "xml.strip_tags":
        return { f: "Ok", val: api.VStr(s0().replace(/<[^>]*>/g, "")) };

      // --- color ---
      case "color.rgb":
        return { f: "Ok", val: api.VStruct("Rgb", [["r", api.VInt(n0())], ["g", api.VInt(n1())], ["b", api.VInt(n2())]]) };
      case "color.parse_hex": {
        const m = s0().trim().match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
        if (!m) return { f: "Ok", val: api.VEnum("None") };
        return {
          f: "Ok",
          val: api.VEnum("Some", [api.VStruct("Rgb", [
            ["r", api.VInt(parseInt(m[1], 16))],
            ["g", api.VInt(parseInt(m[2], 16))],
            ["b", api.VInt(parseInt(m[3], 16))],
          ])]),
        };
      }
      case "color.to_hex": {
        if (args.length && args[0].k === "Struct") {
          const g = (k) => Math.max(0, Math.min(255, Math.round((args[0].fields.find(([f]) => f === k) || [, { v: 0 }])[1].v)));
          const hex = (v) => v.toString(16).padStart(2, "0");
          return { f: "Ok", val: api.VStr(`#${hex(g("r"))}${hex(g("g"))}${hex(g("b"))}`) };
        }
        return { f: "Ok", val: api.VStr("#000000") };
      }
      case "color.mix": {
        if (args.length >= 3 && args[0].k === "Struct" && args[1].k === "Struct") {
          const t = Math.max(0, Math.min(1, n2()));
          const gf = (st, k) => (st.fields.find(([f]) => f === k) || [, { v: 0 }])[1].v;
          const m = (k) => Math.round(gf(args[0], k) + (gf(args[1], k) - gf(args[0], k)) * t);
          return { f: "Ok", val: api.VStruct("Rgb", [["r", api.VInt(m("r"))], ["g", api.VInt(m("g"))], ["b", api.VInt(m("b"))]]) };
        }
        return { f: "Err", msg: "color.mix expects (Rgb, Rgb, f64)" };
      }
      case "color.lighten":
      case "color.darken": {
        if (args.length >= 2 && args[0].k === "Struct") {
          const amt = Math.max(0, Math.min(1, n1()));
          const gf = (k) => (args[0].fields.find(([f]) => f === k) || [, { v: 0 }])[1].v;
          const adj = (v) => path === "color.lighten"
            ? Math.round(v + (255 - v) * amt)
            : Math.round(v * (1 - amt));
          return {
            f: "Ok",
            val: api.VStruct("Rgb", [["r", api.VInt(adj(gf("r")))], ["g", api.VInt(adj(gf("g")))], ["b", api.VInt(adj(gf("b")))]]),
          };
        }
        return { f: "Err", msg: `${path} expects (Rgb, f64)` };
      }

      // --- kv / cache / graph / trie ---
      case "kv.Kv.new": return { f: "Ok", val: { k: "Kv", map: new Map() } };
      case "cache.Lru.new": return { f: "Ok", val: { k: "Lru", cap: Math.max(1, Math.trunc(n0())), map: new Map() } };
      case "graph.Graph.new": return { f: "Ok", val: { k: "Graph", adj: new Map() } };
      case "trie.Trie.new": return { f: "Ok", val: { k: "Trie", words: new Set() } };

      // --- rational / decimal ---
      case "rational.Rational.new": {
        const den = Math.trunc(n1());
        if (den === 0) return { f: "Err", msg: "Rational denominator cannot be zero" };
        let num = Math.trunc(n0()), d = den;
        if (d < 0) { num = -num; d = -d; }
        const g = gcd(num, d);
        return { f: "Ok", val: { k: "Rational", num: num / g, den: d / g } };
      }
      case "decimal.Decimal.parse":
      case "decimal.Decimal.from_i64": {
        const raw = s0().trim();
        if (raw === "" || !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)) {
          return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        }
        const val = Number(raw);
        if (!Number.isFinite(val)) return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        return { f: "Ok", val: { k: "Decimal", val } };
      }

      // --- jwt ---
      case "jwt.encode_hs256": {
        const header = b64EncodeBytes(utf8Bytes(JSON.stringify({ alg: "HS256", typ: "JWT" })), true);
        const payloadObj = args.length ? valToJs(args[0], api) : {};
        const payload = b64EncodeBytes(utf8Bytes(JSON.stringify(payloadObj)), true);
        const sig = b64EncodeBytes(hmacSha256Bytes(utf8Bytes(s1()), utf8Bytes(`${header}.${payload}`)), true);
        return { f: "Ok", val: api.VStr(`${header}.${payload}.${sig}`) };
      }
      case "jwt.verify_hs256": {
        const parts = s0().split(".");
        if (parts.length !== 3) return { f: "Ok", val: api.VBool(false) };
        const expected = b64EncodeBytes(hmacSha256Bytes(utf8Bytes(s1()), utf8Bytes(`${parts[0]}.${parts[1]}`)), true);
        return { f: "Ok", val: api.VBool(parts[2] === expected) };
      }
      case "jwt.decode": {
        const parts = s0().split(".");
        if (parts.length < 2) return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        try {
          const payload = JSON.parse(bytesToUtf8(b64DecodeBytes(parts[1])));
          return { f: "Ok", val: jsToVal(payload, api) };
        } catch (_) {
          return { f: "Raised", val: api.VStruct("Malformed", [["input", api.VStr(s0())]]) };
        }
      }

      // --- verify ---
      case "verify.for_all": {
        if (args.length >= 2 && args[0].k === "Vec" && args[1].k === "Closure") {
          for (const item of args[0].items) {
            const r = api.callClosure(args[1], [item]);
            if (r.f !== "Ok") return r;
            if (!(r.val.k === "Bool" && r.val.v)) return { f: "Ok", val: api.VBool(false) };
          }
          return { f: "Ok", val: api.VBool(true) };
        }
        return { f: "Err", msg: "verify.for_all expects (Vec, closure)" };
      }

      // --- sql / bsqlite ---
      case "sql.text": return { f: "Ok", val: api.VStr(s0()) };
      case "sql.int": return { f: "Ok", val: api.VInt(n0()) };
      case "sql.float": return { f: "Ok", val: api.VFloat(n0()) };
      case "sql.null": return { f: "Ok", val: api.UNIT };
      case "sql.exec_script":
      case "sql.exec":
      case "sql.query":
      case "sql.query_as": {
        if (!api.hasLayer("sql.sqlite.Memory") && !api.hasLayer("bsqlite.Memory")) {
          return { f: "Raised", val: api.VStruct("SqlError", [["msg", api.VStr("no SQL service provided (try provide { sql.sqlite.Memory })")]]) };
        }
        const params = args.length > 1 && args[1].k === "Vec"
          ? args[1].items.map((x) => valToJs(x, api))
          : [];
        try {
          const res = execSql(api.sqlDb, s0(), params);
          if (path === "sql.exec_script") return { f: "Ok", val: api.UNIT };
          if (path === "sql.exec") return { f: "Ok", val: api.VInt(res.affected) };
          const rows = res.rows.map((r) => api.VStruct("Row", Object.entries(r).map(([k, v]) => [k, jsToVal(v, api)])));
          return { f: "Ok", val: api.VVec(rows) };
        } catch (err) {
          return { f: "Raised", val: api.VStruct("SqlError", [["msg", api.VStr(err.message)]]) };
        }
      }
    }
    return null;
  }

  // --------------------------------------------------------------------------
  // Instance Methods for Package Types (Bytes, Set, VecDeque, Kv, Lru, Graph, Trie, Rational, Decimal, Timer)
  // --------------------------------------------------------------------------

  function callPackageMethod(recv, recvVar, name, args, api) {
    const s0 = () => (args.length ? api.valToStr(args[0]) : "");
    const n0 = () => (args.length && (args[0].k === "Int" || args[0].k === "Float") ? args[0].v : 0);

    if (recv.k === "Bytes") {
      if (name === "len") return { f: "Ok", val: api.VInt(recv.data.length) };
      if (name === "is_empty") return { f: "Ok", val: api.VBool(recv.data.length === 0) };
      if (name === "clear") { recv.data.length = 0; return { f: "Ok", val: api.UNIT }; }
      if (name === "push_byte") { recv.data.push(Math.trunc(n0()) & 0xff); return { f: "Ok", val: api.UNIT }; }
      if (name === "push_str" || name === "push_u64" || name === "push_i64") {
        for (const b of utf8Bytes(s0())) recv.data.push(b);
        return { f: "Ok", val: api.UNIT };
      }
      if (name === "to_str") return { f: "Ok", val: api.VStr(bytesToUtf8(new Uint8Array(recv.data))) };
    }

    if (recv.k === "Timer") {
      const ms = Math.max(0, performance.now() - recv.startMs);
      if (name === "elapsed_ms") return { f: "Ok", val: api.VInt(Math.round(ms)) };
      if (name === "elapsed_ns") return { f: "Ok", val: api.VInt(Math.round(ms * 1000000)) };
    }

    if (recv.k === "Set") {
      if (name === "len") return { f: "Ok", val: api.VInt(recv.items.length) };
      if (name === "contains") return { f: "Ok", val: api.VBool(args.length ? recv.items.some((x) => api.valEq(x, args[0])) : false) };
      if (name === "insert" && args.length) {
        const exists = recv.items.some((x) => api.valEq(x, args[0]));
        if (!exists) recv.items.push(api.cloneVal(args[0]));
        return { f: "Ok", val: api.VBool(!exists) };
      }
      if (name === "remove" && args.length) {
        const idx = recv.items.findIndex((x) => api.valEq(x, args[0]));
        if (idx >= 0) { recv.items.splice(idx, 1); return { f: "Ok", val: api.VBool(true) }; }
        return { f: "Ok", val: api.VBool(false) };
      }
      if (name === "items" || name === "items_view") return { f: "Ok", val: api.VVec(recv.items.map(api.cloneVal)) };
    }

    if (recv.k === "VecDeque") {
      if (name === "len") return { f: "Ok", val: api.VInt(recv.items.length) };
      if (name === "is_empty") return { f: "Ok", val: api.VBool(recv.items.length === 0) };
      if (name === "push_back" && args.length) { recv.items.push(api.cloneVal(args[0])); return { f: "Ok", val: api.UNIT }; }
      if (name === "push_front" && args.length) { recv.items.unshift(api.cloneVal(args[0])); return { f: "Ok", val: api.UNIT }; }
      if (name === "pop_back") return { f: "Ok", val: recv.items.length ? api.VEnum("Some", [recv.items.pop()]) : api.VEnum("None") };
      if (name === "pop_front") return { f: "Ok", val: recv.items.length ? api.VEnum("Some", [recv.items.shift()]) : api.VEnum("None") };
    }

    if (recv.k === "Kv") {
      if (name === "set" && args.length >= 2) { recv.map.set(s0(), api.cloneVal(args[1])); return { f: "Ok", val: api.UNIT }; }
      if (name === "get") return { f: "Ok", val: recv.map.has(s0()) ? api.VEnum("Some", [api.cloneVal(recv.map.get(s0()))]) : api.VEnum("None") };
      if (name === "has" || name === "contains") return { f: "Ok", val: api.VBool(recv.map.has(s0())) };
      if (name === "delete" || name === "remove") return { f: "Ok", val: api.VBool(recv.map.delete(s0())) };
      if (name === "keys") return { f: "Ok", val: api.VVec(Array.from(recv.map.keys()).map(api.VStr)) };
      if (name === "len") return { f: "Ok", val: api.VInt(recv.map.size) };
    }

    if (recv.k === "Lru") {
      if (name === "put" && args.length >= 2) {
        const k = s0();
        if (recv.map.has(k)) recv.map.delete(k);
        recv.map.set(k, api.cloneVal(args[1]));
        if (recv.map.size > recv.cap) recv.map.delete(recv.map.keys().next().value);
        return { f: "Ok", val: api.UNIT };
      }
      if (name === "get") {
        const k = s0();
        if (!recv.map.has(k)) return { f: "Ok", val: api.VEnum("None") };
        const v = recv.map.get(k);
        recv.map.delete(k);
        recv.map.set(k, v);
        return { f: "Ok", val: api.VEnum("Some", [api.cloneVal(v)]) };
      }
      if (name === "contains") return { f: "Ok", val: api.VBool(recv.map.has(s0())) };
      if (name === "len") return { f: "Ok", val: api.VInt(recv.map.size) };
    }

    if (recv.k === "Graph") {
      if (name === "add_edge" && args.length >= 2) {
        const u = s0(), v = api.valToStr(args[1]);
        if (!recv.adj.has(u)) recv.adj.set(u, []);
        if (!recv.adj.has(v)) recv.adj.set(v, []);
        recv.adj.get(u).push(v);
        return { f: "Ok", val: api.UNIT };
      }
      if (name === "neighbors") return { f: "Ok", val: api.VVec((recv.adj.get(s0()) || []).map(api.VStr)) };
      if (name === "bfs") {
        const start = s0(), vis = new Set([start]), q = [start], order = [];
        while (q.length) {
          const u = q.shift();
          order.push(api.VStr(u));
          for (const nb of recv.adj.get(u) || []) {
            if (!vis.has(nb)) { vis.add(nb); q.push(nb); }
          }
        }
        return { f: "Ok", val: api.VVec(order) };
      }
      if (name === "shortest_path" && args.length >= 2) {
        const start = s0(), goal = api.valToStr(args[1]);
        const prev = new Map([[start, null]]), q = [start];
        while (q.length) {
          const u = q.shift();
          if (u === goal) {
            const path = [];
            for (let cur = goal; cur !== null; cur = prev.get(cur)) path.push(api.VStr(cur));
            return { f: "Ok", val: api.VEnum("Some", [api.VVec(path.reverse())]) };
          }
          for (const nb of recv.adj.get(u) || []) {
            if (!prev.has(nb)) { prev.set(nb, u); q.push(nb); }
          }
        }
        return { f: "Ok", val: api.VEnum("None") };
      }
    }

    if (recv.k === "Trie") {
      if (name === "insert") { recv.words.add(s0()); return { f: "Ok", val: api.UNIT }; }
      if (name === "contains") return { f: "Ok", val: api.VBool(recv.words.has(s0())) };
      if (name === "starts_with") {
        const p = s0();
        for (const w of recv.words) if (w.startsWith(p)) return { f: "Ok", val: api.VBool(true) };
        return { f: "Ok", val: api.VBool(false) };
      }
      if (name === "autocomplete") {
        const p = s0();
        const matches = Array.from(recv.words).filter((w) => w.startsWith(p)).sort().map(api.VStr);
        return { f: "Ok", val: api.VVec(matches) };
      }
    }

    if (recv.k === "Rational") {
      const make = (num, den) => {
        if (den < 0) { num = -num; den = -den; }
        const g = gcd(num, den);
        return { k: "Rational", num: num / g, den: den / g };
      };
      if (name === "to_f64") return { f: "Ok", val: api.VFloat(recv.num / recv.den) };
      if (name === "to_str") return { f: "Ok", val: api.VStr(recv.den === 1 ? `${recv.num}` : `${recv.num}/${recv.den}`) };
      if (args.length && args[0].k === "Rational") {
        const o = args[0];
        if (name === "add") return { f: "Ok", val: make(recv.num * o.den + o.num * recv.den, recv.den * o.den) };
        if (name === "sub") return { f: "Ok", val: make(recv.num * o.den - o.num * recv.den, recv.den * o.den) };
        if (name === "mul") return { f: "Ok", val: make(recv.num * o.num, recv.den * o.den) };
        if (name === "div") {
          if (o.num === 0) return { f: "Err", msg: "Rational division by zero" };
          return { f: "Ok", val: make(recv.num * o.den, recv.den * o.num) };
        }
      }
    }

    if (recv.k === "Decimal") {
      if (name === "to_str") return { f: "Ok", val: api.VStr(String(recv.val)) };
      if (name === "round") {
        const places = Math.max(0, Math.min(20, Math.trunc(n0())));
        return { f: "Ok", val: { k: "Decimal", val: Number(recv.val.toFixed(places)) } };
      }
      if (args.length && args[0].k === "Decimal") {
        if (name === "add") return { f: "Ok", val: { k: "Decimal", val: Number((recv.val + args[0].val).toFixed(12)) } };
        if (name === "sub") return { f: "Ok", val: { k: "Decimal", val: Number((recv.val - args[0].val).toFixed(12)) } };
        if (name === "mul") return { f: "Ok", val: { k: "Decimal", val: Number((recv.val * args[0].val).toFixed(12)) } };
      }
    }

    return null;
  }

  function formatPackageVal(v, api) {
    switch (v.k) {
      case "Bytes": return `Bytes(${v.data.length} B)`;
      case "Timer": return `<Timer>`;
      case "Set": return `{${v.items.map(api.valDebug).join(", ")}}`;
      case "VecDeque": return `Deque[${v.items.map(api.valDebug).join(", ")}]`;
      case "Kv": return `Kv(${v.map.size} keys)`;
      case "Lru": return `Lru(${v.map.size}/${v.cap})`;
      case "Graph": return `Graph(${v.adj.size} nodes)`;
      case "Trie": return `Trie(${v.words.size} words)`;
      case "Rational": return v.den === 1 ? `${v.num}` : `${v.num}/${v.den}`;
      case "Decimal": return String(v.val);
      default: return null;
    }
  }

  const exported = {
    PACKAGE_CATALOG,
    lookupConstant,
    callPackagePath,
    callPackageMethod,
    formatPackageVal,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    global.BloodPackages = exported;
  }
})(typeof self !== "undefined" ? self : globalThis);
