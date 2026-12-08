# Free Model Proxy Worker

This Cloudflare Worker proxies HTTP POST requests to a free AI model endpoint using the API key you provided.

## Configuration

- **FREE_MODEL_API_KEY** (secret): `YOUR_API_KEY_HERE` (set via Cloudflare Worker secret)
- **MODEL_ENDPOINT** (environment variable): The full URL of the model's inference endpoint, e.g. `https://api.free-model.com/v1/completions`.

## Deployment

1. Add the secret `FREE_MODEL_API_KEY` with the value above in your Cloudflare Worker settings.
2. Set the environment variable `MODEL_ENDPOINT` to the model's endpoint URL.
3. Deploy the worker (e.g., `wrangler publish`).

## Usage

Send a POST request to the worker's URL with a JSON body:

```json
{
  "prompt": "Your prompt here"
}
```

The worker will forward the request to the model and return the response directly.