// Petit évaluateur sûr pour les formules des simulateurs : identifiants, nombres,
// + - * / et parenthèses. Pas d'eval, pas d'accès à autre chose que les variables.

type Token =
  | { kind: "num"; value: number }
  | { kind: "id"; name: string }
  | { kind: "op"; op: "+" | "-" | "*" | "/" }
  | { kind: "paren"; open: boolean };

export class FormulaError extends Error {}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i++;
    } else if (/[0-9.]/.test(ch)) {
      const match = /^\d*\.?\d+(?:[eE][-+]?\d+)?|^\d+\.?/.exec(source.slice(i));
      if (!match) throw new FormulaError(`Nombre invalide à la position ${i}`);
      tokens.push({ kind: "num", value: Number(match[0]) });
      i += match[0].length;
    } else if (/[a-z_]/i.test(ch)) {
      const match = /^[a-z_][a-z0-9_]*/i.exec(source.slice(i))!;
      tokens.push({ kind: "id", name: match[0] });
      i += match[0].length;
    } else if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
      tokens.push({ kind: "op", op: ch });
      i++;
    } else if (ch === "(" || ch === ")") {
      tokens.push({ kind: "paren", open: ch === "(" });
      i++;
    } else {
      throw new FormulaError(`Caractère interdit « ${ch} »`);
    }
  }
  return tokens;
}

/** AST compilé une fois, évalué à chaque mouvement de curseur. */
export type Expr =
  | { kind: "num"; value: number }
  | { kind: "var"; name: string }
  | { kind: "neg"; arg: Expr }
  | { kind: "bin"; op: "+" | "-" | "*" | "/"; left: Expr; right: Expr };

/** Grammaire : expr = term (('+'|'-') term)* ; term = factor (('*'|'/') factor)* ; factor = '-' factor | nombre | id | '(' expr ')'. */
export function parseFormula(source: string): Expr {
  const tokens = tokenize(source);
  let pos = 0;
  const peek = () => tokens[pos];

  const factor = (): Expr => {
    const t = tokens[pos++];
    if (!t) throw new FormulaError("Formule incomplète");
    if (t.kind === "num") return { kind: "num", value: t.value };
    if (t.kind === "id") return { kind: "var", name: t.name };
    if (t.kind === "op" && (t.op === "-" || t.op === "+")) {
      const arg = factor();
      return t.op === "-" ? { kind: "neg", arg } : arg;
    }
    if (t.kind === "paren" && t.open) {
      const inner = expr();
      const close = tokens[pos++];
      if (!close || close.kind !== "paren" || close.open) throw new FormulaError("Parenthèse non fermée");
      return inner;
    }
    throw new FormulaError("Symbole inattendu");
  };

  const term = (): Expr => {
    let left = factor();
    for (let t = peek(); t?.kind === "op" && (t.op === "*" || t.op === "/"); t = peek()) {
      pos++;
      left = { kind: "bin", op: t.op, left, right: factor() };
    }
    return left;
  };

  const expr = (): Expr => {
    let left = term();
    for (let t = peek(); t?.kind === "op" && (t.op === "+" || t.op === "-"); t = peek()) {
      pos++;
      left = { kind: "bin", op: t.op, left, right: term() };
    }
    return left;
  };

  const ast = expr();
  if (pos !== tokens.length) throw new FormulaError("Symboles en trop à la fin de la formule");
  return ast;
}

export function evaluateExpr(ast: Expr, vars: Readonly<Record<string, number>>): number {
  switch (ast.kind) {
    case "num":
      return ast.value;
    case "var": {
      const value = vars[ast.name];
      if (typeof value !== "number") throw new FormulaError(`Variable inconnue « ${ast.name} »`);
      return value;
    }
    case "neg":
      return -evaluateExpr(ast.arg, vars);
    case "bin": {
      const a = evaluateExpr(ast.left, vars);
      const b = evaluateExpr(ast.right, vars);
      switch (ast.op) {
        case "+":
          return a + b;
        case "-":
          return a - b;
        case "*":
          return a * b;
        case "/":
          return b === 0 ? NaN : a / b;
      }
    }
  }
}

export function evaluateFormula(source: string, vars: Readonly<Record<string, number>>): number {
  return evaluateExpr(parseFormula(source), vars);
}
