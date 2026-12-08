import { Router } from "express";
import type { Response } from "express";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { hashPassword, verifyPassword, signToken } from "../lib/auth.js";
import { HttpError, sendError } from "../lib/errors.js";
import { toApi } from "../lib/serialize.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { setAuthCookie, clearAuthCookie } from "../lib/cookies.js";
import { createPasswordResetToken, redeemPasswordResetToken } from "../lib/passwordReset.js";
import { sendMail } from "../lib/mailer.js";
import { welcomeEmail, passwordResetEmail } from "../lib/emailTemplates.js";
import { loginRateLimiter, registerRateLimiter, forgotPasswordRateLimiter, forgotPasswordAccountRateLimiter, resetPasswordRateLimiter } from "../lib/rateLimit.js";
import { verifyTurnstileToken, getClientIp } from "../lib/turnstile.js";

const router = Router();

function normEmail(email: string) {
  return email.trim().toLowerCase();
}

export function normPhone(raw: string): string {
  let s = String(raw || "").trim().replace(/[\s\-()]/g, "");
  if (s.startsWith("+98")) s = "0" + s.slice(3);
  if (s.startsWith("98") && s.length >= 12) s = "0" + s.slice(2);
  s = s.replace(/\D/g, "");
  return s;
}

function isEmail(s: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || "").trim());
}

async function issueAuth(
  user: { id: string; email: string | null; role: string },
  res?: Response,
) {
  const token = signToken({
    sub: user.id,
    email: user.email || "",
    role: user.role,
  });
  // Next.js-native session: httpOnly cookie so Middleware can guard routes
  // without relying on client React state / localStorage races.
  if (res) setAuthCookie(res, token);
  return { user: toApi(user), token };
}

/** Registration rate limiter — applied before the handler */
router.post("/register", registerRateLimiter, async (req, res) => {
  try {
    const body = z
      .object({
        email: z.string().optional(),
        phone: z.string().optional(),
        password: z.string().min(6),
        full_name: z.string().optional(),
        "cf-turnstile-response": z.string().optional(),
      })
      .parse(req.body);

    // Verify Turnstile token if configured
    const turnstileToken = body["cf-turnstile-response"];
    if (process.env.TURNSTILE_SECRET) {
      if (!turnstileToken) {
        throw new HttpError(403, "اعتبارسنجی امنیتی الزامی است");
      }
      try {
        await verifyTurnstileToken(turnstileToken, {
          expectedAction: "register",
          remoteip: getClientIp(req),
        });
      } catch {
        throw new HttpError(403, "اعتبارسنجی امنیتی ناموفق بود");
      }
    }

    const emailRaw = body.email?.trim() || "";
    const phoneRaw = body.phone?.trim() || "";
    if (!emailRaw && !phoneRaw) {
      throw new HttpError(400, "ایمیل یا شماره موبایل الزامی است");
    }

    let email: string | null = null;
    let phone: string | null = null;

    if (emailRaw) {
      if (!isEmail(emailRaw)) throw new HttpError(400, "ایمیل نامعتبر است");
      email = normEmail(emailRaw);
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) throw new HttpError(409, "این ایمیل قبلاً ثبت شده است");
    }
    if (phoneRaw) {
      phone = normPhone(phoneRaw);
      if (!/^09\d{9}$/.test(phone)) {
        throw new HttpError(400, "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود");
      }
      const existing = await prisma.user.findUnique({ where: { phone } });
      if (existing) throw new HttpError(409, "این شماره قبلاً ثبت شده است");
    }

    const user = await prisma.user.create({
      data: {
        email,
        phone,
        passwordHash: await hashPassword(body.password),
        fullName: body.full_name || null,
        role: "user",
      },
    });

    // Send welcome email (non-blocking — failure must not block registration)
    if (email) {
      const { text, html } = welcomeEmail(email, user.fullName || undefined);
      sendMail({ to: email, subject: "خوش آمدید به پرده آنتیک — Welcome to Antic Curtain", text, html }).catch(() => {});
    }

    res.status(201).json(await issueAuth(user, res));
  } catch (err) {
    sendError(res, err instanceof z.ZodError ? new HttpError(400, err.message) : err);
  }
});

/** Login rate limiter — only counts failed attempts */
router.post("/login", loginRateLimiter, async (req, res) => {
  try {
    const body = z
      .object({
        email: z.string().optional(),
        phone: z.string().optional(),
        identifier: z.string().optional(),
        password: z.string().min(1),
        "cf-turnstile-response": z.string().optional(),
      })
      .parse(req.body);

    // Verify Turnstile token if configured
    const turnstileToken = body["cf-turnstile-response"];
    if (process.env.TURNSTILE_SECRET) {
      if (!turnstileToken) {
        throw new HttpError(403, "اعتبارسنجی امنیتی الزامی است");
      }
      try {
        await verifyTurnstileToken(turnstileToken, {
          expectedAction: "login",
          remoteip: getClientIp(req),
        });
      } catch {
        throw new HttpError(403, "اعتبارسنجی امنیتی ناموفق بود");
      }
    }

    const idRaw = (body.identifier || body.email || body.phone || "").trim();
    if (!idRaw) throw new HttpError(400, "ایمیل یا شماره موبایل را وارد کنید");

    let user = null as Awaited<ReturnType<typeof prisma.user.findFirst>>;

    if (isEmail(idRaw) || body.email) {
      const email = normEmail(body.email || idRaw);
      user = await prisma.user.findUnique({ where: { email } });
    } else {
      const phone = normPhone(body.phone || idRaw);
      user = await prisma.user.findUnique({ where: { phone } });
    }

    if (!user || !user.passwordHash || !(await verifyPassword(body.password, user.passwordHash))) {
      throw new HttpError(401, "اطلاعات ورود نادرست است");
    }
    res.json(await issueAuth(user, res));
  } catch (err) {
    sendError(res, err instanceof z.ZodError ? new HttpError(400, err.message) : err);
  }
});

router.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!user) throw new HttpError(401, "User not found");
    res.json(toApi(user));
  } catch (err) {
    sendError(res, err);
  }
});

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

/**
 * POST /api/auth/forgot-password
 *
 * Always answers 200 with the same body so the endpoint cannot be used to
 * enumerate which email addresses have accounts. The reset link is emailed.
 * Rate limited by both IP (3/hour) and account (1/15min) for defense in depth.
 */
router.post("/forgot-password", forgotPasswordRateLimiter, forgotPasswordAccountRateLimiter, async (req, res) => {
  try {
    const body = z.object({ email: z.string().min(1) }).parse(req.body);
    const email = normEmail(body.email);

    let token: string | null = null;
    try {
      token = await createPasswordResetToken(email);
    } catch (err) {
      console.error("Failed to create password reset token:", err);
    }

    if (token) {
      const link = `${frontendBase()}/reset-password?token=${encodeURIComponent(token)}`;
      const { text, html } = passwordResetEmail(email, link);
      try {
        await sendMail({ to: email, subject: "بازیابی رمز عبور — پرده آنتیک", text, html });
      } catch (err) {
        console.error("Failed to send password reset email:", err);
      }
    }

    res.json({ ok: true, message: "اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی ارسال شد." });
  } catch (err) {
    sendError(res, err instanceof z.ZodError ? new HttpError(400, err.message) : err);
  }
});

/**
 * POST /api/auth/reset-password
 *
 * Redeems a single-use reset token and sets the new password.
 */
router.post("/reset-password", resetPasswordRateLimiter, async (req, res) => {
  try {
    const body = z
      .object({
        token: z.string().min(1),
        newPassword: z.string().min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد"),
      })
      .parse(req.body);

    const ok = await redeemPasswordResetToken(body.token, body.newPassword);
    if (!ok) {
      throw new HttpError(400, "لینک بازیابی نامعتبر یا منقضی شده است");
    }

    res.json({ ok: true, message: "رمز عبور با موفقیت تغییر کرد." });
  } catch (err) {
    sendError(res, err instanceof z.ZodError ? new HttpError(400, err.message) : err);
  }
});

function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function frontendBase() {
  return (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || "http://localhost:3000").replace(
    /\/$/,
    ""
  );
}

function apiPublicBase(req: { protocol: string; get: (h: string) => string | undefined }) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, "");
  const host = req.get("host") || "localhost:3001";
  const proto = req.get("x-forwarded-proto") || req.protocol || "http";
  return `${proto}://${host}`;
}

const OAUTH_STATE_COOKIE = "antic_google_oauth_state";
const OAUTH_STATE_MAX_AGE_SEC = 10 * 60;

function safeReturnPath(value: unknown): string {
  const candidate = typeof value === "string" && value.length <= 2048 ? value : "/";
  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.startsWith("/\\") || candidate.includes("\\")) {
    return "/";
  }
  try {
    const parsed = new URL(candidate, frontendBase());
    return parsed.origin === new URL(frontendBase()).origin ? `${parsed.pathname}${parsed.search}${parsed.hash}` : "/";
  } catch {
    return "/";
  }
}

function setOAuthStateCookie(res: Response, state: string, maxAge = OAUTH_STATE_MAX_AGE_SEC) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.append(
    "Set-Cookie",
    `${OAUTH_STATE_COOKIE}=${encodeURIComponent(state)}; Path=/api/auth/google; SameSite=Lax; HttpOnly${secure}; Max-Age=${maxAge}`,
  );
}

function readCookie(req: { headers: { cookie?: string } }, name: string): string | null {
  for (const part of (req.headers.cookie || "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function clearOAuthStateCookie(res: Response) {
  setOAuthStateCookie(res, "", 0);
}

router.get("/google", (req, res) => {
  try {
    if (!googleConfigured()) {
      const dest = `${frontendBase()}/login?error=${encodeURIComponent("ورود با گوگل پیکربندی نشده است")}`;
      return res.redirect(dest);
    }
    const returnTo = safeReturnPath(req.query.returnTo);
    const state = randomBytes(32).toString("base64url");
    setOAuthStateCookie(res, `${state}.${Buffer.from(returnTo, "utf8").toString("base64url")}`);
    const redirectUri = `${apiPublicBase(req)}/api/auth/google/callback`;
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      access_type: "online",
      prompt: "select_account",
      state,
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  } catch (err) {
    sendError(res, err);
  }
});

router.get("/google/callback", async (req, res) => {
  try {
    if (!googleConfigured()) {
      return res.redirect(`${frontendBase()}/login?error=google_not_configured`);
    }
    const code = String(req.query.code || "");
    if (!code) throw new HttpError(400, "کد گوگل دریافت نشد");

    const state = String(req.query.state || "");
    const storedState = readCookie(req, OAUTH_STATE_COOKIE);
    const [expectedState, encodedReturnTo] = (storedState || "").split(".");
    if (!expectedState || !state || expectedState.length !== state.length || !timingSafeEqual(Buffer.from(expectedState), Buffer.from(state))) {
      clearOAuthStateCookie(res);
      throw new HttpError(400, "درخواست ورود گوگل نامعتبر یا منقضی شده است");
    }
    const returnTo = safeReturnPath(Buffer.from(encodedReturnTo || "", "base64url").toString("utf8"));
    clearOAuthStateCookie(res);

    const redirectUri = `${apiPublicBase(req)}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) throw new HttpError(401, "تأیید گوگل ناموفق بود");
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenJson.access_token;
    if (!accessToken) throw new HttpError(401, "توکن گوگل دریافت نشد");

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!profileRes.ok) throw new HttpError(401, "پروفایل گوگل خوانده نشد");
    const profile = (await profileRes.json()) as { id?: string; email?: string; name?: string };
    if (!profile.id) throw new HttpError(401, "شناسه گوگل نامعتبر است");

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { googleId: profile.id },
          ...(profile.email ? [{ email: normEmail(profile.email) }] : []),
        ],
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          googleId: profile.id,
          email: profile.email ? normEmail(profile.email) : null,
          fullName: profile.name || null,
          passwordHash: null,
          role: "user",
        },
      });
    } else if (!user.googleId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { googleId: profile.id },
      });
    }

    await issueAuth(user, res);
    const destPath = user.role === "admin" ? "/admin" : returnTo;
    const url = new URL(destPath, frontendBase() + "/");
    res.redirect(url.toString());
  } catch (err) {
    const msg = err instanceof Error ? err.message : "خطای گوگل";
    res.redirect(`${frontendBase()}/login?error=${encodeURIComponent(msg)}`);
  }
});

export default router;
