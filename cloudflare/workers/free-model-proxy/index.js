export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return new Response("Invalid JSON", { status: 400 });
    }

    if (!body.prompt) {
      return new Response("Missing 'prompt' in request body", { status: 400 });
    }

    const modelEndpoint = env.MODEL_ENDPOINT;
    if (!modelEndpoint) {
      return new Response("Model endpoint not configured", { status: 500 });
    }

    const apiKey = env.FREE_MODEL_API_KEY;
    if (!apiKey) {
      return new Response("API key not configured", { status: 500 });
    }

    const modelResponse = await fetch(modelEndpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!modelResponse.ok) {
      const errorText = await modelResponse.text();
      return new Response(`Model error: ${errorText}`, { status: 502 });
    }

    const data = await modelResponse.json();

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  },
};