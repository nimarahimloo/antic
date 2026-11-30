import type { Request, Response, NextFunction } from "express";
import { verifyToken, type JwtPayload } from "../lib/auth.js";
import { extractToken } from "../lib/cookies.js";
import { HttpError } from "../lib/errors.js";

export type AuthedRequest = Request & { user?: JwtPayload };

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = verifyToken(token);
    } catch {
      /* ignore invalid token for optional auth */
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    return next(new HttpError(401, "Authentication required"));
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(new HttpError(401, "Invalid or expired token"));
  }
}

export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction) {
  requireAuth(req, _res, (err) => {
    if (err) return next(err);
    if (req.user?.role !== "admin") {
      return next(new HttpError(403, "Admin access required"));
    }
    next();
  });
}
