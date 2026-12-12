/**
 * Lightweight, zero-dependency, Zod-compatible runtime schema validation
 * for API request bodies and query parameters.
 */

export type ValidationIssue = {
  path: string;
  message: string;
};

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; issues: ValidationIssue[] };

export interface Schema<T> {
  safeParse(input: unknown, path?: string): SafeParseResult<T>;
  optional(): Schema<T | undefined>;
}

function makeSchema<T>(
  parser: (input: unknown, path: string) => SafeParseResult<T>
): Schema<T> {
  return {
    safeParse(input: unknown, path = "body") {
      return parser(input, path);
    },
    optional() {
      return makeSchema<T | undefined>((input, path) => {
        if (input === undefined || input === null) {
          return { success: true, data: undefined };
        }
        return parser(input, path);
      });
    },
  };
}

export const v = {
  string(opts?: { min?: number; max?: number; email?: boolean; trim?: boolean }) {
    return makeSchema<string>((input, path) => {
      if (typeof input !== "string") {
        return { success: false, issues: [{ path, message: "Expected string" }] };
      }
      const val = opts?.trim !== false ? input.trim() : input;
      if (opts?.min !== undefined && val.length < opts.min) {
        return {
          success: false,
          issues: [{ path, message: `Must be at least ${opts.min} characters` }],
        };
      }
      if (opts?.max !== undefined && val.length > opts.max) {
        return {
          success: false,
          issues: [{ path, message: `Must be at most ${opts.max} characters` }],
        };
      }
      if (opts?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        return { success: false, issues: [{ path, message: "Invalid email format" }] };
      }
      return { success: true, data: val };
    });
  },

  number(opts?: { min?: number; max?: number; int?: boolean; positive?: boolean }) {
    return makeSchema<number>((input, path) => {
      const num = typeof input === "string" && input.trim() !== "" ? Number(input) : input;
      if (typeof num !== "number" || !Number.isFinite(num)) {
        return { success: false, issues: [{ path, message: "Expected finite number" }] };
      }
      if (opts?.int && !Number.isInteger(num)) {
        return { success: false, issues: [{ path, message: "Expected integer" }] };
      }
      if (opts?.positive && num <= 0) {
        return { success: false, issues: [{ path, message: "Must be greater than 0" }] };
      }
      if (opts?.min !== undefined && num < opts.min) {
        return { success: false, issues: [{ path, message: `Must be >= ${opts.min}` }] };
      }
      if (opts?.max !== undefined && num > opts.max) {
        return { success: false, issues: [{ path, message: `Must be <= ${opts.max}` }] };
      }
      return { success: true, data: num };
    });
  },

  boolean() {
    return makeSchema<boolean>((input, path) => {
      if (typeof input !== "boolean") {
        return { success: false, issues: [{ path, message: "Expected boolean" }] };
      }
      return { success: true, data: input };
    });
  },

  enum<T extends string>(values: readonly T[]) {
    return makeSchema<T>((input, path) => {
      if (typeof input !== "string" || !values.includes(input as T)) {
        return {
          success: false,
          issues: [{ path, message: `Expected one of: ${values.join(", ")}` }],
        };
      }
      return { success: true, data: input as T };
    });
  },

  array<T>(itemSchema: Schema<T>, opts?: { min?: number; max?: number }) {
    return makeSchema<T[]>((input, path) => {
      if (!Array.isArray(input)) {
        return { success: false, issues: [{ path, message: "Expected array" }] };
      }
      if (opts?.min !== undefined && input.length < opts.min) {
        return {
          success: false,
          issues: [{ path, message: `Must contain at least ${opts.min} item(s)` }],
        };
      }
      if (opts?.max !== undefined && input.length > opts.max) {
        return {
          success: false,
          issues: [{ path, message: `Must contain at most ${opts.max} item(s)` }],
        };
      }
      const out: T[] = [];
      const issues: ValidationIssue[] = [];
      input.forEach((item, idx) => {
        const res = itemSchema.safeParse(item, `${path}[${idx}]`);
        if (res.success) {
          out.push(res.data);
        } else {
          issues.push(...res.issues);
        }
      });
      if (issues.length > 0) return { success: false, issues };
      return { success: true, data: out };
    });
  },

  object<Shape extends Record<string, Schema<unknown>>>(shape: Shape) {
    type Output = {
      [K in keyof Shape]: Shape[K] extends Schema<infer U> ? U : never;
    };
    return makeSchema<Output>((input, path) => {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        return { success: false, issues: [{ path, message: "Expected JSON object" }] };
      }
      const record = input as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      const issues: ValidationIssue[] = [];

      for (const key of Object.keys(shape)) {
        const res = shape[key].safeParse(record[key], `${path}.${key}`);
        if (res.success) {
          if (res.data !== undefined) {
            out[key] = res.data;
          }
        } else {
          issues.push(...res.issues);
        }
      }

      if (issues.length > 0) return { success: false, issues };
      return { success: true, data: out as Output };
    });
  },
};
