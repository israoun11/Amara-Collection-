import { Router } from 'express';
import { z } from 'zod';
import { Media } from '../../models/Media';
import {
  AppError,
  asyncHandler,
  escapeRegex,
  logActivity,
} from '../../utils/helpers';
import { upload, looksLikeImage } from '../../middleware/upload';
import { uploadLimiter } from '../../middleware/limits';
import {
  cloudinaryConfigured,
  destroyImage,
  uploadBuffer,
} from '../../config/cloudinary';
import { mediaUsage, usedMediaIds } from '../../services/media';

const router = Router();

const out = (m: any, inUse?: boolean) => {
  const o = m.toJSON();

  return {
    id: o.id,
    url: o.url,
    publicId: o.publicId,
    width: o.width,
    height: o.height,
    format: o.format,
    bytes: o.bytes,
    originalName: o.originalName,
    alt: o.alt,
    createdAt: o.createdAt,
    ...(inUse !== undefined ? { inUse } : {}),
  };
};

// Get media library
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = z
      .object({
        search: z.string().max(80).optional(),
        unused: z.enum(['true']).optional(),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(36),
      })
      .parse(req.query);

    const used = await usedMediaIds();
    const f: any = {};

    if (q.search) {
      f.$or = [
        {
          originalName: {
            $regex: escapeRegex(q.search),
            $options: 'i',
          },
        },
        {
          alt: {
            $regex: escapeRegex(q.search),
            $options: 'i',
          },
        },
      ];
    }

    if (q.unused) {
      f._id = { $nin: [...used] };
    }

    const [items, total] = await Promise.all([
      Media.find(f)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Media.countDocuments(f),
    ]);

    res.json({
      items: items.map((m) => out(m, used.has(String(m._id)))),
      total,
      page: q.page,
      pages: Math.max(1, Math.ceil(total / q.limit)),
      uploadsEnabled: cloudinaryConfigured,
    });
  })
);

// Upload images
router.post(
  '/',
  uploadLimiter,
  upload.array('files', 10),
  asyncHandler(async (req, res) => {
    if (!cloudinaryConfigured) {
      throw new AppError(
        503,
        'Image storage is not configured. Add your Cloudinary credentials to server/.env and restart the server.'
      );
    }

    const files = (req.files as Express.Multer.File[]) ?? [];

    if (!files.length) {
      throw new AppError(400, 'No file received');
    }

    const created = [];

    for (const f of files) {
      if (!looksLikeImage(f.buffer)) {
        throw new AppError(
          400,
          `"${f.originalname}" is not a valid image file`
        );
      }

      let r;

      try {
        r = await uploadBuffer(f.buffer);
      } catch (e) {
        const err = e as any;

        console.error('Cloudinary upload failed:', {
          message: err?.message,
          http_code: err?.http_code,
          name: err?.name,
          error: err?.error,
          response: err?.response,
          responseHeaders: err?.response?.headers,
        });

        throw new AppError(
          502,
          'The image service rejected the upload. Check server logs.'
        );
      }

      created.push(
        await Media.create({
          publicId: r.public_id,
          url: r.secure_url,
          width: r.width,
          height: r.height,
          format: r.format,
          bytes: r.bytes,
          originalName: f.originalname,
          createdBy: req.user!.id,
        })
      );
    }

    await logActivity(
      `${created.length} image(s) uploaded`,
      req.user!.email
    );

    res.status(201).json({
      items: created.map((m) => out(m, false)),
    });
  })
);

// Update image alt text
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { alt } = z
      .object({
        alt: z.string().max(240),
      })
      .parse(req.body);

    const m = await Media.findByIdAndUpdate(
      req.params.id,
      { alt },
      { new: true }
    );

    if (!m) {
      throw new AppError(404, 'Image not found');
    }

    res.json({ item: out(m) });
  })
);

// Delete image
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const m = await Media.findById(req.params.id);

    if (!m) {
      throw new AppError(404, 'Image not found');
    }

    const usage = await mediaUsage(String(m._id));

    if (usage.length) {
      throw new AppError(
        409,
        `This image is in use (${usage.join(', ')}). Remove it from those places first.`,
        { usage }
      );
    }

    if (cloudinaryConfigured) {
      try {
        await destroyImage(m.publicId);
      } catch (e) {
        console.error('Cloudinary delete failed', e);

        throw new AppError(
          502,
          'Could not remove the image from Cloudinary. Please retry.'
        );
      }
    }

    await m.deleteOne();

    await logActivity('An image was deleted', req.user!.email);

    res.json({ ok: true });
  })
);

export default router;