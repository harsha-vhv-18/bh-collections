
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const OTP_EXPIRY_MINUTES = 5;

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizePhone(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function validPhone(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}

function generateOtp(): string {
  const values = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / 900000) * 900000;

  do {
    crypto.getRandomValues(values);
  } while (values[0] >= limit);

  return String(100000 + (values[0] % 900000));
}

async function hmacHash(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export default {
  fetch: withSupabase(
    { auth: ["publishable", "secret"] },
    async (req, ctx) => {
      if (req.method !== "POST") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }

      try {
        const body = await req.json();

        const name = typeof body.name === "string" ? body.name.trim() : "";
        const email = normalizeEmail(body.email);
        const phone = normalizePhone(body.phone);

        if (
          !name || name.length > 120 ||
          !validEmail(email) ||
          !validPhone(phone)
        ) {
          return Response.json(
            { error: "Please provide valid name, email and international phone number." },
            { status: 400 },
          );
        }

        const hashSecret = Deno.env.get("OTP_HASH_SECRET");

        if (!hashSecret || hashSecret.length < 32) {
          return Response.json(
            { error: "OTP security configuration is missing." },
            { status: 500 },
          );
        }

        // Rate-limit both the email address and phone number.
        const emailLimitHash = await hmacHash(
          hashSecret,
          `email:${email}`,
        );

        const phoneLimitHash = await hmacHash(
          hashSecret,
          `phone:${phone}`,
        );

        const emailLimit = await ctx.supabaseAdmin.rpc(
          "check_customer_otp_rate_limit",
          { p_identifier_hash: emailLimitHash },
        );

        if (emailLimit.error) throw emailLimit.error;

        if (emailLimit.data !== true) {
          return Response.json(
            { error: "Too many OTP requests. Please try again later." },
            { status: 429 },
          );
        }

        const phoneLimit = await ctx.supabaseAdmin.rpc(
          "check_customer_otp_rate_limit",
          { p_identifier_hash: phoneLimitHash },
        );

        if (phoneLimit.error) throw phoneLimit.error;

        if (phoneLimit.data !== true) {
          return Response.json(
            { error: "Too many OTP requests. Please try again later." },
            { status: 429 },
          );
        }

        const otp = generateOtp();
        const otpHash = await hmacHash(hashSecret, otp);

        const expiresAt = new Date(
          Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000,
        ).toISOString();

        const { data: challengeId, error } =
          await ctx.supabaseAdmin.rpc(
            "create_customer_otp_challenge",
            {
              p_name: name,
              p_email: email,
              p_phone: phone,
              p_otp_hash: otpHash,
              p_expires_at: expiresAt,
            },
          );

        if (error) throw error;

        // Delivery is deliberately not enabled yet.
        // Never return or log the OTP.
        return Response.json(
          {
            message: "Backend challenge created. OTP delivery is not configured yet.",
            challenge_id: challengeId,
            delivery_ready: false,
          },
          { status: 202 },
        );
      } catch (error) {
        console.error("Customer OTP request failed:", error);

        return Response.json(
          { error: "Unable to process the OTP request." },
          { status: 500 },
        );
      }
    },
  ),
};
