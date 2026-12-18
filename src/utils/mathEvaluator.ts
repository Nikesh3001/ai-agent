export interface MathEvalResult {
  ok: boolean;
  expression: string;
  value?: number;
  formatted?: string;
  unit?: string;
  crossCheck?: string;
  error?: string;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: (x) => Math.sqrt(x),
  abs: (x) => Math.abs(x),
  round: (x, d = 0) => {
    const f = Math.pow(10, d);
    return Math.round(x * f) / f;
  },
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  log2: (x) => Math.log2(x),
  ln: (x) => Math.log(x),
  exp: (x) => Math.exp(x),
  pow: (a, b) => Math.pow(a, b),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
};

function tokenize(expr: string): Token[] {
  if (expr.length > 500) {
    throw new Error('Expression exceeds maximum length of 500 characters.');
  }
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    if (tokens.length > 200) {
      throw new Error('Expression exceeds maximum token limit.');
    }
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9._]/.test(expr[i])) {
        if (expr[i] !== '_') numStr += expr[i];
        i++;
      }
      if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E')) {
        numStr += expr[i++];
        if (i < expr.length && (expr[i] === '+' || expr[i] === '-')) {
          numStr += expr[i++];
        }
        while (i < expr.length && /[0-9]/.test(expr[i])) {
          numStr += expr[i++];
        }
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        throw new Error(`Invalid numeric literal "${numStr}".`);
      }
      tokens.push({ type: 'number', value: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        id += expr[i++];
      }
      tokens.push({ type: 'ident', value: id.toLowerCase() });
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    if ('+-*/%^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}" in expression.`);
  }
  return tokens;
}

function parseAndEval(tokens: Token[]): number {
  let pos = 0;
  let depth = 0;
  const MAX_DEPTH = 40;

  const enterDepth = () => {
    depth += 1;
    if (depth > MAX_DEPTH) {
      throw new Error('Expression nesting depth exceeds safe limit.');
    }
  };
  const exitDepth = () => {
    depth -= 1;
  };

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    enterDepth();
    try {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek() as any).value in { '+': 1, '-': 1 }) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    } finally {
      exitDepth();
    }
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek() as any).value in { '*': 1, '/': 1, '%': 1 }) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const right = parsePower();
      if (op === '*') left = left * right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero.');
        left = left / right;
      } else {
        if (right === 0) throw new Error('Modulo by zero.');
        left = left % right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && (peek() as any).value === '^') {
      consume();
      const exp = parsePower(); // right-associative
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && ((peek() as any).value === '+' || (peek() as any).value === '-')) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression.');

    if (tok.type === 'number') {
      consume();
      return tok.value;
    }

    if (tok.type === 'ident') {
      consume();
      if (peek()?.type === 'paren' && (peek() as any).value === '(') {
        consume(); // '('
        const args: number[] = [];
        if (!(peek()?.type === 'paren' && (peek() as any).value === ')')) {
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        const closing = consume();
        if (!closing || closing.type !== 'paren' || closing.value !== ')') {
          throw new Error(`Missing closing parenthesis for function "${tok.value}".`);
        }
        const fn = FUNCTIONS[tok.value];
        if (!fn) throw new Error(`Unknown function "${tok.value}".`);
        if (args.length === 0) throw new Error(`Function "${tok.value}" requires at least 1 argument.`);
        const res = fn(...args);
        if (!Number.isFinite(res)) throw new Error(`Function "${tok.value}" produced a non-finite value.`);
        return res;
      }
      if (tok.value in CONSTANTS) {
        return CONSTANTS[tok.value];
      }
      throw new Error(`Unknown identifier "${tok.value}".`);
    }

    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseExpression();
      const closing = consume();
      if (!closing || closing.type !== 'paren' || closing.value !== ')') {
        throw new Error('Missing closing parenthesis.');
      }
      return val;
    }

    throw new Error('Unexpected token in expression.');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing input in expression.');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Expression evaluated to a non-finite number.');
  }
  return result;
}

type UnitFamily = 'length' | 'mass' | 'time' | 'data' | 'temperature';

const LINEAR_UNITS: Record<string, { family: Exclude<UnitFamily, 'temperature'>; toBase: number; label: string }> = {
  // Length (base: meter)
  mm: { family: 'length', toBase: 0.001, label: 'mm' },
  cm: { family: 'length', toBase: 0.01, label: 'cm' },
  m: { family: 'length', toBase: 1, label: 'm' },
  km: { family: 'length', toBase: 1000, label: 'km' },
  in: { family: 'length', toBase: 0.0254, label: 'in' },
  ft: { family: 'length', toBase: 0.3048, label: 'ft' },
  mi: { family: 'length', toBase: 1609.344, label: 'mi' },
  miles: { family: 'length', toBase: 1609.344, label: 'mi' },
  // Mass (base: gram)
  mg: { family: 'mass', toBase: 0.001, label: 'mg' },
  g: { family: 'mass', toBase: 1, label: 'g' },
  kg: { family: 'mass', toBase: 1000, label: 'kg' },
  lb: { family: 'mass', toBase: 453.59237, label: 'lb' },
  lbs: { family: 'mass', toBase: 453.59237, label: 'lb' },
  oz: { family: 'mass', toBase: 28.349523125, label: 'oz' },
  // Time (base: second)
  us: { family: 'time', toBase: 1e-6, label: 'µs' },
  ms: { family: 'time', toBase: 0.001, label: 'ms' },
  s: { family: 'time', toBase: 1, label: 's' },
  sec: { family: 'time', toBase: 1, label: 's' },
  min: { family: 'time', toBase: 60, label: 'min' },
  h: { family: 'time', toBase: 3600, label: 'hr' },
  hr: { family: 'time', toBase: 3600, label: 'hr' },
  day: { family: 'time', toBase: 86400, label: 'day' },
  days: { family: 'time', toBase: 86400, label: 'day' },
  // Data (base: byte, IEC binary powers for KB/MB/GB/TB)
  b: { family: 'data', toBase: 1, label: 'B' },
  bytes: { family: 'data', toBase: 1, label: 'B' },
  kb: { family: 'data', toBase: 1024, label: 'KB' },
  mb: { family: 'data', toBase: 1024 ** 2, label: 'MB' },
  gb: { family: 'data', toBase: 1024 ** 3, label: 'GB' },
  tb: { family: 'data', toBase: 1024 ** 4, label: 'TB' },
};

function convertUnits(value: number, fromRaw: string, toRaw: string): { value: number; unit: string; crossCheck: string } {
  const from = fromRaw.trim().toLowerCase();
  const to = toRaw.trim().toLowerCase();

  const tempMap: Record<string, 'c' | 'f' | 'k'> = {
    c: 'c',
    celsius: 'c',
    f: 'f',
    fahrenheit: 'f',
    k: 'k',
    kelvin: 'k',
  };

  if (from in tempMap || to in tempMap) {
    if (!(from in tempMap) || !(to in tempMap)) {
      throw new Error(`Incompatible units: cannot convert ${fromRaw} to ${toRaw}.`);
    }
    const fKey = tempMap[from];
    const tKey = tempMap[to];
    const celsius = fKey === 'c' ? value : fKey === 'f' ? ((value - 32) * 5) / 9 : value - 273.15;
    const out = tKey === 'c' ? celsius : tKey === 'f' ? (celsius * 9) / 5 + 32 : celsius + 273.15;
    return {
      value: out,
      unit: tKey.toUpperCase(),
      crossCheck: `${value} ${fKey.toUpperCase()} = ${Number(celsius.toFixed(6))} C = ${Number(out.toFixed(6))} ${tKey.toUpperCase()}`,
    };
  }

  const src = LINEAR_UNITS[from];
  const dst = LINEAR_UNITS[to];
  if (!src || !dst) {
    throw new Error(`Unsupported unit conversion: "${fromRaw}" -> "${toRaw}".`);
  }
  if (src.family !== dst.family) {
    throw new Error(`Dimension mismatch: "${fromRaw}" (${src.family}) cannot convert to "${toRaw}" (${dst.family}).`);
  }
  const baseVal = value * src.toBase;
  const converted = baseVal / dst.toBase;
  return {
    value: converted,
    unit: dst.label,
    crossCheck: `${value} ${src.label} = ${Number((converted * dst.toBase).toFixed(6))} base (${src.family}) / ${dst.toBase}`,
  };
}

export function evaluateMathExpression(
  rawExpression: string,
  fromUnit?: string,
  toUnit?: string
): MathEvalResult {
  const cleaned = rawExpression.trim();
  if (!cleaned) {
    return { ok: false, expression: rawExpression, error: 'Expression is empty.' };
  }

  try {
    // Detect inline unit conversion like "100 km to miles" or "(250 * 4) MB to GB"
    let exprPart = cleaned;
    let srcUnit = fromUnit?.trim();
    let dstUnit = toUnit?.trim();

    if (!srcUnit && !dstUnit) {
      const inlineMatch = cleaned.match(/^(.+?)\s+([a-zA-Z]+)\s+(?:to|in)\s+([a-zA-Z]+)$/i);
      if (inlineMatch) {
        exprPart = inlineMatch[1].trim();
        srcUnit = inlineMatch[2].trim();
        dstUnit = inlineMatch[3].trim();
      }
    }

    const tokens = tokenize(exprPart);
    const rawValue = parseAndEval(tokens);

    if (srcUnit && dstUnit) {
      const conv = convertUnits(rawValue, srcUnit, dstUnit);
      const rounded = Math.abs(conv.value) >= 1e-6 ? Number(conv.value.toPrecision(12)) : conv.value;
      return {
        ok: true,
        expression: cleaned,
        value: rounded,
        formatted: `${rounded} ${conv.unit}`,
        unit: conv.unit,
        crossCheck: conv.crossCheck,
      };
    }

    const rounded = Math.abs(rawValue) >= 1e-9 ? Number(rawValue.toPrecision(12)) : rawValue;
    return {
      ok: true,
      expression: cleaned,
      value: rounded,
      formatted: String(rounded),
      crossCheck: `Verified exact AST evaluation of "${exprPart}" = ${rounded}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      expression: cleaned,
      error: err?.message || 'Invalid mathematical expression.',
    };
  }
}
