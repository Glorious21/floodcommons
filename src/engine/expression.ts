// Works out the small formulas in the YAML "derived" section, for example
// "max(0, flood_depth_outside_cm - floor_height_cm)".
// Supports only numbers, names, +, -, brackets, min() and max(). Never uses eval().

export function evaluateExpression(
  source: string,
  lookup: (name: string) => number,
): number {
  const tokens = source.match(/[A-Za-z_]\w*|\d+(?:\.\d+)?|\S/g) ?? [];
  let position = 0;

  const fail = (): never => {
    throw new Error(`Cannot read formula "${source}"`);
  };
  const expect = (token: string) => {
    if (tokens[position++] !== token) fail();
  };

  function sum(): number {
    let total = term();
    while (tokens[position] === "+" || tokens[position] === "-") {
      const sign = tokens[position++] === "+" ? 1 : -1;
      total += sign * term();
    }
    return total;
  }

  function term(): number {
    const token = tokens[position++] ?? fail();
    if (/^\d/.test(token)) return Number(token);
    if (token === "(") {
      const value = sum();
      expect(")");
      return value;
    }
    if (!/^[A-Za-z_]/.test(token)) return fail();
    if (tokens[position] !== "(") return lookup(token);
    if (token !== "max" && token !== "min") return fail();
    position++;
    const values = [sum()];
    while (tokens[position] === ",") {
      position++;
      values.push(sum());
    }
    expect(")");
    return token === "max" ? Math.max(...values) : Math.min(...values);
  }

  const result = sum();
  if (position !== tokens.length) fail();
  return result;
}
