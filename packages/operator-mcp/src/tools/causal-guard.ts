/**
 * Reject client requests that ask for automated causal impact estimates.
 */
import { FORBIDDEN_CAUSAL_METHODOLOGY_POINTER } from '../constants.js';
import { OperatorMcpError } from '../errors.js';

const CAUSAL_FIELD_NAMES = new Set([
  'impactOf',
  'causalEffect',
  'computeImpact',
  'estimateImpact',
  'effectSize',
]);

const CAUSAL_TEXT_PATTERN =
  /\b(impact of|effect of|caused by|causal impact|how much did .+ (cause|affect|change))\b/i;

function inspectValue(value: unknown, path: string, seen: WeakSet<object>, depth: number): void {
  if (depth > 8) {
    throw new OperatorMcpError('forbidden_causal', FORBIDDEN_CAUSAL_METHODOLOGY_POINTER, {
      field: path || 'root',
      reason: 'input_nesting_depth_exceeded',
    });
  }
  if (typeof value === 'string') {
    if (CAUSAL_TEXT_PATTERN.test(value)) {
      throw new OperatorMcpError('forbidden_causal', FORBIDDEN_CAUSAL_METHODOLOGY_POINTER, {
        field: path,
      });
    }
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => inspectValue(item, `${path}[${index}]`, seen, depth + 1));
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    const field = path ? `${path}.${key}` : key;
    if (CAUSAL_FIELD_NAMES.has(key)) {
      throw new OperatorMcpError('forbidden_causal', FORBIDDEN_CAUSAL_METHODOLOGY_POINTER, {
        field,
      });
    }
    inspectValue(nested, field, seen, depth + 1);
  }
}

export function assertNoForbiddenCausalRequest(input: Record<string, unknown>): void {
  inspectValue(input, '', new WeakSet<object>(), 0);
}
