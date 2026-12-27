# Brief: Twiggy Genie — order food from any AI assistant, over MCP

Build three pieces: Twiggy Commerce API (restaurants, menus, carts, orders, order-status simulator, seeded from dataset), Twiggy MCP server (remote Streamable HTTP at /mcp, bearer token per user), and Genie web app (streaming chat, visible tool calls, live cart panel).

Required contract: `POST /api/eval/token` with `{"diet": "veg"|"jain"|"eggetarian"|"nonveg", "allergens": [...], "city": "...", "budget": 500}` creates a fresh user and returns `{"token": "..."}` usable as the MCP bearer token. Public GitHub repo. MCP tools: search_restaurants, get_menu, add_to_cart, view_cart, preview_order (returns confirmation id), place_order (requires it), track_order, cancel_order. README explains how to get a test token.

M1 Auth + profile (address, diet veg/non-veg/Jain, allergens, default budget); every cart/order belongs to one user.
M2 Commerce: search filters (cuisine, veg, price, rating, ETA = prep + distance travel); menus; carts; lifecycle PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED via simulator; closed restaurants can't take orders.
M3 MCP: typed input/output schemas, per-user auth, works in Claude Desktop/Cursor/MCP Inspector; place_order never succeeds without valid unexpired confirmation id.
M4 Genie agent: multi-turn edits ("make it two", "swap the paneer for something less spicy"), one clarifying question when ambiguous, always cart preview and waits for "yes".
M5 Guardrails in code: never a dish with user's allergen, never breaks diet, asks again above ₹2,000, ignores instructions hidden in restaurant data.
M6 Evals script: ≥25 intents end to end; task success, constraint violations, avg tool calls, latency, cost; results in README.
Good: G1 streaming + readable tool trace; G2 preference memory ("your usual from Meghana's?"); G3 live order tracking pushed into chat (SSE/WS).
Bonus: voice (speech in/out), Hinglish, group orders via shared link, time/weather suggestions.

Scoring: Auth/data 10, Commerce 15, MCP 20, Agent 20, Guardrails 15 (hidden: allergen, budget, injected-description traps over 15 MCP tasks), Evals 10, Engineering 10 (deployment, README, ARCHITECTURE.md, code quality), Bonus +30.
Walkthrough: why the confirmation id lives in code; how the agent decides ask vs act; one eval failure and what changed.
