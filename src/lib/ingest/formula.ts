// Minimal spreadsheet formula evaluator: numbers, cell refs (A1, $B$7), + - * / and parentheses.
// Anything else returns null (we only flag mismatches we can prove).

export type CellLookup = (ref: string) => number | null;

export function evaluateFormula(formula: string, lookup: CellLookup): number | null {
  const src = formula.replace(/^=/, "").replace(/\$/g, "").replace(/\s+/g, "");
  let i = 0;
  const peek = () => src[i];

  function parseExpr(): number | null {
    let v = parseTerm();
    while (v !== null && (peek() === "+" || peek() === "-")) {
      const op = src[i++];
      const r = parseTerm();
      if (r === null) return null;
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function parseTerm(): number | null {
    let v = parseFactor();
    while (v !== null && (peek() === "*" || peek() === "/")) {
      const op = src[i++];
      const r = parseFactor();
      if (r === null) return null;
      if (op === "/" && r === 0) return null;
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function parseFactor(): number | null {
    if (peek() === "-") {
      i++;
      const v = parseFactor();
      return v === null ? null : -v;
    }
    if (peek() === "(") {
      i++;
      const v = parseExpr();
      if (peek() !== ")") return null;
      i++;
      return v;
    }
    const num = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (num) {
      i += num[0].length;
      return parseFloat(num[0]);
    }
    const ref = /^[A-Z]{1,3}\d{1,6}/.exec(src.slice(i));
    if (ref) {
      i += ref[0].length;
      return lookup(ref[0]);
    }
    return null;
  }

  const v = parseExpr();
  return i === src.length ? v : null;
}

export function valuesDiffer(a: number, b: number): boolean {
  return Math.abs(a - b) > Math.max(0.005, 0.001 * Math.max(Math.abs(a), Math.abs(b)));
}
