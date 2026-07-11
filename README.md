# Fourfold

Anonymous multiplayer tic-tac-toe on a 5×5 board. Connect four marks in a row to win.

## Local development

```bash
npm install
npm run dev
```

## Deploy

Import this repository into Vercel. The project is configured as a standard Next.js application and requires no environment variables for the zero-configuration demo.

Room state is stored in the running server process. For reliable rooms across multiple production instances, replace the in-memory map in `app/api/rooms/route.ts` with Vercel KV, Upstash Redis, or another shared database.
