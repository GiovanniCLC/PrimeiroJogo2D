// Validador de JSON Schema (subconjunto) sem dependências — roda no navegador, no Node e offline.
// Suporta: type, enum, const, required, properties, additionalProperties (bool|schema), patternProperties,
// items, minItems, maxItems, minimum, maximum, minLength, maxLength, pattern, anyOf, $ref local (#/definitions/x).

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const typeOk = (v, t) => {
  const actual = typeOf(v);
  if (t === 'number') return actual === 'number' || actual === 'integer';
  return actual === t;
};

/** Valida `value` contra `schema`. Retorna lista de erros `{ path, message }` (vazia = ok). */
export function validate(value, schema, root = schema, path = '$', errors = []) {
  if (!schema || typeof schema !== 'object') return errors;
  if (schema.$ref) {
    const name = schema.$ref.replace(/^#\/definitions\//, '');
    return validate(value, root.definitions?.[name], root, path, errors);
  }
  const err = (message) => errors.push({ path, message });
  if (schema.anyOf) {
    const ok = schema.anyOf.some((s) => validate(value, s, root, path, []).length === 0);
    if (!ok) err('não corresponde a nenhuma das opções (anyOf)');
    return errors;
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => typeOk(value, t))) { err(`esperado ${types.join('|')}, veio ${typeOf(value)}`); return errors; }
  }
  if ('const' in schema && value !== schema.const) err(`deve ser ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) err(`valor ${JSON.stringify(value)} fora de [${schema.enum.join(', ')}]`);
  if (typeof value === 'number') {
    if (schema.minimum != null && value < schema.minimum) err(`< mínimo ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) err(`> máximo ${schema.maximum}`);
  }
  if (typeof value === 'string') {
    if (schema.minLength != null && value.length < schema.minLength) err(`texto menor que ${schema.minLength}`);
    if (schema.maxLength != null && value.length > schema.maxLength) err(`texto maior que ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) err(`não casa com /${schema.pattern}/`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) err(`menos de ${schema.minItems} itens`);
    if (schema.maxItems != null && value.length > schema.maxItems) err(`mais de ${schema.maxItems} itens`);
    if (schema.items) value.forEach((v, i) => validate(v, schema.items, root, `${path}[${i}]`, errors));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const k of schema.required || []) if (!(k in value)) err(`campo obrigatório ausente: ${k}`);
    const props = schema.properties || {};
    const pats = Object.entries(schema.patternProperties || {}).map(([p, s]) => [new RegExp(p), s]);
    for (const [k, v] of Object.entries(value)) {
      const sub = `${path}.${k}`;
      if (k in props) { validate(v, props[k], root, sub, errors); continue; }
      const pat = pats.find(([re]) => re.test(k));
      if (pat) { validate(v, pat[1], root, sub, errors); continue; }
      if (schema.additionalProperties === false) errors.push({ path: sub, message: 'campo não permitido' });
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') validate(v, schema.additionalProperties, root, sub, errors);
    }
  }
  return errors;
}

export const formatErrors = (errs, max = 8) => errs.slice(0, max).map((e) => `${e.path}: ${e.message}`).join('\n') + (errs.length > max ? `\n(+${errs.length - max})` : '');
