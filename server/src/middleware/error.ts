import { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import mongoose from 'mongoose';
import { AppError } from '../utils/helpers';
import { isProd } from '../config/env';

export const notFound: RequestHandler = (req, _res, next) => next(new AppError(404, `Not found: ${req.method} ${req.originalUrl}`));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) return res.status(err.status).json({ message: err.message, details: err.details });
  if (err instanceof ZodError) return res.status(400).json({ message: 'Validation failed', details: err.flatten() });
  if (err instanceof multer.MulterError) {
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 8 MB)' : err.message });
  }
  if (err instanceof mongoose.Error.CastError) return res.status(400).json({ message: `Invalid ${err.path}` });
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ message: 'Validation failed', details: Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message])) });
  }
  if (err?.code === 11000) return res.status(409).json({ message: `Duplicate value: ${Object.keys(err.keyPattern || {}).join(', ') || 'unique field'} already exists` });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Malformed JSON body' });
  console.error(err);
  res.status(500).json({ message: 'Unexpected server error', ...(isProd ? {} : { detail: String(err?.message ?? err) }) });
};
