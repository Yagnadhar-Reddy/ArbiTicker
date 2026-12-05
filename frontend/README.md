# ArbiTicker — Frontend

React + TypeScript + Vite UI for **The Rational Decision Engine**.

## Development

```bash
npm install
npm run dev
```

Runs at `http://localhost:5173` by default and connects to the FastAPI backend at `http://localhost:8000`.

## Production Build

```bash
npm run build
npm run preview
```

## Environment Variables

To point the frontend at a different backend URL, create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```
