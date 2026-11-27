import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const hazardSchema = z.object({
  category: z.enum(["accident", "flood", "security"]),
  landmark: z.string().trim().min(1).max(200),
  detail: z.string().trim().max(1000),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  language: z.enum(["en", "sw"]).default("sw"),
});

export type HazardInput = z.input<typeof hazardSchema>;

/** Per-category responder webhook; falls back to the shared dispatch webhook. */
const routeEnv = {
  accident: "HAZARD_WEBHOOK_ACCIDENT",
  flood: "HAZARD_WEBHOOK_FLOOD",
  security: "HAZARD_WEBHOOK_SECURITY",
} as const;

export const reportHazard = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => hazardSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const url = process.env[routeEnv[data.category]] || process.env["DISPATCH_WEBHOOK_URL"];
    const token = process.env["DISPATCH_WEBHOOK_TOKEN"];
    let forwardStatus: string | null = null;
    if (url) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ source: "tanzania-sos", type: "hazard", hazard: data, map: `https://maps.google.com/?q=${data.lat},${data.lng}` }),
        });
        forwardStatus = res.ok ? `ok:${res.status}` : `error:${res.status}`;
      } catch {
        forwardStatus = "error:network";
      }
    }
    const { data: row, error } = await supabaseAdmin
      .from("hazard_reports")
      .insert({
        ...data,
        status: forwardStatus?.startsWith("ok") ? "forwarded" : "received",
        forwarded_to: url ? new URL(url).host : null,
        forward_status: forwardStatus,
      })
      .select("id, status")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id, status: row.status, forwarded: !!forwardStatus?.startsWith("ok") };
  });
