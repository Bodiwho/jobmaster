# JobMaster

JobMaster is a modular, mobile-first job tracker that can aggregate job postings from multiple company APIs while keeping one clean UI.

## Current setup

- `index.html`: app shell and semantic layout
- `styles.css`: responsive UI styling
- `js/store.js`: shared app state, filters, persistence, and provider sync flow
- `js/providers/`: one module per company/provider
- `js/ui/render.js`: DOM rendering only

## Local testing note

For the Dow Jones provider, open the app through a local web server using the hostname
`localhost`, for example `http://localhost:5500`.
Direct `file:///` pages do not work, and `127.0.0.1` or LAN IPs such as `192.168.x.x` are rejected with `Mismatched origin`.

## Normalized job shape

Every provider should normalize into this shape:

```js
{
  id,
  providerId,
  providerName,
  company,
  title,
  link,
  location,
  category,
  postedAt,
  summary,
  tags,
  sourceType,
  raw
}
```

## Adding another provider later

1. Create a new file in `js/providers/`.
2. Fetch the provider-specific API there.
3. Normalize the provider's response into the shared job shape.
4. Export the provider and register it in `js/providers/index.js`.

The UI should not need structural changes when new providers are added.
