import { AppError } from '../utils/AppError.js';

// validate({ body, query, params }) -> parsed values land on req.valid.{body,query,params}
export const validate = (schemas) => (req, res, next) => {
  const valid = {};
  const issues = [];

  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (result.success) {
      valid[part] = result.data;
    } else {
      for (const issue of result.error.issues) {
        issues.push({ field: issue.path.join('.') || part, message: issue.message });
      }
    }
  }

  if (issues.length) {
    return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request', issues));
  }

  req.valid = valid;
  next();
};
