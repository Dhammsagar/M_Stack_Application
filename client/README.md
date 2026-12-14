# JobTrack: client

React 19 + Vite frontend for JobTrack. See the [root README](../README.md) for full setup.

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api to http://localhost:5000
npm run lint     # oxlint
npm run build    # production build in dist/
```

`VITE_API_URL` (see `.env.example`) sets the API base URL. It defaults to `/api`, which the Vite dev server proxies to the Express API.
