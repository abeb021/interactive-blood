// Blood-my-PHP Ephemeral Blood Sandbox Worker (100% Pure JavaScript)
// Spawned fresh for every single run and immediately terminated by the host page
// the moment execution finishes (or times out).

const MAX_STEPS = 250000;
const MAX_DEPTH = 128;
const MAX_OUTPUT_BYTES = 262144; // 256 KiB cap for stdout / stderr
const MAX_VEC_FILLED = 100000;   // prevent Vec.filled OOM

// Load Blood baseline packages (std.* + pure-compute first-party pkg/*)
let PKG = null;
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  try {
    importScripts("blood-packages.js" + (self.location && self.location.search ? self.location.search : ""));
    PKG = self.BloodPackages || null;
  } catch (_) {
    PKG = null;
  }
} else if (typeof module !== "undefined" && module.exports) {
  try { PKG = require("./blood-packages.js"); } catch (_) { PKG = null; }
} else if (typeof window !== "undefined") {
  PKG = window.BloodPackages || null;
}

// ============================================================================
// 1. Lexer
// ============================================================================

const KEYWORDS = new Set([
  "fn", "pub", "priv", "let", "const", "struct", "enum", "service", "layer",
  "impl", "if", "else", "is", "match", "while", "for", "in", "loop", "break",
  "continue", "return", "fail", "try", "catch", "provide", "needs", "fails",
  "test", "assert", "mut", "move", "namespace", "true", "false", "defer", "type",
]);

function isAlpha(ch) {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_";
}
function isDigit(ch) {
  return ch >= "0" && ch <= "9";
}
function isHex(ch) {
  return isDigit(ch) || (ch >= "a" && ch <= "f") || (ch >= "A" && ch <= "F");
}
function isAlnum(ch) {
  return isAlpha(ch) || isDigit(ch);
}

class LexError extends Error {
  constructor(msg, line, col) {
    super(`lex error at ${line}:${col}: ${msg}`);
  }
}

function tokenize(src) {
  let pos = 0;
  let line = 1;
  let col = 1;
  const tokens = [];

  const peek = (off = 0) => (pos + off < src.length ? src[pos + off] : null);
  const advance = () => {
    const ch = src[pos++];
    if (ch === "\n") {
      line++;
      col = 1;
    } else {
      col++;
    }
    return ch;
  };
  const push = (kind, text, l, c) => tokens.push({ kind, text, line: l, col: c });

  function readEscape(l, c) {
    const ch = peek();
    if (ch === null) throw new LexError("unterminated escape sequence", l, c);
    advance();
    switch (ch) {
      case "n": return "\n";
      case "r": return "\r";
      case "t": return "\t";
      case "\\": return "\\";
      case '"': return '"';
      case "'": return "'";
      case "$": return "$";
      case "0": return "\0";
      default: return ch;
    }
  }

  function lexString(startLine, startCol) {
    advance(); // opening "
    let buf = "";
    let hasInterp = false;

    while (peek() !== null) {
      const ch = peek();
      if (ch === '"') {
        advance();
        push(hasInterp ? "InterpEnd" : "Str", buf, startLine, startCol);
        return;
      }
      if (ch === "\\") {
        advance();
        buf += readEscape(line, col);
        continue;
      }
      if (ch === "$") {
        const next = peek(1);
        if (next === "$") {
          advance();
          advance();
          buf += "$";
          continue;
        }
        if (next === "{") {
          push(hasInterp ? "InterpMid" : "InterpStart", buf, startLine, startCol);
          buf = "";
          hasInterp = true;
          advance(); // $
          advance(); // {
          let depth = 1;
          while (depth > 0) {
            if (peek() === null) {
              throw new LexError("unterminated string interpolation ${...}", startLine, startCol);
            }
            if (peek() === "}" && depth === 1) {
              advance();
              depth = 0;
              break;
            }
            const before = tokens.length;
            lexOne();
            if (tokens.length > before) {
              const last = tokens[tokens.length - 1].kind;
              if (last === "{") depth++;
              else if (last === "}" && depth > 1) depth--;
            }
          }
          continue;
        }
        if (next !== null && isAlpha(next)) {
          push(hasInterp ? "InterpMid" : "InterpStart", buf, startLine, startCol);
          buf = "";
          hasInterp = true;
          advance(); // $
          const idLine = line;
          const idCol = col;
          let ident = "";
          while (peek() !== null && isAlnum(peek())) ident += advance();
          push("Ident", ident, idLine, idCol);
          continue;
        }
      }
      buf += advance();
    }
    throw new LexError("unterminated string literal", startLine, startCol);
  }

  function lexNumber(l, c) {
    let buf = "";
    let isFloat = false;
    if (peek() === "0" && (peek(1) === "x" || peek(1) === "X")) {
      buf += advance() + advance();
      while (peek() !== null && (isHex(peek()) || peek() === "_")) {
        const ch = advance();
        if (ch !== "_") buf += ch;
      }
    } else {
      while (peek() !== null && (isDigit(peek()) || peek() === "_")) {
        const ch = advance();
        if (ch !== "_") buf += ch;
      }
      if (peek() === "." && peek(1) !== null && isDigit(peek(1))) {
        isFloat = true;
        buf += advance();
        while (peek() !== null && (isDigit(peek()) || peek() === "_")) {
          const ch = advance();
          if (ch !== "_") buf += ch;
        }
      }
    }
    if (peek() === "u" || peek() === "i" || peek() === "f") {
      if (peek() === "f") isFloat = true;
      advance();
      while (peek() !== null && isDigit(peek())) advance();
    }
    push(isFloat ? "Float" : "Int", buf, l, c);
  }

  function lexOne() {
    while (peek() === " " || peek() === "\t" || peek() === "\r") advance();
    const ch = peek();
    if (ch === null) return;
    const l = line;
    const c = col;

    if (ch === "\n") {
      advance();
      push("Newline", "\n", l, c);
      return;
    }
    if (ch === "/" && peek(1) === "/") {
      while (peek() !== null && peek() !== "\n") advance();
      return;
    }
    if (ch === "r" && peek(1) === '"') {
      advance();
      advance();
      let buf = "";
      while (peek() !== null && peek() !== '"') buf += advance();
      if (peek() !== '"') throw new LexError("unterminated raw string", l, c);
      advance();
      push("Str", buf, l, c);
      return;
    }
    if (ch === '"') {
      lexString(l, c);
      return;
    }
    if (ch === "'") {
      advance();
      let val;
      if (peek() === "\\") {
        advance();
        val = readEscape(l, c).charCodeAt(0);
      } else if (peek() !== null) {
        val = advance().charCodeAt(0);
      } else {
        throw new LexError("unterminated char literal", l, c);
      }
      if (peek() !== "'") throw new LexError("expected closing '", l, c);
      advance();
      push("Int", String(val), l, c);
      return;
    }
    if (isDigit(ch)) {
      lexNumber(l, c);
      return;
    }
    if (isAlpha(ch)) {
      let word = "";
      while (peek() !== null && isAlnum(peek())) word += advance();
      push(KEYWORDS.has(word) ? `kw:${word}` : "Ident", word, l, c);
      return;
    }

    advance();
    const two = ch + (peek() ?? "");
    const three = two + (peek(1) ?? "");
    if (three === "..=") {
      advance();
      advance();
      push("..=", "..=", l, c);
      return;
    }
    if (["..", "??", "==", "=>", "!=", "<=", ">=", "&&", "||", "+=", "-=", "->", "*=", "/=", "%="].includes(two)) {
      advance();
      push(two, two, l, c);
      return;
    }
    if ("(){}[],:;.@^+-%*/=!<>|&?".includes(ch)) {
      push(ch, ch, l, c);
      return;
    }
    throw new LexError(`unexpected character '${ch}'`, l, c);
  }

  while (pos < src.length) lexOne();
  push("Eof", "", line, col);
  return tokens;
}

// ============================================================================
// 2. Parser
// ============================================================================

class ParseError extends Error {
  constructor(msg, tok) {
    super(`parse error at ${tok.line}:${tok.col}: ${msg}`);
  }
}

function parseProgram(tokens) {
  let pos = 0;
  const prog = { fns: [], consts: [], structs: [], enums: [], layers: [], tests: [] };

  const cur = () => tokens[pos] || { kind: "Eof", text: "", line: 0, col: 0 };
  const kind = (off = 0) => (tokens[pos + off] ? tokens[pos + off].kind : "Eof");
  const adv = () => tokens[pos++] || { kind: "Eof", text: "", line: 0, col: 0 };
  const skipNl = () => { while (kind() === "Newline" || kind() === ";") adv(); };
  const skipOnlyNl = () => { while (kind() === "Newline") adv(); };

  function expect(k, what) {
    const t = cur();
    if (t.kind !== k) throw new ParseError(`expected ${what}, got '${t.text}'`, t);
    return adv();
  }

  function skipAttr() {
    adv(); // @
    if (kind() === "Ident") {
      adv();
      while (kind() === ".") { adv(); if (kind() === "Ident") adv(); }
    }
    if (kind() === "(") {
      let d = 1;
      adv();
      while (d > 0 && kind() !== "Eof") {
        if (kind() === "(") d++;
        else if (kind() === ")") d--;
        adv();
      }
    }
  }

  function skipGenerics() {
    if (kind() !== "<") return;
    let d = 1;
    adv();
    while (d > 0 && kind() !== "Eof") {
      if (kind() === "<") d++;
      else if (kind() === ">") d--;
      adv();
    }
  }

  function parseTypeStr() {
    let out = "";
    if (kind() === "kw:mut" || kind() === "kw:move") adv();
    if (kind() === "Ident" && cur().text === "view") adv();
    if (kind() === "(") {
      let d = 1;
      out += adv().text;
      while (d > 0 && kind() !== "Eof") {
        const t = adv();
        if (t.kind === "(") d++;
        else if (t.kind === ")") d--;
        out += t.text;
      }
      if (kind() === "->") { adv(); out += "->" + parseTypeStr(); }
      return out;
    }
    if (kind() === "[") {
      let d = 1;
      out += adv().text;
      while (d > 0 && kind() !== "Eof") {
        const t = adv();
        if (t.kind === "[") d++;
        else if (t.kind === "]") d--;
        out += t.text;
      }
      return out;
    }
    if (kind() === "Ident") {
      out += adv().text;
      while (kind() === ".") { adv(); out += "."; if (kind() === "Ident") out += adv().text; }
      if (kind() === "<") {
        let d = 1;
        out += adv().text;
        while (d > 0 && kind() !== "Eof") {
          const t = adv();
          if (t.kind === "<") d++;
          else if (t.kind === ">") d--;
          out += t.text;
        }
      }
      if (kind() === "->") { adv(); out += "->" + parseTypeStr(); }
    }
    return out;
  }

  function parseBraceList() {
    const items = [];
    expect("{", "{");
    skipOnlyNl();
    while (kind() !== "}" && kind() !== "Eof") {
      if (kind() === "Ident") {
        let name = adv().text;
        while (kind() === ".") { adv(); name += "."; if (kind() === "Ident") name += adv().text; }
        if (kind() === "=") {
          adv();
          let rhs = "";
          if (kind() === "Ident") {
            rhs += adv().text;
            while (kind() === ".") { adv(); rhs += "."; if (kind() === "Ident") rhs += adv().text; }
          }
          if (rhs) name = rhs;
        }
        items.push(name);
      } else {
        adv();
      }
      if (kind() === ",") adv();
      skipOnlyNl();
    }
    expect("}", "}");
    return items;
  }

  function parseParams() {
    const params = [];
    expect("(", "(");
    skipOnlyNl();
    while (kind() !== ")" && kind() !== "Eof") {
      let isMut = false;
      while (kind() === "kw:mut" || kind() === "kw:move") {
        if (kind() === "kw:mut") isMut = true;
        adv();
      }
      const name = expect("Ident", "parameter name").text;
      let tyName = "";
      if (kind() === ":") { adv(); tyName = parseTypeStr(); }
      const defaultExpr = kind() === "=" ? (adv(), parseExpr(0, true)) : null;
      params.push({ name, isMut, tyName, defaultExpr });
      skipOnlyNl();
      if (kind() === ",") { adv(); skipOnlyNl(); }
    }
    expect(")", ")");
    return params;
  }

  function parseFn(defaultOwner = null) {
    expect("kw:fn", "fn");
    let owner = defaultOwner;
    let name = expect("Ident", "function name").text;
    if (kind() === ".") {
      adv();
      owner = name;
      name = expect("Ident", "method name").text;
    }
    skipGenerics();
    const params = parseParams();
    if (kind() === "->") { adv(); parseTypeStr(); }
    while (kind() === "kw:needs" || kind() === "kw:fails") {
      adv();
      parseBraceList();
    }
    skipOnlyNl();
    const body = kind() === "{" ? parseBlock() : { type: "Unit" };
    return { name, owner, params, body };
  }

  function parseStruct() {
    expect("kw:struct", "struct");
    const name = expect("Ident", "struct name").text;
    skipGenerics();
    const fields = [];
    if (kind() === "{") {
      adv();
      skipNl();
      while (kind() !== "}" && kind() !== "Eof") {
        while (kind() === "@") skipAttr();
        if (kind() === "kw:pub" || kind() === "kw:priv") adv();
        const fname = expect("Ident", "field name").text;
        expect(":", ":");
        parseTypeStr();
        const defaultExpr = kind() === "=" ? (adv(), parseExpr(0, true)) : null;
        fields.push({ name: fname, defaultExpr });
        if (kind() === ",") adv();
        skipNl();
      }
      expect("}", "}");
    }
    return { name, fields };
  }

  function parseEnum() {
    expect("kw:enum", "enum");
    const name = expect("Ident", "enum name").text;
    skipGenerics();
    const variants = [];
    expect("{", "{");
    skipNl();
    while (kind() !== "}" && kind() !== "Eof") {
      variants.push(expect("Ident", "variant name").text);
      if (kind() === "(" || kind() === "{") {
        const open = kind();
        const close = open === "(" ? ")" : "}";
        let d = 1;
        adv();
        while (d > 0 && kind() !== "Eof") {
          if (kind() === open) d++;
          else if (kind() === close) d--;
          adv();
        }
      }
      if (kind() === ",") adv();
      skipNl();
    }
    expect("}", "}");
    return { name, variants };
  }

  function parseLayer() {
    expect("kw:layer", "layer");
    let name = expect("Ident", "layer name").text;
    while (kind() === ".") { adv(); name += "." + expect("Ident", "layer segment").text; }
    let serviceName = "";
    if (kind() === ":") {
      adv();
      serviceName = expect("Ident", "service name").text;
      while (kind() === ".") { adv(); serviceName += "." + expect("Ident", "service segment").text; }
    }
    while (kind() === "kw:needs" || kind() === "kw:fails") { adv(); parseBraceList(); }
    const methods = [];
    expect("{", "{");
    skipNl();
    while (kind() !== "}" && kind() !== "Eof") {
      while (kind() === "@") skipAttr();
      if (kind() === "kw:pub" || kind() === "kw:priv") adv();
      if (kind() === "kw:fn") methods.push(parseFn(null));
      else adv();
      skipNl();
    }
    expect("}", "}");
    return { name, serviceName, methods };
  }

  function parseTest() {
    expect("kw:test", "test");
    const title = expect("Str", "test title").text;
    const params = kind() === "(" ? parseParams() : [];
    while (kind() === "kw:needs" || kind() === "kw:fails") { adv(); parseBraceList(); }
    const body = parseBlock();
    return { title, params, body };
  }

  function parseIntVal(text) {
    return text.startsWith("0x") || text.startsWith("0X")
      ? parseInt(text.slice(2), 16)
      : parseInt(text, 10);
  }

  function parseVariantPatTail(tag) {
    const subpats = [];
    const fieldNames = [];
    if (kind() === "(") {
      adv();
      while (kind() !== ")" && kind() !== "Eof") {
        subpats.push(parsePattern());
        if (kind() === ",") adv();
      }
      expect(")", ")");
    } else if (kind() === "{") {
      adv();
      while (kind() !== "}" && kind() !== "Eof") {
        if (kind() === "..") { adv(); if (kind() === ",") adv(); break; }
        const fname = expect("Ident", "field name").text;
        const fpat = kind() === ":" ? (adv(), parsePattern()) : { kind: "Ident", name: fname };
        fieldNames.push(fname);
        subpats.push(fpat);
        if (kind() === ",") adv();
      }
      expect("}", "}");
    }
    return { kind: "Variant", tag, subpats, fieldNames };
  }

  function parsePatternAtom() {
    const t = cur();
    if (t.kind === "Ident" && t.text === "_") { adv(); return { kind: "Wildcard" }; }
    if (t.kind === "kw:true") { adv(); return { kind: "Bool", val: true }; }
    if (t.kind === "kw:false") { adv(); return { kind: "Bool", val: false }; }
    if (t.kind === "Int") { adv(); return { kind: "Int", val: parseIntVal(t.text) }; }
    if (t.kind === "-" && kind(1) === "Int") {
      adv();
      return { kind: "Int", val: -parseIntVal(adv().text) };
    }
    if (t.kind === "Str") { adv(); return { kind: "Str", val: t.text }; }
    if (t.kind === "(") {
      adv();
      const items = [];
      while (kind() !== ")" && kind() !== "Eof") {
        items.push(parsePattern());
        if (kind() === ",") adv();
      }
      expect(")", ")");
      return { kind: "Tuple", items };
    }
    if (t.kind === ".") {
      adv();
      return parseVariantPatTail(expect("Ident", "variant name").text);
    }
    if (t.kind === "Ident") {
      const name = adv().text;
      if (kind() === ".") {
        let seg = name;
        while (kind() === ".") { adv(); seg = expect("Ident", "variant segment").text; }
        return parseVariantPatTail(seg);
      }
      if (kind() === "(") return parseVariantPatTail(name);
      if (kind() === "{") {
        adv();
        const fields = [];
        while (kind() !== "}" && kind() !== "Eof") {
          if (kind() === "..") { adv(); if (kind() === ",") adv(); break; }
          const fname = expect("Ident", "field name").text;
          const fpat = kind() === ":" ? (adv(), parsePattern()) : { kind: "Ident", name: fname };
          fields.push([fname, fpat]);
          if (kind() === ",") adv();
        }
        expect("}", "}");
        return { kind: "Struct", name, fields };
      }
      if (name[0] >= "A" && name[0] <= "Z") {
        return { kind: "Variant", tag: name, subpats: [], fieldNames: [] };
      }
      return { kind: "Ident", name };
    }
    throw new ParseError(`expected pattern, got '${t.text}'`, t);
  }

  function parsePattern() {
    const first = parsePatternAtom();
    if (kind() !== "|") return first;
    const alts = [first];
    while (kind() === "|") { adv(); alts.push(parsePatternAtom()); }
    return { kind: "Or", alts };
  }

  function isClosureBrace() {
    if (kind() !== "{") return false;
    let i = 1;
    while (kind(i) === "Newline") i++;
    if (kind(i) === "=>") return true;
    const skipTypeLookahead = () => {
      if (kind(i) === "kw:mut" || kind(i) === "kw:move") i++;
      if (kind(i) === "Ident" && tokens[pos + i]?.text === "view") i++;
      if (kind(i) === "(" || kind(i) === "[") {
        const open = kind(i), close = open === "(" ? ")" : "]";
        let d = 1;
        i++;
        while (d > 0 && kind(i) !== "Eof") {
          if (kind(i) === open) d++;
          else if (kind(i) === close) d--;
          i++;
        }
      } else if (kind(i) === "Ident") {
        i++;
        while (kind(i) === ".") { i++; if (kind(i) === "Ident") i++; }
        if (kind(i) === "<") {
          let d = 1;
          i++;
          while (d > 0 && kind(i) !== "Eof") {
            if (kind(i) === "<") d++;
            else if (kind(i) === ">") d--;
            i++;
          }
        }
      }
      if (kind(i) === "->") { i++; skipTypeLookahead(); }
    };
    while (i < 128 && kind(i) !== "Eof") {
      const k = kind(i);
      if (k === "kw:mut" || k === "kw:move") { i++; continue; }
      if (k === "Ident") {
        i++;
        if (kind(i) === ":") { i++; skipTypeLookahead(); }
        if (kind(i) === ",") { i++; continue; }
        return kind(i) === "=>";
      }
      return false;
    }
    return false;
  }

  function parseBraceClosure() {
    expect("{", "{");
    skipOnlyNl();
    const params = [];
    if (kind() !== "=>") {
      while (kind() !== "=>" && kind() !== "Eof") {
        while (kind() === "kw:mut" || kind() === "kw:move") adv();
        params.push(expect("Ident", "closure param").text);
        if (kind() === ":") { adv(); parseTypeStr(); }
        if (kind() === ",") adv();
      }
    }
    expect("=>", "=>");
    const body = parseBlockBody();
    expect("}", "}");
    return { type: "Closure", params, body };
  }

  function parseBlock() {
    expect("{", "{");
    const body = parseBlockBody();
    expect("}", "}");
    return body;
  }

  function parseBlockBody() {
    skipNl();
    const stmts = [];
    let tail = null;
    while (kind() !== "}" && kind() !== "Eof") {
      const k = kind();
      if (k === "kw:let") {
        adv();
        const pat = parsePattern();
        if (kind() === ":") { adv(); parseTypeStr(); }
        expect("=", "=");
        const init = parseExpr(0, true);
        const elseBr = kind() === "kw:else" ? (adv(), parseBlock()) : null;
        stmts.push({ type: "Let", pat, init, elseBr });
      } else if (k === "kw:return" || k === "kw:break") {
        adv();
        const hasVal = !["Newline", "}", ";", "Eof"].includes(kind());
        const value = hasVal ? parseExpr(0, true) : null;
        stmts.push({ type: k === "kw:return" ? "Return" : "Break", value });
      } else if (k === "kw:continue") {
        adv();
        const args = [];
        if (kind() === "(") {
          adv();
          while (kind() !== ")" && kind() !== "Eof") {
            args.push(parseExpr(0, true));
            if (kind() === ",") adv();
          }
          expect(")", ")");
        }
        stmts.push({ type: "Continue", args });
      } else if (k === "kw:fail") {
        adv();
        stmts.push({ type: "Fail", value: parseExpr(0, true) });
      } else if (k === "kw:assert") {
        const line = cur().line;
        adv();
        const cond = parseExpr(0, true);
        const msg = kind() === "," ? (adv(), parseExpr(0, true)) : null;
        stmts.push({ type: "Assert", cond, msg, line });
      } else if (k === "kw:defer") {
        adv();
        stmts.push({ type: "Defer", expr: parseExpr(0, true) });
      } else {
        const e = parseExpr(0, true);
        if (["=", "+=", "-=", "*=", "/=", "%="].includes(kind())) {
          const op = adv().kind;
          const value = parseExpr(0, true);
          stmts.push({ type: "Assign", target: e, op, value });
        } else {
          const hadSemi = kind() === ";";
          skipNl();
          if (kind() === "}" && !hadSemi) {
            tail = e;
            break;
          }
          stmts.push({ type: "ExprStmt", expr: e });
          continue;
        }
      }
      skipNl();
    }
    return { type: "Block", stmts, tail };
  }

  function parseMatchArms() {
    const arms = [];
    expect("{", "{");
    skipNl();
    while (kind() !== "}" && kind() !== "Eof") {
      const pat = parsePattern();
      const guard = kind() === "kw:if" ? (adv(), parseExpr(0, false)) : null;
      expect("=>", "=>");
      const body = parseExpr(0, true);
      arms.push({ pat, guard, body });
      if (kind() === ",") adv();
      skipNl();
    }
    expect("}", "}");
    return arms;
  }

  function parseCallArgs() {
    const args = [];
    expect("(", "(");
    skipOnlyNl();
    while (kind() !== ")" && kind() !== "Eof") {
      while (kind() === "kw:mut" || kind() === "kw:move") adv();
      let name = null;
      if (kind() === "Ident" && kind(1) === ":") {
        name = adv().text;
        adv();
      }
      args.push({ name, expr: parseExpr(0, true) });
      skipOnlyNl();
      if (kind() === ",") { adv(); skipOnlyNl(); }
    }
    expect(")", ")");
    return args;
  }

  function parsePrimary(allowStruct) {
    const t = cur();
    if (t.kind === "kw:mut" || t.kind === "kw:move") { adv(); return parsePrimary(allowStruct); }
    if (t.kind === "Int") { adv(); return { type: "Int", val: parseIntVal(t.text) }; }
    if (t.kind === "Float") { adv(); return { type: "Float", val: parseFloat(t.text) }; }
    if (t.kind === "kw:true") { adv(); return { type: "Bool", val: true }; }
    if (t.kind === "kw:false") { adv(); return { type: "Bool", val: false }; }
    if (t.kind === "Str") { adv(); return { type: "Str", val: t.text }; }
    if (t.kind === "InterpStart") {
      const parts = [];
      const first = adv().text;
      if (first) parts.push({ isExpr: false, text: first });
      while (kind() !== "Eof") {
        parts.push({ isExpr: true, expr: parseExpr(0, true) });
        if (kind() === "InterpMid") {
          const mid = adv().text;
          if (mid) parts.push({ isExpr: false, text: mid });
        } else if (kind() === "InterpEnd") {
          const end = adv().text;
          if (end) parts.push({ isExpr: false, text: end });
          break;
        } else {
          break;
        }
      }
      return { type: "Interp", parts };
    }
    if (t.kind === "-" || t.kind === "!") {
      adv();
      return { type: "Unary", op: t.kind, expr: parseExpr(90, allowStruct) };
    }
    if (t.kind === "kw:try") {
      adv();
      return { type: "TryWrap", expr: parseExpr(15, allowStruct) };
    }
    if (t.kind === "|") {
      adv();
      const params = [];
      while (kind() !== "|" && kind() !== "Eof") {
        params.push(expect("Ident", "closure param").text);
        if (kind() === ":") { adv(); parseTypeStr(); }
        if (kind() === ",") adv();
      }
      expect("|", "|");
      return { type: "Closure", params, body: parseExpr(0, true) };
    }
    if (t.kind === "||") {
      adv();
      return { type: "Closure", params: [], body: parseExpr(0, true) };
    }
    if (t.kind === ".") {
      adv();
      const tag = expect("Ident", "variant name").text;
      const args = [];
      const named = [];
      if (kind() === "(") {
        for (const a of parseCallArgs()) args.push(a.expr);
      } else if (allowStruct && kind() === "{") {
        adv();
        skipNl();
        while (kind() !== "}" && kind() !== "Eof") {
          const fname = expect("Ident", "field name").text;
          const value = kind() === ":" ? (adv(), parseExpr(0, true)) : { type: "Ident", name: fname };
          named.push({ name: fname, value });
          if (kind() === ",") adv();
          skipNl();
        }
        expect("}", "}");
      }
      return { type: "VariantLit", tag, args, named };
    }
    if (t.kind === "(") {
      adv();
      skipOnlyNl();
      if (kind() === ")") { adv(); return { type: "Unit" }; }
      const first = parseExpr(0, true);
      skipOnlyNl();
      if (kind() === ",") {
        const items = [first];
        while (kind() === ",") {
          adv();
          skipOnlyNl();
          if (kind() === ")") break;
          items.push(parseExpr(0, true));
          skipOnlyNl();
        }
        expect(")", ")");
        return { type: "TupleLit", items };
      }
      expect(")", ")");
      return first;
    }
    if (t.kind === "[") {
      adv();
      skipOnlyNl();
      const items = [];
      while (kind() !== "]" && kind() !== "Eof") {
        items.push(parseExpr(0, true));
        skipOnlyNl();
        if (kind() === ",") { adv(); skipOnlyNl(); }
      }
      expect("]", "]");
      return { type: "VecLit", items };
    }
    if (t.kind === "{") {
      return isClosureBrace() ? parseBraceClosure() : parseBlock();
    }
    if (t.kind === "kw:if") {
      adv();
      const cond = parseExpr(0, false);
      const isPat = kind() === "kw:is" ? (adv(), parsePattern()) : null;
      const thenBr = parseBlock();
      let elseBr = null;
      if (kind() === "kw:else") {
        adv();
        elseBr = kind() === "kw:if" ? parsePrimary(allowStruct) : parseBlock();
      }
      return { type: "If", cond, isPat, thenBr, elseBr };
    }
    if (t.kind === "kw:match") {
      adv();
      const scrutinee = parseExpr(0, false);
      return { type: "Match", scrutinee, arms: parseMatchArms() };
    }
    if (t.kind === "kw:while") {
      adv();
      const cond = parseExpr(0, false);
      const isPat = kind() === "kw:is" ? (adv(), parsePattern()) : null;
      return { type: "While", cond, isPat, body: parseBlock() };
    }
    if (t.kind === "kw:for") {
      adv();
      const varName = expect("Ident", "loop variable").text;
      expect("kw:in", "in");
      while (kind() === "kw:mut" || kind() === "kw:move") adv();
      const iter = parseExpr(0, false);
      const body = parseBlock();
      const elseBr = kind() === "kw:else" ? (adv(), parseBlock()) : null;
      return { type: "For", varName, iter, body, elseBr };
    }
    if (t.kind === "kw:loop") {
      adv();
      const inits = [];
      if (kind() === "(") {
        adv();
        while (kind() !== ")" && kind() !== "Eof") {
          const vname = expect("Ident", "loop var").text;
          if (kind() === ":") { adv(); parseTypeStr(); }
          expect("=", "=");
          inits.push({ name: vname, initExpr: parseExpr(0, true) });
          if (kind() === ",") adv();
        }
        expect(")", ")");
      }
      return { type: "Loop", inits, body: parseBlock() };
    }
    if (t.kind === "kw:provide") {
      adv();
      const layers = parseBraceList();
      return { type: "Provide", layers, body: parseBlock() };
    }
    if (t.kind === "Ident") {
      const name = adv().text;
      if (allowStruct && kind() === "{" && name[0] >= "A" && name[0] <= "Z") {
        adv();
        skipNl();
        const fields = [];
        let spread = null;
        while (kind() !== "}" && kind() !== "Eof") {
          if (kind() === "..") {
            adv();
            spread = parseExpr(0, true);
            if (kind() === ",") adv();
            skipNl();
            break;
          }
          const fname = expect("Ident", "field name").text;
          const value = kind() === ":" ? (adv(), parseExpr(0, true)) : { type: "Ident", name: fname };
          fields.push({ name: fname, value });
          if (kind() === ",") adv();
          skipNl();
        }
        expect("}", "}");
        return { type: "StructLit", name, fields, spread };
      }
      return { type: "Ident", name };
    }
    throw new ParseError(`unexpected token '${t.text}'`, t);
  }

  function parsePostfix(allowStruct) {
    let expr = parsePrimary(allowStruct);
    while (true) {
      const k = kind();
      if (k === ".") {
        adv();
        if (kind() === "Int") {
          expr = { type: "TupleIndex", target: expr, idx: parseIntVal(adv().text) };
        } else {
          const mname = expect("Ident", "field or method name").text;
          if (kind() === "<") {
            const saved = pos;
            let d = 1;
            adv();
            let valid = true;
            while (d > 0 && kind() !== "Eof") {
              if (kind() === "<") d++;
              else if (kind() === ">") d--;
              else if (["Newline", ";", "{"].includes(kind())) { valid = false; break; }
              adv();
            }
            if (!valid || (kind() !== "(" && kind() !== ".")) pos = saved;
          }
          if (kind() === "(") {
            const args = parseCallArgs();
            if (allowStruct && isClosureBrace()) args.push({ name: null, expr: parseBraceClosure() });
            expr = { type: "MethodCall", target: expr, name: mname, args };
          } else if (allowStruct && isClosureBrace()) {
            expr = { type: "MethodCall", target: expr, name: mname, args: [{ name: null, expr: parseBraceClosure() }] };
          } else {
            expr = { type: "Field", target: expr, name: mname };
          }
        }
      } else if (k === "(") {
        const args = parseCallArgs();
        if (allowStruct && isClosureBrace()) args.push({ name: null, expr: parseBraceClosure() });
        expr = { type: "Call", callee: expr, args };
      } else if (k === "[") {
        adv();
        const index = parseExpr(0, true);
        expect("]", "]");
        expr = { type: "Index", target: expr, index };
      } else if (k === "?") {
        adv();
        expr = { type: "TryProp", expr };
      } else if (k === "kw:catch") {
        adv();
        expr = { type: "Catch", expr, arms: parseMatchArms() };
      } else {
        break;
      }
    }
    return expr;
  }

  const PREC = {
    "??": 10, "||": 20, "&&": 30,
    "==": 40, "!=": 40, "<": 40, "<=": 40, ">": 40, ">=": 40,
    "..": 45, "..=": 45,
    "|": 50, "^": 52, "&": 54,
    "+": 60, "-": 60,
    "*": 70, "/": 70, "%": 70,
  };

  function parseExpr(minPrec, allowStruct) {
    let lhs = parsePostfix(allowStruct);
    while (true) {
      const k = kind();
      if (k === "kw:is" && 40 >= minPrec) {
        adv();
        lhs = { type: "IsPat", target: lhs, pat: parsePattern() };
        continue;
      }
      const p = PREC[k] || 0;
      if (p === 0 || p < minPrec) break;
      const op = adv().kind;
      const rhs = parseExpr(p + 1, allowStruct);
      lhs = { type: "Binary", op, lhs, rhs };
    }
    return lhs;
  }

  skipNl();
  while (kind() !== "Eof") {
    while (kind() === "@") { skipAttr(); skipNl(); }
    if (kind() === "kw:pub" || kind() === "kw:priv") adv();
    const k = kind();
    if (k === "kw:namespace" || k === "kw:type") {
      adv();
      while (!["Newline", ";", "Eof"].includes(kind())) adv();
    } else if (k === "kw:fn") {
      prog.fns.push(parseFn(null));
    } else if (k === "kw:const") {
      adv();
      const name = expect("Ident", "const name").text;
      if (kind() === ":") { adv(); parseTypeStr(); }
      expect("=", "=");
      prog.consts.push({ name, value: parseExpr(0, true) });
    } else if (k === "kw:struct") {
      prog.structs.push(parseStruct());
    } else if (k === "kw:enum") {
      prog.enums.push(parseEnum());
    } else if (k === "kw:service") {
      adv();
      while (kind() !== "{" && kind() !== "Eof") adv();
      if (kind() === "{") {
        let d = 1;
        adv();
        while (d > 0 && kind() !== "Eof") {
          if (kind() === "{") d++;
          else if (kind() === "}") d--;
          adv();
        }
      }
    } else if (k === "kw:layer") {
      prog.layers.push(parseLayer());
    } else if (k === "kw:impl") {
      adv();
      skipGenerics();
      let target = expect("Ident", "type name").text;
      if (kind() === "kw:for") { adv(); target = expect("Ident", "type name").text; }
      skipGenerics();
      expect("{", "{");
      skipNl();
      while (kind() !== "}" && kind() !== "Eof") {
        while (kind() === "@") skipAttr();
        if (kind() === "kw:pub" || kind() === "kw:priv") adv();
        if (kind() === "kw:fn") prog.fns.push(parseFn(target));
        else adv();
        skipNl();
      }
      expect("}", "}");
    } else if (k === "kw:test") {
      prog.tests.push(parseTest());
    } else {
      throw new ParseError(`unexpected top-level token '${cur().text}'`, cur());
    }
    skipNl();
  }
  return prog;
}

// ============================================================================
// 3. Evaluator + Services + Property Test Shrinking
// ============================================================================

const UNIT = { k: "Unit" };
const VInt = (v) => ({ k: "Int", v: Math.trunc(v) });
const VFloat = (v) => ({ k: "Float", v });
const VBool = (v) => ({ k: "Bool", v: !!v });
const VStr = (v) => ({ k: "Str", v: String(v) });
const VVec = (items) => ({ k: "Vec", items });
const VTuple = (items) => ({ k: "Tuple", items });
const VMap = (entries) => ({ k: "Map", entries });
const VStruct = (name, fields) => ({ k: "Struct", name, fields });
const VEnum = (tag, fields = [], named = []) => ({ k: "Enum", tag, fields, named });

function cloneVal(v) {
  switch (v.k) {
    case "Vec": return VVec(v.items.map(cloneVal));
    case "Tuple": return VTuple(v.items.map(cloneVal));
    case "Map": return VMap(v.entries.map(([k, val]) => [k, cloneVal(val)]));
    case "Struct": return VStruct(v.name, v.fields.map(([k, val]) => [k, cloneVal(val)]));
    case "Enum": return VEnum(v.tag, v.fields.map(cloneVal), v.named.map(([k, val]) => [k, cloneVal(val)]));
    case "Bytes": return { k: "Bytes", data: [...v.data] };
    case "Set": return { k: "Set", items: v.items.map(cloneVal) };
    case "VecDeque": return { k: "VecDeque", items: v.items.map(cloneVal) };
    case "Kv": return { k: "Kv", map: new Map(Array.from(v.map.entries(), ([k, val]) => [k, cloneVal(val)])) };
    case "Lru": return { k: "Lru", cap: v.cap, map: new Map(Array.from(v.map.entries(), ([k, val]) => [k, cloneVal(val)])) };
    case "Graph": return { k: "Graph", adj: new Map(Array.from(v.adj.entries(), ([k, arr]) => [k, [...arr]])) };
    case "Trie": return { k: "Trie", words: new Set(v.words) };
    case "Rational": return { k: "Rational", num: v.num, den: v.den };
    case "Decimal": return { k: "Decimal", val: v.val };
    default: return v;
  }
}

function valEq(a, b) {
  if (a.k === "Unit" && b.k === "Unit") return true;
  if ((a.k === "Int" || a.k === "Float") && (b.k === "Int" || b.k === "Float")) return a.v === b.v;
  if (a.k !== b.k) return false;
  if (a.k === "Bool" || a.k === "Str") return a.v === b.v;
  if (a.k === "Vec" || a.k === "Tuple") {
    return a.items.length === b.items.length && a.items.every((x, i) => valEq(x, b.items[i]));
  }
  if (a.k === "Map") {
    if (a.entries.length !== b.entries.length) return false;
    return a.entries.every(([k, v]) => {
      const hit = b.entries.find(([bk]) => bk === k);
      return hit ? valEq(v, hit[1]) : false;
    });
  }
  if (a.k === "Struct") {
    if (a.name !== b.name || a.fields.length !== b.fields.length) return false;
    return a.fields.every(([k, v]) => {
      const hit = b.fields.find(([bk]) => bk === k);
      return hit ? valEq(v, hit[1]) : false;
    });
  }
  if (a.k === "Enum") {
    return a.tag === b.tag && a.fields.length === b.fields.length && a.named.length === b.named.length &&
      a.fields.every((x, i) => valEq(x, b.fields[i])) &&
      a.named.every(([k, v]) => {
        const hit = b.named.find(([bk]) => bk === k);
        return hit ? valEq(v, hit[1]) : false;
      });
  }
  if (a.k === "Range") return a.start === b.start && a.end === b.end && a.inclusive === b.inclusive;
  if (a.k === "Rational") return a.num === b.num && a.den === b.den;
  if (a.k === "Decimal") return a.val === b.val;
  if (a.k === "Bytes") return a.data.length === b.data.length && a.data.every((x, i) => x === b.data[i]);
  if (a.k === "Set") {
    return a.items.length === b.items.length && a.items.every((x) => b.items.some((y) => valEq(x, y)));
  }
  return false;
}

function valToStr(v) {
  switch (v.k) {
    case "Unit": return "()";
    case "Int":
    case "Float": return String(v.v);
    case "Bool": return v.v ? "true" : "false";
    case "Str": return v.v;
    case "Vec": return `[${v.items.map(valDebug).join(", ")}]`;
    case "Tuple": return `(${v.items.map(valDebug).join(", ")})`;
    case "Map": return `{${v.entries.map(([k, val]) => `"${k}": ${valDebug(val)}`).join(", ")}}`;
    case "Struct": return `${v.name} { ${v.fields.map(([k, val]) => `${k}: ${valDebug(val)}`).join(", ")} }`;
    case "Enum":
      if (!v.fields.length && !v.named.length) return `.${v.tag}`;
      if (v.fields.length) return `.${v.tag}(${v.fields.map(valDebug).join(", ")})`;
      return `.${v.tag} { ${v.named.map(([k, val]) => `${k}: ${valDebug(val)}`).join(", ")} }`;
    case "Closure": return "<closure>";
    case "Range": return v.inclusive ? `${v.start}..=${v.end}` : `${v.start}..${v.end}`;
    case "Tape": return `<std.Tape#${v.id}>`;
    default: {
      if (PKG) {
        const formatted = PKG.formatPackageVal(v, { valDebug });
        if (formatted !== null) return formatted;
      }
      return String(v);
    }
  }
}

function valDebug(v) {
  return v.k === "Str" ? `"${v.v}"` : valToStr(v);
}

function exprToPath(e) {
  if (e.type === "Ident") return e.name;
  if (e.type === "Field") {
    const p = exprToPath(e.target);
    return p ? `${p}.${e.name}` : null;
  }
  return null;
}

function matchPattern(pat, val, bindings) {
  switch (pat.kind) {
    case "Wildcard": return true;
    case "Ident": bindings.push([pat.name, val]); return true;
    case "Int": return val.k === "Int" && val.v === pat.val;
    case "Bool": return val.k === "Bool" && val.v === pat.val;
    case "Str": return val.k === "Str" && val.v === pat.val;
    case "Tuple":
      return val.k === "Tuple" && pat.items.length === val.items.length &&
        pat.items.every((p, i) => matchPattern(p, val.items[i], bindings));
    case "Variant":
      if (val.k !== "Enum" || val.tag !== pat.tag) return false;
      if (pat.fieldNames.length) {
        return pat.fieldNames.every((fn, i) => {
          const found = val.named.find(([k]) => k === fn);
          return found ? matchPattern(pat.subpats[i], found[1], bindings) : false;
        });
      }
      if (!pat.subpats.length) return true;
      if (pat.subpats.length === 1 && !val.fields.length && val.named.length === 1) {
        return matchPattern(pat.subpats[0], val.named[0][1], bindings);
      }
      return pat.subpats.length === val.fields.length &&
        pat.subpats.every((p, i) => matchPattern(p, val.fields[i], bindings));
    case "Struct":
      if (val.k !== "Struct" || val.name !== pat.name) return false;
      return pat.fields.every(([fn, fp]) => {
        const found = val.fields.find(([k]) => k === fn);
        return found ? matchPattern(fp, found[1], bindings) : false;
      });
    case "Or":
      for (const alt of pat.alts) {
        const tmp = [];
        if (matchPattern(alt, val, tmp)) {
          bindings.push(...tmp);
          return true;
        }
      }
      return false;
    default: return false;
  }
}

function executeSource(src, mode) {
  let prog;
  try {
    prog = parseProgram(tokenize(src));
  } catch (err) {
    return { ok: false, stdout: "", stderr: "", error: err.message, steps: 0, tests: [] };
  }

  const globals = new Map();
  const scopes = [new Map()];
  let stdout = "";
  let stderr = "";
  let stdoutTrunc = false;
  let stderrTrunc = false;
  let steps = 0;
  let depth = 0;
  const layers = [];
  let memFs = new Map();
  let sqlDb = new Map();
  let envVars = new Map();
  let clockNow = 0;
  const tapes = [];
  const testReports = [];

  const appendStdout = (s) => {
    if (stdoutTrunc) return;
    if (stdout.length + s.length > MAX_OUTPUT_BYTES) {
      stdout += s.slice(0, Math.max(0, MAX_OUTPUT_BYTES - stdout.length)) + "\n... [stdout truncated at 256 KB]\n";
      stdoutTrunc = true;
    } else {
      stdout += s;
    }
  };
  const appendStderr = (s) => {
    if (stderrTrunc) return;
    if (stderr.length + s.length > MAX_OUTPUT_BYTES) {
      stderr += s.slice(0, Math.max(0, MAX_OUTPUT_BYTES - stderr.length)) + "\n... [stderr truncated at 256 KB]\n";
      stderrTrunc = true;
    } else {
      stderr += s;
    }
  };

  const tick = () => {
    steps++;
    if (steps > MAX_STEPS) {
      return { f: "Err", msg: `execution step limit exceeded (${MAX_STEPS} steps) — possible infinite loop` };
    }
    return null;
  };

  const pkgApi = {
    UNIT, VInt, VFloat, VBool, VStr, VVec, VTuple, VMap, VStruct, VEnum,
    cloneVal, valEq, valToStr, valDebug, tick,
    hasLayer: (name) => layers.includes(name),
    get memFs() { return memFs; },
    get sqlDb() { return sqlDb; },
    get envVars() { return envVars; },
    writeStderr: (s) => appendStderr(s),
    callClosure: (cl, a) => callClosure(cl, a),
  };

  const define = (name, val) => scopes[scopes.length - 1].set(name, val);
  const lookup = (name) => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) return scopes[i].get(name);
    }
    return globals.has(name) ? globals.get(name) : undefined;
  };
  const assignVar = (name, val) => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) { scopes[i].set(name, val); return true; }
    }
    return false;
  };
  const captureEnv = () => {
    const env = new Map();
    for (const s of scopes) for (const [k, v] of s) env.set(k, cloneVal(v));
    return env;
  };

  const findFn = (name, owner = null) =>
    prog.fns.find((f) => f.name === name && f.owner === owner) || null;

  const findLayerMethod = (serviceName, method) => {
    for (let i = layers.length - 1; i >= 0; i--) {
      const lname = layers[i];
      for (const ld of prog.layers) {
        if (ld.name === lname && (ld.serviceName === serviceName || ld.serviceName === "")) {
          const m = ld.methods.find((f) => f.name === method);
          if (m) return m;
        }
      }
    }
    return null;
  };

  function tapePick(id, bound) {
    if (bound <= 0 || id >= tapes.length) return 0;
    const t = tapes[id];
    if (t.pos < t.replay.length) {
      const v = t.replay[t.pos++] % bound;
      t.recorded.push([bound, v]);
      return v;
    }
    let x = t.rng;
    x ^= x >> 12n;
    x ^= (x << 25n) & 0xffffffffffffffffn;
    x ^= x >> 27n;
    t.rng = x === 0n ? 0x9e3779b97f4a7c15n : (x & 0xffffffffffffffffn);
    const v = Number(t.rng % BigInt(bound));
    t.recorded.push([bound, v]);
    return v;
  }

  function evalBinOp(op, l, r) {
    if (op === "==") return { f: "Ok", val: VBool(valEq(l, r)) };
    if (op === "!=") return { f: "Ok", val: VBool(!valEq(l, r)) };
    if (op === ".." || op === "..=") {
      if (l.k !== "Int" || r.k !== "Int") return { f: "Err", msg: "range requires integer bounds" };
      return { f: "Ok", val: { k: "Range", start: l.v, end: r.v, inclusive: op === "..=" } };
    }
    if ((l.k === "Int" || l.k === "Float") && (r.k === "Int" || r.k === "Float")) {
      const isF = l.k === "Float" || r.k === "Float";
      const wrap = isF ? VFloat : VInt;
      switch (op) {
        case "+": return { f: "Ok", val: wrap(l.v + r.v) };
        case "-": return { f: "Ok", val: wrap(l.v - r.v) };
        case "*": return { f: "Ok", val: wrap(l.v * r.v) };
        case "/":
          if (r.v === 0) return { f: "Err", msg: "division by zero" };
          return { f: "Ok", val: isF ? VFloat(l.v / r.v) : VInt(Math.trunc(l.v / r.v)) };
        case "%":
          if (r.v === 0) return { f: "Err", msg: "modulo by zero" };
          return { f: "Ok", val: wrap(l.v % r.v) };
        case "<": return { f: "Ok", val: VBool(l.v < r.v) };
        case "<=": return { f: "Ok", val: VBool(l.v <= r.v) };
        case ">": return { f: "Ok", val: VBool(l.v > r.v) };
        case ">=": return { f: "Ok", val: VBool(l.v >= r.v) };
        case "&": return { f: "Ok", val: VInt(l.v & r.v) };
        case "|": return { f: "Ok", val: VInt(l.v | r.v) };
        case "^": return { f: "Ok", val: VInt(l.v ^ r.v) };
      }
    }
    if (l.k === "Str" && r.k === "Str") {
      if (op === "<") return { f: "Ok", val: VBool(l.v < r.v) };
      if (op === "<=") return { f: "Ok", val: VBool(l.v <= r.v) };
      if (op === ">") return { f: "Ok", val: VBool(l.v > r.v) };
      if (op === ">=") return { f: "Ok", val: VBool(l.v >= r.v) };
    }
    return { f: "Err", msg: `unsupported operand types for '${op}'` };
  }

  function applyAssign(op, curVal, rhs) {
    if (op === "=") return { f: "Ok", val: rhs };
    return evalBinOp(op[0], curVal, rhs);
  }

  function callFn(fnDef, args, argNames, namedLabels = null) {
    if (depth >= MAX_DEPTH) return { f: "Err", msg: `maximum recursion depth (${MAX_DEPTH}) exceeded` };
    depth++;
    scopes.push(new Map());

    const bound = new Map();
    const mutCallerMap = new Map();
    let posIdx = 0;
    for (let i = 0; i < args.length; i++) {
      const label = namedLabels ? namedLabels[i] : null;
      if (label) {
        bound.set(label, cloneVal(args[i]));
        if (argNames[i]) mutCallerMap.set(label, argNames[i]);
      } else {
        while (posIdx < fnDef.params.length && bound.has(fnDef.params[posIdx].name)) posIdx++;
        if (posIdx < fnDef.params.length) {
          const pName = fnDef.params[posIdx].name;
          bound.set(pName, cloneVal(args[i]));
          if (argNames[i]) mutCallerMap.set(pName, argNames[i]);
          posIdx++;
        }
      }
    }

    for (const p of fnDef.params) {
      if (bound.has(p.name)) {
        define(p.name, bound.get(p.name));
      } else if (p.defaultExpr) {
        const dr = evalExpr(p.defaultExpr);
        if (dr.f !== "Ok") { scopes.pop(); depth--; return dr; }
        define(p.name, dr.val);
      } else {
        define(p.name, UNIT);
      }
    }

    const res = evalExpr(fnDef.body);
    const updates = [];
    for (const p of fnDef.params) {
      if (p.isMut && mutCallerMap.has(p.name)) {
        updates.push([mutCallerMap.get(p.name), scopes[scopes.length - 1].get(p.name)]);
      }
    }
    scopes.pop();
    depth--;
    for (const [k, v] of updates) assignVar(k, v);
    return res.f === "Ret" ? { f: "Ok", val: res.val } : res;
  }

  function callClosure(cl, args) {
    if (depth >= MAX_DEPTH) return { f: "Err", msg: `maximum recursion depth (${MAX_DEPTH}) exceeded` };
    depth++;
    const scope = new Map(cl.env);
    cl.params.forEach((p, i) => scope.set(p, i < args.length ? cloneVal(args[i]) : UNIT));
    scopes.push(scope);
    const res = evalExpr(cl.body);
    scopes.pop();
    depth--;
    return res.f === "Ret" ? { f: "Ok", val: res.val } : res;
  }

  function callBuiltin(path, args) {
    switch (path) {
      case "println":
      case "std.println":
        appendStdout((args.length ? valToStr(args[0]) : "") + "\n");
        return { f: "Ok", val: UNIT };
      case "print":
      case "std.print":
        if (args.length) appendStdout(valToStr(args[0]));
        return { f: "Ok", val: UNIT };
      case "eprintln":
      case "std.sys.Stdio.eprintln":
        appendStderr((args.length ? valToStr(args[0]) : "") + "\n");
        return { f: "Ok", val: UNIT };
      case "dbg":
      case "std.dbg": {
        const v = args.length ? args[0] : UNIT;
        appendStderr(`[dbg] ${valDebug(v)}\n`);
        return { f: "Ok", val: v };
      }
      case "std.sys.Stdio.write_out":
        if (args.length) appendStdout(valToStr(args[0]));
        return { f: "Ok", val: UNIT };
      case "std.sys.Fs.read_text": {
        if (!layers.includes("std.sys.MemFs")) {
          return { f: "Raised", val: VStruct("IoError", [["msg", VStr("no Fs service provided (try provide { std.sys.MemFs })")]]) };
        }
        const p = args.length ? valToStr(args[0]) : "";
        if (memFs.has(p)) return { f: "Ok", val: VStr(memFs.get(p)) };
        return { f: "Raised", val: VStruct("IoError", [["kind", VEnum("NotFound")], ["path", VStr(p)]]) };
      }
      case "std.sys.write_text":
      case "std.sys.Fs.write_text": {
        if (!layers.includes("std.sys.MemFs")) {
          return { f: "Raised", val: VStruct("IoError", [["msg", VStr("no Fs service provided (try provide { std.sys.MemFs })")]]) };
        }
        memFs.set(args.length ? valToStr(args[0]) : "", args.length > 1 ? valToStr(args[1]) : "");
        return { f: "Ok", val: UNIT };
      }
      case "std.sys.Fs.exists":
        return { f: "Ok", val: VBool(layers.includes("std.sys.MemFs") && memFs.has(args.length ? valToStr(args[0]) : "")) };
      case "std.sys.Fs.list":
        return { f: "Ok", val: VVec(layers.includes("std.sys.MemFs") ? Array.from(memFs.keys()).map(VStr) : []) };
      case "std.sys.Clock.now":
        if (layers.includes("std.sys.Clock.Fixed")) return { f: "Ok", val: VInt(clockNow) };
        return { f: "Ok", val: VInt(Date.now()) };
      case "std.sys.Clock.wall": {
        const ms = layers.includes("std.sys.Clock.Fixed") ? clockNow : Date.now();
        return { f: "Ok", val: VStruct("Timestamp", [["ms", VInt(ms)], ["ns", VInt(ms * 1000000)]]) };
      }
      case "std.time.wall_ns": {
        const ms = layers.includes("std.sys.Clock.Fixed") ? clockNow : Date.now();
        return { f: "Ok", val: VInt(ms * 1000000) };
      }
      case "std.time.utc":
      case "std.time.local": {
        const ts = args.length ? args[0] : null;
        let ms = Date.now();
        if (ts && ts.k === "Struct") {
          const mf = ts.fields.find(([k]) => k === "ms");
          const nf = ts.fields.find(([k]) => k === "ns");
          if (mf) ms = mf[1].v;
          else if (nf) ms = Math.floor(nf[1].v / 1000000);
        } else if (ts && ts.k === "Int") {
          ms = ts.v;
        }
        const d = new Date(ms);
        const isUtc = path === "std.time.utc";
        const year = isUtc ? d.getUTCFullYear() : d.getFullYear();
        const month = (isUtc ? d.getUTCMonth() : d.getMonth()) + 1;
        const day = isUtc ? d.getUTCDate() : d.getDate();
        const hour = isUtc ? d.getUTCHours() : d.getHours();
        const minute = isUtc ? d.getUTCMinutes() : d.getMinutes();
        const second = isUtc ? d.getUTCSeconds() : d.getSeconds();
        const pad = (n) => String(n).padStart(2, "0");
        const dateVal = VStruct("Date", [["year", VInt(year)], ["month", VInt(month)], ["day", VInt(day)]]);
        const timeVal = VStruct("TimeOfDay", [["hour", VInt(hour)], ["minute", VInt(minute)], ["second", VInt(second)]]);
        let iso;
        if (isUtc) {
          iso = d.toISOString();
        } else {
          const offMin = -d.getTimezoneOffset();
          const sign = offMin >= 0 ? "+" : "-";
          const absOff = Math.abs(offMin);
          const offStr = offMin === 0 ? "Z" : `${sign}${pad(Math.floor(absOff / 60))}:${pad(absOff % 60)}`;
          iso = `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${offStr}`;
        }
        return {
          f: "Ok",
          val: VStruct("DateTime", [
            ["date", dateVal],
            ["time", timeVal],
            ["year", VInt(year)],
            ["month", VInt(month)],
            ["day", VInt(day)],
            ["hour", VInt(hour)],
            ["minute", VInt(minute)],
            ["second", VInt(second)],
            ["iso", VStr(iso)],
          ]),
        };
      }
      case "std.time.format_date": {
        const arg = args.length ? args[0] : null;
        if (arg && arg.k === "Struct") {
          const get = (k) => {
            const direct = arg.fields.find(([fn]) => fn === k);
            if (direct) return direct[1].v;
            const df = arg.fields.find(([fn]) => fn === "date");
            if (df && df[1].k === "Struct") {
              const sub = df[1].fields.find(([fn]) => fn === k);
              if (sub) return sub[1].v;
            }
            return 0;
          };
          const pad = (n, w = 2) => String(n).padStart(w, "0");
          return { f: "Ok", val: VStr(`${pad(get("year"), 4)}-${pad(get("month"))}-${pad(get("day"))}`) };
        }
        return { f: "Ok", val: VStr("") };
      }
      case "std.time.format_time": {
        const arg = args.length ? args[0] : null;
        if (arg && arg.k === "Struct") {
          const get = (k) => {
            const direct = arg.fields.find(([fn]) => fn === k);
            if (direct) return direct[1].v;
            const tf = arg.fields.find(([fn]) => fn === "time");
            if (tf && tf[1].k === "Struct") {
              const sub = tf[1].fields.find(([fn]) => fn === k);
              if (sub) return sub[1].v;
            }
            return 0;
          };
          const pad = (n) => String(n).padStart(2, "0");
          return { f: "Ok", val: VStr(`${pad(get("hour"))}:${pad(get("minute"))}:${pad(get("second"))}`) };
        }
        return { f: "Ok", val: VStr("") };
      }
      case "std.time.format_rfc3339": {
        const arg = args.length ? args[0] : null;
        if (arg && arg.k === "Struct") {
          const iso = arg.fields.find(([fn]) => fn === "iso");
          if (iso) return { f: "Ok", val: iso[1] };
          const mf = arg.fields.find(([fn]) => fn === "ms");
          if (mf) return { f: "Ok", val: VStr(new Date(mf[1].v).toISOString()) };
        }
        return { f: "Ok", val: VStr(new Date().toISOString()) };
      }
      case "std.num.parse_u64":
      case "std.num.parse_i64": {
        const s = (args.length ? valToStr(args[0]) : "").trim();
        if (!/^-?\d+$/.test(s)) return { f: "Raised", val: VStruct("Malformed", [["input", VStr(s)]]) };
        const n = parseInt(s, 10);
        if (path === "std.num.parse_u64" && n < 0) return { f: "Raised", val: VStruct("Malformed", [["input", VStr(s)]]) };
        return { f: "Ok", val: VInt(n) };
      }
      case "std.num.parse_f64": {
        const s = (args.length ? valToStr(args[0]) : "").trim();
        const f = Number(s);
        if (s === "" || Number.isNaN(f)) return { f: "Raised", val: VStruct("Malformed", [["input", VStr(s)]]) };
        return { f: "Ok", val: VFloat(f) };
      }
      case "std.num.min":
        if (args.length >= 2) return { f: "Ok", val: args[0].v < args[1].v ? args[0] : args[1] };
        break;
      case "std.num.max":
        if (args.length >= 2) return { f: "Ok", val: args[0].v > args[1].v ? args[0] : args[1] };
        break;
      case "std.num.clamp":
        if (args.length >= 3) {
          const isF = args[0].k === "Float" || args[1].k === "Float" || args[2].k === "Float";
          const clamped = Math.max(args[1].v, Math.min(args[2].v, args[0].v));
          return { f: "Ok", val: isF ? VFloat(clamped) : VInt(clamped) };
        }
        break;
      case "std.text.join":
        if (args.length >= 2 && args[0].k === "Vec") {
          return { f: "Ok", val: VStr(args[0].items.map(valToStr).join(valToStr(args[1]))) };
        }
        break;
      case "std.text.show":
        if (args.length >= 1) return { f: "Ok", val: VStr(valToStr(args[0])) };
        break;
      case "Vec.new":
      case "Vec.with_capacity":
      case "std.Vec.new":
        return { f: "Ok", val: VVec([]) };
      case "Vec.filled":
        if (args.length >= 2) {
          const n = Math.max(0, Math.trunc(args[0].v || 0));
          if (n > MAX_VEC_FILLED) {
            return { f: "Err", msg: `Vec.filled size ${n} exceeds sandbox cap (${MAX_VEC_FILLED})` };
          }
          const items = [];
          for (let i = 0; i < n; i++) {
            const te = tick();
            if (te) return te;
            items.push(cloneVal(args[1]));
          }
          return { f: "Ok", val: VVec(items) };
        }
        break;
      case "Map.new":
      case "std.Map.new":
        return { f: "Ok", val: VMap([]) };
      case "Option.Some":
        if (args.length >= 1) return { f: "Ok", val: VEnum("Some", [args[0]]) };
        break;
      case "Result.Ok":
        if (args.length >= 1) return { f: "Ok", val: VEnum("Ok", [args[0]]) };
        break;
      case "Result.Err":
        if (args.length >= 1) return { f: "Ok", val: VEnum("Err", [args[0]]) };
        break;
    }
    if (PKG) {
      const pkgRes = PKG.callPackagePath(path, args, pkgApi);
      if (pkgRes) return pkgRes;
    }
    return null;
  }

  function evalMethod(recvExpr, name, argSpecs) {
    const prefix = exprToPath(recvExpr);
    const rootIdent = prefix ? prefix.split(".")[0] : null;
    if (prefix && rootIdent && lookup(rootIdent) === undefined) {
      const vals = [];
      const argNames = [];
      const argLabels = [];
      for (const a of argSpecs) {
        argNames.push(a.expr.type === "Ident" ? a.expr.name : null);
        argLabels.push(a.name || null);
        const r = evalExpr(a.expr);
        if (r.f !== "Ok") return r;
        vals.push(r.val);
      }
      const full = `${prefix}.${name}`;
      const bi = callBuiltin(full, vals);
      if (bi) return bi;
      const lf = findLayerMethod(prefix, name);
      if (lf) return callFn(lf, vals, argNames, argLabels);
      const cf = findFn(name, prefix);
      if (cf) return callFn(cf, vals, argNames, argLabels);
      const enDef = prog.enums.find((en) => en.name === prefix);
      if (enDef) {
        if (!enDef.variants.includes(name)) {
          return { f: "Err", msg: `enum '${prefix}' has no variant '${name}'` };
        }
        return { f: "Ok", val: VEnum(name, vals) };
      }
      return { f: "Err", msg: `unknown function or service method '${full}'` };
    }

    const recvVar = recvExpr.type === "Ident" ? recvExpr.name : null;
    const rr = evalExpr(recvExpr);
    if (rr.f !== "Ok") return rr;
    const recv = rr.val;

    const args = [];
    const argNames = [];
    const argLabels = [];
    for (const a of argSpecs) {
      argNames.push(a.expr.type === "Ident" ? a.expr.name : null);
      argLabels.push(a.name || null);
      const r = evalExpr(a.expr);
      if (r.f !== "Ok") return r;
      args.push(r.val);
    }

    if (recv.k === "Tape") {
      if (name === "pick") {
        const bound = args.length && args[0].k === "Int" ? Math.max(1, args[0].v) : 100;
        return { f: "Ok", val: VInt(tapePick(recv.id, bound)) };
      }
      if (name === "bool") return { f: "Ok", val: VBool(tapePick(recv.id, 2) === 1) };
      return { f: "Err", msg: `unknown Tape method '.${name}'` };
    }

    if (recv.k === "Struct") {
      const mf = findFn(name, recv.name);
      if (mf) return callFn(mf, [recv, ...args], [recvVar, ...argNames], [null, ...argLabels]);
      if (name === "clone") return { f: "Ok", val: cloneVal(recv) };
      if (name === "to_str") return { f: "Ok", val: VStr(valToStr(recv)) };
      return { f: "Err", msg: `unknown method '${recv.name}.${name}'` };
    }

    if (recv.k === "Int" || recv.k === "Float") {
      if (["to_u64", "to_i64", "to_u32", "to_i32", "to_u8"].includes(name)) return { f: "Ok", val: VInt(recv.v) };
      if (name === "to_f64" || name === "to_f32") return { f: "Ok", val: VFloat(recv.v) };
      if (name === "abs") return { f: "Ok", val: recv.k === "Int" ? VInt(Math.abs(recv.v)) : VFloat(Math.abs(recv.v)) };
    }

    if (recv.k === "Str") {
      switch (name) {
        case "len": return { f: "Ok", val: VInt(recv.v.length) };
        case "is_empty": return { f: "Ok", val: VBool(recv.v.length === 0) };
        case "trim": return { f: "Ok", val: VStr(recv.v.trim()) };
        case "contains": return { f: "Ok", val: VBool(args.length ? recv.v.includes(valToStr(args[0])) : false) };
        case "starts_with": return { f: "Ok", val: VBool(args.length ? recv.v.startsWith(valToStr(args[0])) : false) };
        case "ends_with": return { f: "Ok", val: VBool(args.length ? recv.v.endsWith(valToStr(args[0])) : false) };
        case "replace": return { f: "Ok", val: VStr(args.length >= 2 ? recv.v.replaceAll(valToStr(args[0]), valToStr(args[1])) : recv.v) };
        case "split": return { f: "Ok", val: VVec(recv.v.split(args.length ? valToStr(args[0]) : "").map(VStr)) };
        case "lines": return { f: "Ok", val: VVec(recv.v.split(/\r?\n/).map(VStr)) };
        case "push":
          if (recvVar && args.length) assignVar(recvVar, VStr(recv.v + valToStr(args[0])));
          return { f: "Ok", val: UNIT };
        case "byte": {
          const i = args.length ? args[0].v : 0;
          if (i < 0 || i >= recv.v.length) return { f: "Err", msg: "string index out of bounds" };
          return { f: "Ok", val: VInt(recv.v.charCodeAt(i)) };
        }
      }
      return { f: "Err", msg: `unknown str method '.${name}'` };
    }

    if (recv.k === "Vec") {
      switch (name) {
        case "len": return { f: "Ok", val: VInt(recv.items.length) };
        case "is_empty": return { f: "Ok", val: VBool(recv.items.length === 0) };
        case "push": {
          const next = [...recv.items, cloneVal(args[0])];
          if (recvVar) assignVar(recvVar, VVec(next));
          return { f: "Ok", val: UNIT };
        }
        case "pop": {
          if (!recv.items.length) return { f: "Raised", val: VStruct("NotFound", []) };
          const next = recv.items.slice(0, -1);
          const popped = recv.items[recv.items.length - 1];
          if (recvVar) assignVar(recvVar, VVec(next));
          return { f: "Ok", val: popped };
        }
        case "clear":
          if (recvVar) assignVar(recvVar, VVec([]));
          return { f: "Ok", val: UNIT };
        case "contains":
          return { f: "Ok", val: VBool(args.length ? recv.items.some((x) => valEq(x, args[0])) : false) };
        case "get_cloned":
        case "get_view": {
          const i = args.length && args[0].k === "Int" ? args[0].v : -1;
          return { f: "Ok", val: i >= 0 && i < recv.items.length ? VEnum("Some", [cloneVal(recv.items[i])]) : VEnum("None") };
        }
        case "get": {
          const i = args.length && args[0].k === "Int" ? args[0].v : -1;
          if (i >= 0 && i < recv.items.length) return { f: "Ok", val: cloneVal(recv.items[i]) };
          return { f: "Raised", val: VStruct("NotFound", []) };
        }
        case "map": {
          if (!args.length || args[0].k !== "Closure") return { f: "Err", msg: "Vec.map expects a closure" };
          const out = [];
          for (const item of recv.items) {
            const r = callClosure(args[0], [item]);
            if (r.f !== "Ok") return r;
            out.push(r.val);
          }
          return { f: "Ok", val: VVec(out) };
        }
        case "filter": {
          if (!args.length || args[0].k !== "Closure") return { f: "Err", msg: "Vec.filter expects a closure" };
          const out = [];
          for (const item of recv.items) {
            const r = callClosure(args[0], [item]);
            if (r.f !== "Ok") return r;
            if (r.val.k === "Bool" && r.val.v) out.push(cloneVal(item));
          }
          return { f: "Ok", val: VVec(out) };
        }
        case "fold": {
          if (args.length < 2 || args[1].k !== "Closure") return { f: "Err", msg: "Vec.fold expects (init, closure)" };
          let acc = args[0];
          for (const item of recv.items) {
            const r = callClosure(args[1], [acc, item]);
            if (r.f !== "Ok") return r;
            acc = r.val;
          }
          return { f: "Ok", val: acc };
        }
        case "sort": {
          const next = [...recv.items].sort((a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : 0));
          if (recvVar) assignVar(recvVar, VVec(next));
          return { f: "Ok", val: VVec(next) };
        }
      }
      return { f: "Err", msg: `unknown Vec method '.${name}'` };
    }

    if (recv.k === "Map") {
      switch (name) {
        case "len": return { f: "Ok", val: VInt(recv.entries.length) };
        case "contains": {
          const k = valToStr(args[0]);
          return { f: "Ok", val: VBool(recv.entries.some(([ek]) => ek === k)) };
        }
        case "insert": {
          const k = valToStr(args[0]);
          const next = recv.entries.filter(([ek]) => ek !== k);
          next.push([k, cloneVal(args[1])]);
          if (recvVar) assignVar(recvVar, VMap(next));
          return { f: "Ok", val: UNIT };
        }
        case "lookup":
        case "get_view":
        case "get_cloned": {
          const k = valToStr(args[0]);
          const hit = recv.entries.find(([ek]) => ek === k);
          return { f: "Ok", val: hit ? VEnum("Some", [cloneVal(hit[1])]) : VEnum("None") };
        }
        case "get": {
          const k = valToStr(args[0]);
          const hit = recv.entries.find(([ek]) => ek === k);
          if (hit) return { f: "Ok", val: cloneVal(hit[1]) };
          return { f: "Raised", val: VStruct("NotFound", [["key", VStr(k)]]) };
        }
        case "remove": {
          const k = valToStr(args[0]);
          const hit = recv.entries.find(([ek]) => ek === k);
          const next = recv.entries.filter(([ek]) => ek !== k);
          if (recvVar) assignVar(recvVar, VMap(next));
          return { f: "Ok", val: hit ? VEnum("Some", [cloneVal(hit[1])]) : VEnum("None") };
        }
      }
      return { f: "Err", msg: `unknown Map method '.${name}'` };
    }

    if (recv.k === "Enum") {
      if (name === "is_some") return { f: "Ok", val: VBool(recv.tag === "Some") };
      if (name === "is_none") return { f: "Ok", val: VBool(recv.tag === "None") };
      if (name === "is_ok") return { f: "Ok", val: VBool(recv.tag === "Ok") };
      if (name === "is_err") return { f: "Ok", val: VBool(recv.tag === "Err") };
      if (name === "unwrap_or" && args.length) {
        return { f: "Ok", val: (recv.tag === "Some" || recv.tag === "Ok") && recv.fields.length ? cloneVal(recv.fields[0]) : args[0] };
      }
      if (name === "ok") {
        return { f: "Ok", val: recv.tag === "Ok" && recv.fields.length ? VEnum("Some", [cloneVal(recv.fields[0])]) : VEnum("None") };
      }
    }

    if (PKG) {
      const pkgMethod = PKG.callPackageMethod(recv, recvVar, name, args, pkgApi);
      if (pkgMethod) {
        if (recvVar && ["Bytes", "Set", "VecDeque", "Kv", "Lru", "Graph", "Trie"].includes(recv.k)) {
          assignVar(recvVar, recv);
        }
        return pkgMethod;
      }
    }

    if (name === "clone") return { f: "Ok", val: cloneVal(recv) };
    if (name === "to_str") return { f: "Ok", val: VStr(valToStr(recv)) };

    return { f: "Err", msg: `unknown method '.${name}'` };
  }

  function updatePlace(targ, op, rhs) {
    if (targ.type === "Ident") {
      const curVal = lookup(targ.name);
      if (curVal === undefined) return { f: "Err", msg: `undefined variable '${targ.name}'` };
      const next = applyAssign(op, curVal, rhs);
      if (next.f !== "Ok") return next;
      assignVar(targ.name, next.val);
      return { f: "Ok", val: UNIT };
    }
    // Collect access path from root Ident outward: [{ kind: "Field", name } | { kind: "Index", key }]
    const chain = [];
    let cur = targ;
    while (cur.type === "Field" || cur.type === "Index") {
      if (cur.type === "Field") {
        chain.push({ kind: "Field", name: cur.name });
        cur = cur.target;
      } else {
        const ir = evalExpr(cur.index);
        if (ir.f !== "Ok") return ir;
        chain.push({ kind: "Index", key: ir.val });
        cur = cur.target;
      }
    }
    if (cur.type !== "Ident") return { f: "Err", msg: "invalid assignment target" };
    const rootName = cur.name;
    const rootVal = lookup(rootName);
    if (rootVal === undefined) return { f: "Err", msg: `undefined variable '${rootName}'` };
    chain.reverse();

    function setAt(obj, idx) {
      const step = chain[idx];
      const isLast = idx === chain.length - 1;
      if (step.kind === "Field") {
        if (obj.k !== "Struct") return { f: "Err", msg: `cannot assign field '.${step.name}'` };
        const fi = obj.fields.findIndex(([k]) => k === step.name);
        if (fi === -1) return { f: "Err", msg: `struct '${obj.name}' has no field '${step.name}'` };
        const updated = isLast ? applyAssign(op, obj.fields[fi][1], rhs) : setAt(obj.fields[fi][1], idx + 1);
        if (updated.f !== "Ok") return updated;
        return { f: "Ok", val: VStruct(obj.name, obj.fields.map(([k, v], i) => (i === fi ? [k, updated.val] : [k, v]))) };
      }
      if (obj.k === "Vec") {
        if (step.key.k !== "Int") return { f: "Err", msg: "Vec index must be an integer" };
        const vi = step.key.v;
        if (vi < 0 || vi >= obj.items.length) return { f: "Err", msg: `index ${vi} out of bounds` };
        const updated = isLast ? applyAssign(op, obj.items[vi], rhs) : setAt(obj.items[vi], idx + 1);
        if (updated.f !== "Ok") return updated;
        const nextItems = [...obj.items];
        nextItems[vi] = updated.val;
        return { f: "Ok", val: VVec(nextItems) };
      }
      if (obj.k === "Map") {
        const mk = valToStr(step.key);
        const mi = obj.entries.findIndex(([k]) => k === mk);
        if (isLast) {
          const base = mi >= 0 ? obj.entries[mi][1] : UNIT;
          const updated = op === "=" ? { f: "Ok", val: rhs } : applyAssign(op, base, rhs);
          if (updated.f !== "Ok") return updated;
          const nextEntries = obj.entries.filter(([k]) => k !== mk);
          nextEntries.push([mk, updated.val]);
          return { f: "Ok", val: VMap(nextEntries) };
        }
        if (mi < 0) return { f: "Err", msg: `key '${mk}' not found in Map` };
        const updated = setAt(obj.entries[mi][1], idx + 1);
        if (updated.f !== "Ok") return updated;
        return { f: "Ok", val: VMap(obj.entries.map(([k, v], i) => (i === mi ? [k, updated.val] : [k, v]))) };
      }
      return { f: "Err", msg: "invalid index assignment target" };
    }

    const res = setAt(rootVal, 0);
    if (res.f !== "Ok") return res;
    assignVar(rootName, res.val);
    return { f: "Ok", val: UNIT };
  }

  function evalStmt(st) {
    const tErr = tick();
    if (tErr) return tErr;
    switch (st.type) {
      case "Let": {
        const r = evalExpr(st.init);
        if (r.f !== "Ok") return r;
        const binds = [];
        if (matchPattern(st.pat, r.val, binds)) {
          for (const [k, v] of binds) define(k, v);
          return { f: "Ok", val: UNIT };
        }
        if (st.elseBr) return evalExpr(st.elseBr);
        return { f: "Err", msg: `pattern in let binding did not match ${valDebug(r.val)}` };
      }
      case "Assign": {
        const rr = evalExpr(st.value);
        if (rr.f !== "Ok") return rr;
        return updatePlace(st.target, st.op, rr.val);
      }
      case "ExprStmt": return evalExpr(st.expr);
      case "Return": {
        if (!st.value) return { f: "Ret", val: UNIT };
        const r = evalExpr(st.value);
        return r.f === "Ok" ? { f: "Ret", val: r.val } : r;
      }
      case "Break": {
        if (!st.value) return { f: "Brk", val: UNIT };
        const r = evalExpr(st.value);
        return r.f === "Ok" ? { f: "Brk", val: r.val } : r;
      }
      case "Continue": {
        const args = [];
        for (const a of st.args) {
          const r = evalExpr(a);
          if (r.f !== "Ok") return r;
          args.push(r.val);
        }
        return { f: "Cont", args };
      }
      case "Fail": {
        const r = evalExpr(st.value);
        return r.f === "Ok" ? { f: "Raised", val: r.val } : r;
      }
      case "Assert": {
        const r = evalExpr(st.cond);
        if (r.f !== "Ok") return r;
        if (r.val.k === "Bool" && r.val.v) return { f: "Ok", val: UNIT };
        if (st.msg) {
          const mr = evalExpr(st.msg);
          if (mr.f !== "Ok") return mr;
          return { f: "Err", msg: `assertion failed (line ${st.line}): ${valToStr(mr.val)}` };
        }
        return { f: "Err", msg: `assertion failed at line ${st.line}` };
      }
      default: return { f: "Ok", val: UNIT };
    }
  }

  function evalExpr(e) {
    const tErr = tick();
    if (tErr) return tErr;
    switch (e.type) {
      case "Unit": return { f: "Ok", val: UNIT };
      case "Int": return { f: "Ok", val: VInt(e.val) };
      case "Float": return { f: "Ok", val: VFloat(e.val) };
      case "Bool": return { f: "Ok", val: VBool(e.val) };
      case "Str": return { f: "Ok", val: VStr(e.val) };
      case "Interp": {
        let out = "";
        for (const p of e.parts) {
          if (!p.isExpr) { out += p.text; continue; }
          const r = evalExpr(p.expr);
          if (r.f !== "Ok") return r;
          out += valToStr(r.val);
        }
        return { f: "Ok", val: VStr(out) };
      }
      case "Ident": {
        const v = lookup(e.name);
        return v !== undefined ? { f: "Ok", val: cloneVal(v) } : { f: "Err", msg: `undefined variable '${e.name}'` };
      }
      case "Unary": {
        const r = evalExpr(e.expr);
        if (r.f !== "Ok") return r;
        if (e.op === "-") {
          if (r.val.k === "Int") return { f: "Ok", val: VInt(-r.val.v) };
          if (r.val.k === "Float") return { f: "Ok", val: VFloat(-r.val.v) };
          return { f: "Err", msg: "unary '-' requires a number" };
        }
        if (r.val.k === "Bool") return { f: "Ok", val: VBool(!r.val.v) };
        return { f: "Err", msg: "unary '!' requires a bool" };
      }
      case "Binary": {
        if (e.op === "&&") {
          const l = evalExpr(e.lhs);
          if (l.f !== "Ok") return l;
          if (l.val.k === "Bool" && !l.val.v) return { f: "Ok", val: VBool(false) };
          return evalExpr(e.rhs);
        }
        if (e.op === "||") {
          const l = evalExpr(e.lhs);
          if (l.f !== "Ok") return l;
          if (l.val.k === "Bool" && l.val.v) return { f: "Ok", val: VBool(true) };
          return evalExpr(e.rhs);
        }
        if (e.op === "??") {
          const l = evalExpr(e.lhs);
          if (l.f === "Raised") return evalExpr(e.rhs);
          if (l.f !== "Ok") return l;
          if (l.val.k === "Enum") {
            if (l.val.tag === "None" || l.val.tag === "Err") return evalExpr(e.rhs);
            if ((l.val.tag === "Some" || l.val.tag === "Ok") && l.val.fields.length) {
              return { f: "Ok", val: cloneVal(l.val.fields[0]) };
            }
          }
          return l;
        }
        const l = evalExpr(e.lhs);
        if (l.f !== "Ok") return l;
        const r = evalExpr(e.rhs);
        if (r.f !== "Ok") return r;
        return evalBinOp(e.op, l.val, r.val);
      }
      case "VecLit":
      case "TupleLit": {
        const items = [];
        for (const it of e.items) {
          const r = evalExpr(it);
          if (r.f !== "Ok") return r;
          items.push(r.val);
        }
        return { f: "Ok", val: e.type === "VecLit" ? VVec(items) : VTuple(items) };
      }
      case "StructLit": {
        const out = [];
        if (e.spread) {
          const sr = evalExpr(e.spread);
          if (sr.f !== "Ok") return sr;
          if (sr.val.k === "Struct") for (const [k, v] of sr.val.fields) out.push([k, cloneVal(v)]);
        }
        const sdef = prog.structs.find((s) => s.name === e.name);
        if (sdef) {
          for (const f of sdef.fields) {
            if (!out.some(([k]) => k === f.name) && f.defaultExpr) {
              const dr = evalExpr(f.defaultExpr);
              if (dr.f !== "Ok") return dr;
              out.push([f.name, dr.val]);
            }
          }
        }
        for (const f of e.fields) {
          const fr = evalExpr(f.value);
          if (fr.f !== "Ok") return fr;
          const idx = out.findIndex(([k]) => k === f.name);
          if (idx >= 0) out[idx] = [f.name, fr.val];
          else out.push([f.name, fr.val]);
        }
        return { f: "Ok", val: VStruct(e.name, out) };
      }
      case "VariantLit": {
        const args = [];
        for (const a of e.args) {
          const r = evalExpr(a);
          if (r.f !== "Ok") return r;
          args.push(r.val);
        }
        const named = [];
        for (const n of e.named) {
          const r = evalExpr(n.value);
          if (r.f !== "Ok") return r;
          named.push([n.name, r.val]);
        }
        return { f: "Ok", val: VEnum(e.tag, args, named) };
      }
      case "Field": {
        const prefix = exprToPath(e.target);
        if (prefix && lookup(prefix) === undefined) {
          if (prefix === "Option" && e.name === "None") return { f: "Ok", val: VEnum("None") };
          if ((prefix === "std.u64" || prefix === "std.i64") && e.name === "MAX") {
            return { f: "Ok", val: VInt(Number.MAX_SAFE_INTEGER) };
          }
          if (PKG) {
            const c = PKG.lookupConstant(prefix, e.name, pkgApi);
            if (c) return { f: "Ok", val: c };
          }
          const enDef = prog.enums.find((en) => en.name === prefix);
          if (enDef) {
            if (!enDef.variants.includes(e.name)) {
              return { f: "Err", msg: `enum '${prefix}' has no variant '${e.name}'` };
            }
            return { f: "Ok", val: VEnum(e.name) };
          }
        }
        const or = evalExpr(e.target);
        if (or.f !== "Ok") return or;
        if (or.val.k === "Struct") {
          const hit = or.val.fields.find(([k]) => k === e.name);
          if (hit) return { f: "Ok", val: cloneVal(hit[1]) };
          return { f: "Err", msg: `struct '${or.val.name}' has no field '${e.name}'` };
        }
        if ((or.val.k === "Vec" || or.val.k === "Str") && e.name === "len") {
          return { f: "Ok", val: VInt(or.val.k === "Vec" ? or.val.items.length : or.val.v.length) };
        }
        return { f: "Err", msg: `cannot access field '.${e.name}'` };
      }
      case "TupleIndex": {
        const or = evalExpr(e.target);
        if (or.f !== "Ok") return or;
        if (or.val.k === "Tuple" && e.idx < or.val.items.length) return { f: "Ok", val: cloneVal(or.val.items[e.idx]) };
        return { f: "Err", msg: `tuple index .${e.idx} out of bounds` };
      }
      case "Index": {
        const or = evalExpr(e.target);
        if (or.f !== "Ok") return or;
        const ir = evalExpr(e.index);
        if (ir.f !== "Ok") return ir;
        if (or.val.k === "Vec" && ir.val.k === "Int") {
          const i = ir.val.v;
          if (i < 0 || i >= or.val.items.length) return { f: "Err", msg: `Vec index ${i} out of bounds` };
          return { f: "Ok", val: cloneVal(or.val.items[i]) };
        }
        if (or.val.k === "Vec" && ir.val.k === "Range") {
          const s = Math.max(0, ir.val.start);
          const end = ir.val.inclusive ? ir.val.end + 1 : ir.val.end;
          return { f: "Ok", val: VVec(or.val.items.slice(s, Math.max(s, end)).map(cloneVal)) };
        }
        if (or.val.k === "Str" && ir.val.k === "Range") {
          const s = Math.max(0, ir.val.start);
          const end = ir.val.inclusive ? ir.val.end + 1 : ir.val.end;
          return { f: "Ok", val: VStr(or.val.v.slice(s, Math.max(s, end))) };
        }
        if (or.val.k === "Map") {
          const k = valToStr(ir.val);
          const hit = or.val.entries.find(([ek]) => ek === k);
          if (hit) return { f: "Ok", val: cloneVal(hit[1]) };
          return { f: "Err", msg: `key '${k}' not found in Map` };
        }
        return { f: "Err", msg: "invalid indexing operation" };
      }
      case "Call": {
        const vals = [];
        const argNames = [];
        const argLabels = [];
        for (const a of e.args) {
          argNames.push(a.expr.type === "Ident" ? a.expr.name : null);
          argLabels.push(a.name || null);
          const r = evalExpr(a.expr);
          if (r.f !== "Ok") return r;
          vals.push(r.val);
        }
        const cname = exprToPath(e.callee);
        if (cname) {
          const localVal = lookup(cname);
          if (localVal && localVal.k === "Closure") return callClosure(localVal, vals);
          const bi = callBuiltin(cname, vals);
          if (bi) return bi;
          const uf = findFn(cname, null);
          if (uf) return callFn(uf, vals, argNames, argLabels);
          return { f: "Err", msg: `unknown function '${cname}'` };
        }
        const cr = evalExpr(e.callee);
        if (cr.f !== "Ok") return cr;
        if (cr.val.k === "Closure") return callClosure(cr.val, vals);
        return { f: "Err", msg: "attempted to call a non-function value" };
      }
      case "MethodCall": return evalMethod(e.target, e.name, e.args);
      case "Closure": return { f: "Ok", val: { k: "Closure", params: e.params, body: e.body, env: captureEnv() } };
      case "Block": {
        scopes.push(new Map());
        const defers = [];
        let res = { f: "Ok", val: UNIT };
        for (const st of e.stmts) {
          if (st.type === "Defer") { defers.push(st.expr); continue; }
          const sr = evalStmt(st);
          if (sr.f !== "Ok") { res = sr; break; }
        }
        if (res.f === "Ok" && e.tail) res = evalExpr(e.tail);
        for (let i = defers.length - 1; i >= 0; i--) {
          const dr = evalExpr(defers[i]);
          if (dr.f === "Err" || (dr.f === "Raised" && res.f === "Ok")) {
            res = dr;
            if (dr.f === "Err") break;
          }
        }
        scopes.pop();
        return res;
      }
      case "If": {
        const pat = e.isPat || (e.cond.type === "IsPat" ? e.cond.pat : null);
        if (pat) {
          const targetExpr = e.isPat ? e.cond : e.cond.target;
          const tv = evalExpr(targetExpr);
          if (tv.f !== "Ok") return tv;
          const binds = [];
          if (matchPattern(pat, tv.val, binds)) {
            scopes.push(new Map(binds));
            const r = evalExpr(e.thenBr);
            scopes.pop();
            return r;
          }
          return e.elseBr ? evalExpr(e.elseBr) : { f: "Ok", val: UNIT };
        }
        // Scope condition evaluation so `if opt is .Some(v) && v > 0` keeps `v` scoped to thenBr
        scopes.push(new Map());
        const cv = evalExpr(e.cond);
        if (cv.f !== "Ok") { scopes.pop(); return cv; }
        if (cv.val.k === "Bool" && cv.val.v) {
          const r = evalExpr(e.thenBr);
          scopes.pop();
          return r;
        }
        scopes.pop();
        return e.elseBr ? evalExpr(e.elseBr) : { f: "Ok", val: UNIT };
      }
      case "IsPat": {
        const tv = evalExpr(e.target);
        if (tv.f !== "Ok") return tv;
        const binds = [];
        const ok = matchPattern(e.pat, tv.val, binds);
        if (ok) for (const [k, v] of binds) define(k, v);
        return { f: "Ok", val: VBool(ok) };
      }
      case "Match": {
        const sv = evalExpr(e.scrutinee);
        if (sv.f !== "Ok") return sv;
        for (const arm of e.arms) {
          const binds = [];
          if (matchPattern(arm.pat, sv.val, binds)) {
            scopes.push(new Map(binds));
            let guardOk = true;
            if (arm.guard) {
              const gr = evalExpr(arm.guard);
              if (gr.f !== "Ok") { scopes.pop(); return gr; }
              guardOk = gr.val.k === "Bool" && gr.val.v;
            }
            if (guardOk) {
              const br = evalExpr(arm.body);
              scopes.pop();
              return br;
            }
            scopes.pop();
          }
        }
        return { f: "Err", msg: `non-exhaustive match for ${valDebug(sv.val)}` };
      }
      case "While": {
        while (true) {
          const te = tick();
          if (te) return te;
          const binds = [];
          let keep = false;
          const pat = e.isPat || (e.cond.type === "IsPat" ? e.cond.pat : null);
          if (pat) {
            const tv = evalExpr(e.isPat ? e.cond : e.cond.target);
            if (tv.f !== "Ok") return tv;
            keep = matchPattern(pat, tv.val, binds);
          } else {
            const cv = evalExpr(e.cond);
            if (cv.f !== "Ok") return cv;
            keep = cv.val.k === "Bool" && cv.val.v;
          }
          if (!keep) break;
          scopes.push(new Map(binds));
          const step = evalExpr(e.body);
          scopes.pop();
          if (step.f === "Brk") return { f: "Ok", val: step.val };
          if (step.f !== "Ok" && step.f !== "Cont") return step;
        }
        return { f: "Ok", val: UNIT };
      }
      case "For": {
        const ir = evalExpr(e.iter);
        if (ir.f !== "Ok") return ir;
        if (ir.val.k === "Range") {
          const lim = ir.val.inclusive ? ir.val.end + 1 : ir.val.end;
          for (let v = ir.val.start; v < lim; v++) {
            const te = tick();
            if (te) return te;
            scopes.push(new Map([[e.varName, VInt(v)]]));
            const step = evalExpr(e.body);
            scopes.pop();
            if (step.f === "Brk") return { f: "Ok", val: step.val };
            if (step.f !== "Ok" && step.f !== "Cont") return step;
          }
          return e.elseBr ? evalExpr(e.elseBr) : { f: "Ok", val: UNIT };
        }
        if (ir.val.k === "Vec") {
          for (const item of ir.val.items) {
            const te = tick();
            if (te) return te;
            scopes.push(new Map([[e.varName, cloneVal(item)]]));
            const step = evalExpr(e.body);
            scopes.pop();
            if (step.f === "Brk") return { f: "Ok", val: step.val };
            if (step.f !== "Ok" && step.f !== "Cont") return step;
          }
          return e.elseBr ? evalExpr(e.elseBr) : { f: "Ok", val: UNIT };
        }
        return { f: "Err", msg: "for loop requires a range (a..b) or Vec" };
      }
      case "Loop": {
        scopes.push(new Map());
        for (const init of e.inits) {
          const r = evalExpr(init.initExpr);
          if (r.f !== "Ok") { scopes.pop(); return r; }
          define(init.name, r.val);
        }
        while (true) {
          const te = tick();
          if (te) { scopes.pop(); return te; }
          const step = evalExpr(e.body);
          if (step.f === "Brk") { scopes.pop(); return { f: "Ok", val: step.val }; }
          if (step.f === "Cont") {
            e.inits.forEach((init, i) => {
              if (i < step.args.length) assignVar(init.name, step.args[i]);
            });
            continue;
          }
          if (step.f !== "Ok") { scopes.pop(); return step; }
        }
      }
      case "Provide": {
        const hasMemFs = e.layers.includes("std.sys.MemFs");
        const hasSql = e.layers.includes("sql.sqlite.Memory") || e.layers.includes("bsqlite.Memory");
        const hasClock = e.layers.includes("std.sys.Clock.Fixed");
        const savedFs = hasMemFs ? memFs : null;
        const savedSql = hasSql ? sqlDb : null;
        const savedClock = clockNow;
        if (hasMemFs) memFs = new Map();
        if (hasSql) sqlDb = new Map();
        if (hasClock) clockNow = 0;
        for (const l of e.layers) layers.push(l);
        const r = evalExpr(e.body);
        for (let i = 0; i < e.layers.length; i++) layers.pop();
        if (hasMemFs) memFs = savedFs;
        if (hasSql) sqlDb = savedSql;
        if (hasClock) clockNow = savedClock;
        return r;
      }
      case "TryProp": {
        const r = evalExpr(e.expr);
        if (r.f !== "Ok") return r;
        if (r.val.k === "Enum") {
          if ((r.val.tag === "Ok" || r.val.tag === "Some") && r.val.fields.length) return { f: "Ok", val: cloneVal(r.val.fields[0]) };
          if (r.val.tag === "Err" && r.val.fields.length) return { f: "Raised", val: cloneVal(r.val.fields[0]) };
          if (r.val.tag === "None") return { f: "Raised", val: VEnum("None") };
        }
        return r;
      }
      case "TryWrap": {
        const r = evalExpr(e.expr);
        if (r.f === "Ok") return { f: "Ok", val: VEnum("Ok", [r.val]) };
        if (r.f === "Raised") return { f: "Ok", val: VEnum("Err", [r.val]) };
        return r;
      }
      case "Catch": {
        const r = evalExpr(e.expr);
        if (r.f !== "Raised") return r;
        for (const arm of e.arms) {
          const binds = [];
          if (matchPattern(arm.pat, r.val, binds)) {
            scopes.push(new Map(binds));
            let guardOk = true;
            if (arm.guard) {
              const gr = evalExpr(arm.guard);
              if (gr.f !== "Ok") { scopes.pop(); return gr; }
              guardOk = gr.val.k === "Bool" && gr.val.v;
            }
            if (guardOk) {
              const br = evalExpr(arm.body);
              scopes.pop();
              return br;
            }
            scopes.pop();
          }
        }
        return r;
      }
      default:
        return { f: "Ok", val: UNIT };
    }
  }

  function runPropTrial(td, seed, replay) {
    const id = tapes.length;
    const rng = seed === 0 ? 0x9e3779b97f4a7c15n : (BigInt(seed) * 6364136223846793005n + 1n) & 0xffffffffffffffffn;
    tapes.push({ seed, rng, replay, pos: 0, recorded: [] });
    const savedOut = stdout;
    const savedErr = stderr;
    const savedOutTrunc = stdoutTrunc;
    const savedErrTrunc = stderrTrunc;
    const savedEnv = envVars;
    envVars = new Map();
    scopes.push(new Map());
    for (const p of td.params) {
      define(p.name, p.tyName.includes("Tape") ? { k: "Tape", id } : VInt(seed));
    }
    const res = evalExpr(td.body);
    scopes.pop();
    envVars = savedEnv;
    stdout = savedOut;
    stderr = savedErr;
    stdoutTrunc = savedOutTrunc;
    stderrTrunc = savedErrTrunc;
    const rec = tapes[id].recorded;
    if (res.f === "Raised") return [`uncaught failure: ${valDebug(res.val)}`, rec, false];
    if (res.f === "Err") return [res.msg, rec, steps > MAX_STEPS];
    return [null, rec, false];
  }

  function runSingleTest(td) {
    const startSteps = steps;
    const isProp = td.params.some((p) => p.tyName.includes("Tape"));
    if (isProp) {
      const trials = 48;
      for (let seed = 0; seed < trials; seed++) {
        const [errMsg, rec, hitStepLimit] = runPropTrial(td, seed, []);
        if (errMsg) {
          // Do not run shrinker if we already exhausted the VM step budget
          if (hitStepLimit || steps >= MAX_STEPS) {
            return {
              title: td.title,
              passed: false,
              message: `${errMsg} (seed ${seed})`,
              steps: steps - startSteps,
            };
          }
          const orig = rec.map(([, v]) => v);
          const best = [...orig];
          let bestErr = errMsg;
          for (let idx = 0; idx < best.length && steps < MAX_STEPS; idx++) {
            let lo = 0;
            let hi = best[idx];
            if (hi > 0) {
              const cand0 = [...best];
              cand0[idx] = 0;
              const [e0, , lim0] = runPropTrial(td, seed, cand0);
              if (lim0) break;
              if (e0) { best[idx] = 0; bestErr = e0; continue; }
            }
            for (let it = 0; lo + 1 < hi && it < 16 && steps < MAX_STEPS; it++) {
              const mid = lo + Math.floor((hi - lo) / 2);
              const cand = [...best];
              cand[idx] = mid;
              const [em, , limM] = runPropTrial(td, seed, cand);
              if (limM) break;
              if (em) { hi = mid; best[idx] = mid; bestErr = em; }
              else lo = mid;
            }
          }
          return {
            title: td.title,
            passed: false,
            message: `${bestErr} (seed ${seed}; shrunk [${orig.join(", ")}] -> [${best.join(", ")}])`,
            steps: steps - startSteps,
          };
        }
      }
      return { title: td.title, passed: true, message: `passed ${trials} property trials`, steps: steps - startSteps };
    }

    const savedEnv = envVars;
    envVars = new Map();
    scopes.push(new Map());
    for (const p of td.params) {
      define(p.name, VInt(0));
    }
    const res = evalExpr(td.body);
    scopes.pop();
    envVars = savedEnv;
    const used = steps - startSteps;
    if (res.f === "Raised") return { title: td.title, passed: false, message: `uncaught failure: ${valDebug(res.val)}`, steps: used };
    if (res.f === "Err") return { title: td.title, passed: false, message: res.msg, steps: used };
    return { title: td.title, passed: true, message: "ok", steps: used };
  }

  // Initialize consts
  for (const c of prog.consts) {
    const r = evalExpr(c.value);
    if (r.f !== "Ok") {
      return {
        ok: false, stdout, stderr, steps, tests: [],
        error: r.f === "Err" ? r.msg : `const '${c.name}' raised failure: ${valDebug(r.val)}`,
      };
    }
    globals.set(c.name, r.val);
  }

  let ok = true;
  let error = "";

  if (mode === 0 || mode === 1) {
    const mf = findFn("main", null);
    if (mf) {
      const res = callFn(mf, [], []);
      if (res.f === "Raised") { ok = false; error = `uncaught failure in main: ${valDebug(res.val)}`; }
      else if (res.f === "Err") { ok = false; error = res.msg; }
    } else if (mode === 1) {
      ok = false;
      error = "no `fn main()` found (add `pub fn main() { ... }` or switch to Tests mode)";
    }
  }

  if (ok && (mode === 0 || mode === 2)) {
    for (const td of prog.tests) {
      const rep = runSingleTest(td);
      if (!rep.passed) ok = false;
      testReports.push(rep);
    }
    if (mode === 2 && prog.tests.length === 0) {
      ok = false;
      error = 'no `test "..." { ... }` blocks found';
    }
  }

  return { ok, stdout, stderr, error, steps, tests: testReports };
}

// ============================================================================
// 4. Web Worker Entrypoint (also supports direct <script> or Node import)
// ============================================================================

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage = (event) => {
    const { code, mode } = event.data;
    const t0 = performance.now();
    try {
      self.postMessage({ type: "stage", stage: "exec" });
      const result = executeSource(code, mode >>> 0);
      const execMs = performance.now() - t0;
      self.postMessage({ type: "done", result, execMs });
    } catch (err) {
      self.postMessage({
        type: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };
} else if (typeof window !== "undefined") {
  window.BloodMyPhpSandbox = { executeSource };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { executeSource };
}
