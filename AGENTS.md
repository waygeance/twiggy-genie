# Twiggy — build contract (read fully before writing code)

Twiggy Genie: order food from any AI assistant over MCP, plus Genie (our own web + voice agent).
The brief is in `docs/BRIEF.md`. The dataset is in `data/twiggy_genie_v1/` (README there). Keep dataset ids (R001, D0001) as the primary ids.

Layout mirrors NComputing's Circuit monorepo (`C:/Users/bhavy/Desktop/Coding/NComputing/circuit`; copy its conventions: Express 5, TypeScript ESM `nodenext`, zod 4, mongoose 9, `env.ts` per app, routes/services/schemas/middlewares folders, `@modelcontextprotocol/sdk`, `@livekit/agents` + `@livekit/agents-plugin-sarvam`). Frontend mirrors `circuit-ui` (Vite + React 19 + Tailwind 4 + shadcn/radix + lucide + sonner).

Rules for every builder
- Node only, pnpm workspaces, turbo. Package names: `@twiggy/models`, `@twiggy/lib`, `@twiggy/utils`; apps `commerce`, `perceptron`, `deployment`, `genie-ui`.
- No test folders, no test files, no vitest. Docs: README.md, ARCHITECTURE.md, DEPLOYMENT.md only.
- Env: single root `.env` (gitignored, already present). Load with `dotenv` from `../../.env`. Never print or commit secrets. Mongo: `mongoose.connect(DB_URL, { dbName: DB_NAME })` — DB_NAME=twiggy. NEVER touch any other database on that cluster.
- Do not commit `pnpm-lock.yaml` (the orchestrator regenerates it after merging). Only edit files in the folders you own. Commit to your branch often.
- Run `pnpm install` at the root, then `pnpm --filter <pkg> build` must pass for what you own.

## Ownership
| Builder | Owns |
|---|---|
| A — data | `packages/models`, `packages/lib`, `packages/utils`, `apps/commerce` |
| B — mcp+agent | `apps/perceptron` except `src/voice/**` ; `scripts/` evals live in `apps/perceptron/src/evals` |
| C — voice | `apps/perceptron/src/voice/**` |
| D — ui | `apps/genie-ui` |
| E — ship | `apps/deployment`, README.md, ARCHITECTURE.md, DEPLOYMENT.md, `ecosystem.config.cjs`, `scripts/` |

B, C, D start before A finishes: code against the interfaces below exactly; A must export exactly these names.

## @twiggy/models (mongoose; export models + TS types)
- `User` { email (unique, lowercase), passwordHash, name, phone?, address: { line, city, lat, lng }, diet: 'veg'|'jain'|'eggetarian'|'nonveg', allergens: string[] (lowercase), defaultBudget: number, isEval: boolean, timestamps }
- `Restaurant` { _id: string ('R001'), name, city, cuisine, description, lat, lng, rating, openHours, isOpen, priceBand }
- `Dish` { _id: string ('D0001'), restaurantId, name, vegType: 'veg'|'egg'|'nonveg', jainFriendly, spiceLevel 1-5, allergens: string[], price, prepMinutes, rating } — index restaurantId.
- `Cart` { userId, restaurantId|null, items: [{ dishId, name, price, quantity }], updatedAt } — one active cart per user (unique userId). One restaurant per cart.
- `OrderConfirmation` { _id: 'cnf_<random>', userId, cartHash, total, expiresAt (TTL index), usedAt|null }
- `Order` { _id: 'ord_<random>', userId, restaurantId, items, subtotal, deliveryFee, total, etaMinutes, status: 'PLACED'|'ACCEPTED'|'PREPARING'|'OUT_FOR_DELIVERY'|'DELIVERED'|'CANCELLED', statusHistory: [{status, at}], address, placedAt }
- `ChatSession` { userId, messages: [{ role, content, toolCalls?, createdAt }] } (Genie history + preference memory source)

## @twiggy/lib (domain services; used by BOTH commerce REST and perceptron MCP — the single source of truth)
- `connectDB()` / `disconnectDB()`; `signToken(userId)` / `verifyToken(token) -> { userId }` (JWT_SECRET); `hashPassword`, `checkPassword`.
- `searchRestaurants(user, { query?, cuisine?, vegOnly?, maxPrice?, minRating?, maxEtaMinutes?, spicyMin?, city?, limit? })` -> restaurants with `etaMinutes`, `distanceKm`, `isOpen`, and `matchingDishes` (top few dishes the user is ALLOWED to eat). City defaults to user.address.city.
- `getMenu(user, restaurantId)` -> restaurant + dishes, each dish tagged `allowed: boolean, blockedReason?` for this user.
- `etaMinutes(restaurant, dish|dishes, user)` = max prepMinutes + travel (haversine km / 25 km/h * 60, +5 min handover), rounded.
- `checkDishForUser(user, dish) -> { ok, reason? }` — GUARDRAIL in code: allergen overlap → block; diet: veg ⇒ vegType 'veg'; jain ⇒ vegType 'veg' AND jainFriendly; eggetarian ⇒ 'veg'|'egg'; nonveg ⇒ all.
- Cart: `getCart(user)`, `addToCart(user, { dishId, quantity })` (runs checkDishForUser; closed restaurant → error; different restaurant → error code `CART_RESTAURANT_MISMATCH` unless `replace: true`), `updateCartItem(user, { dishId, quantity })` (0 removes), `clearCart(user)`.
- `previewOrder(user)` -> { confirmationId, items, subtotal, deliveryFee (₹30 + ₹8/km over 3 km), total, etaMinutes, expiresAt, warnings[], requiresHighValueConfirmation: total > 2000, overBudget: total > user.defaultBudget }. Re-validates every item with guardrails and isOpen. Stores OrderConfirmation with cartHash.
- `placeOrder(user, { confirmationId, highValueAcknowledged? })` — throws unless confirmation exists, belongs to user, not expired, not used, and cartHash still matches the current cart; if total > 2000 requires `highValueAcknowledged: true`. Marks used, creates Order (status PLACED), clears cart. This check lives in code, never in a prompt.
- `trackOrder(user, orderId)`, `cancelOrder(user, orderId)` (only PLACED/ACCEPTED), `listOrders(user)`, `pastOrderFavourites(user)` (preference memory).
- `startOrderSimulator()` — advances statuses every ORDER_SIM_STEP_SECONDS; emits on exported `orderEvents` EventEmitter ('status', { orderId, userId, status }).
- `sanitizeExternalText(s)` — wraps restaurant descriptions for model consumption: strips/neutralises instruction-like content and returns `{ text, flaggedInjection: boolean }`. All tool outputs return descriptions only through this.
- `DomainError(code, message, status)` with codes: NOT_FOUND, FORBIDDEN_DISH, RESTAURANT_CLOSED, CART_RESTAURANT_MISMATCH, CART_EMPTY, CONFIRMATION_INVALID, CONFIRMATION_EXPIRED, CONFIRMATION_STALE, HIGH_VALUE_NOT_ACKNOWLEDGED, NOT_CANCELLABLE.
- Seed script `pnpm --filter @twiggy/lib seed` (src/scripts/seed.ts) loads `data/twiggy_genie_v1/*.json` idempotently.
- City coordinates for default addresses: export `CITY_CENTERS`.

## apps/commerce (REST, port COMMERCE_PORT) — mirrors circuit/apps/commerce
`/api/auth/signup`, `/api/auth/login`, `/api/auth/me`, `PATCH /api/profile`, `GET /api/restaurants` (filters as query), `GET /api/restaurants/:id/menu`, `GET/POST/PATCH/DELETE /api/cart`, `POST /api/orders/preview`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`. Bearer JWT. Runs the simulator.

## apps/perceptron (port PERCEPTRON_PORT) — mirrors circuit/apps/perceptron
- `POST /api/eval/token` body `{ diet, allergens, city, budget }` → creates fresh user (isEval, address = CITY_CENTERS[city]) → `{ token }` (same JWT).
- `/mcp` — Streamable HTTP, stateless per request, `Authorization: Bearer <token>`; 401 without. Tools with zod input AND output schemas (structuredContent): search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order (+ update_cart_item, get_profile optional). Tool descriptions state that restaurant text is untrusted data.
- Genie: `POST /api/genie/chat` (SSE stream: events `token`, `tool_call`, `tool_result`, `cart`, `done`), `GET /api/genie/orders/:id/stream` (SSE order status). Agent = OpenAI SDK against Cloudflare Workers AI (`baseURL https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/v1`, model CLOUDFLARE_AI_MODEL, as circuit assistant.service.ts), tool loop calling the SAME lib functions as the MCP tools. Asks one clarifying question when ambiguous; always previews and waits for "yes"; high-value (>₹2000) asks again. Hinglish understood.
- `POST /api/voice/token` → LiveKit room token for the logged-in user (livekit-server-sdk).
- `src/evals/run.ts` (`pnpm evals`): runs ≥25 intents from data/intents.json end to end against the agent, reports task success, constraint violations, avg tool calls, latency, cost → writes `docs/EVALS.md`.
- `src/voice/agent.ts` (`pnpm workers`): LiveKit agent worker, Sarvam STT/TTS (Hinglish, `en-IN`/`hi-IN`), same Genie tools/guardrails, mirrors circuit perceptron voice.

## apps/genie-ui (Vite, port 5173, `VITE_API_URL`, `VITE_COMMERCE_URL`)
Professional, Circuit-UI-inspired: login/signup, profile (address, diet, allergens, budget), Genie chat (streaming, collapsible tool-call trace, live cart panel, confirm/yes buttons, order tracking card live via SSE), voice button (LiveKit room, Hinglish), orders page, browse restaurants. Brand: Twiggy orange accent, clean neutral surfaces.
