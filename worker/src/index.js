export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://nexobox.win";
    const corsOrigin = origin === allowedOrigin ? allowedOrigin : allowedOrigin;

    const corsHeaders = {
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          ...corsHeaders
        }
      });

    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        ok: true,
        service: "nexobox-license-api",
        polarBase: env.POLAR_API_BASE
      });
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ valid: false, error: "Invalid JSON body" }, 400);
    }

    const key = typeof payload.key === "string" ? payload.key.trim() : "";
    if (!key) {
      return json({ valid: false, error: "License key is required" }, 400);
    }

    const polarBase = (env.POLAR_API_BASE || "https://sandbox-api.polar.sh").replace(/\/$/, "");
    const orgId = env.POLAR_ORGANIZATION_ID;

    try {
      // 1. ACTIVAR LICENCIA
      if (url.pathname === "/activate") {
        const label = typeof payload.label === "string" && payload.label.trim()
          ? payload.label.trim().slice(0, 64)
          : "NexoBox Web";

        const actRes = await fetch(`${polarBase}/v1/customer-portal/license-keys/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key,
            organization_id: orgId,
            label
          })
        });

        const actData = await actRes.json().catch(() => ({}));

        if (actRes.ok && actData?.id) {
