import { Router, type Request } from 'express';
import type { IUser } from '@twiggy/models';
import {
  addToCart, cancelOrder, clearCart, getCart, getMenu, listOrders, pastOrderFavourites,
  placeOrder, previewOrder, searchRestaurants, trackOrder, updateCartItem,
} from '@twiggy/lib';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  addToCartSchema, loginSchema, placeOrderSchema, profileSchema, searchQuerySchema, signupSchema, updateCartSchema,
} from '../schemas/index.js';
import { login, publicUser, signup, updateProfile } from '../services/auth.service.js';

const router: Router = Router();
const me = (req: Request) => req.user as IUser;

// Auth
router.post('/auth/signup', validateBody(signupSchema), async (req, res) => { res.status(201).json(await signup(req.body)); });
router.post('/auth/login', validateBody(loginSchema), async (req, res) => { res.json(await login(req.body)); });
router.get('/auth/me', requireAuth, async (req, res) => { res.json({ user: publicUser(me(req)) }); });
router.patch('/profile', requireAuth, validateBody(profileSchema), async (req, res) => {
  res.json({ user: await updateProfile(me(req)._id, req.body) });
});
router.get('/profile/favourites', requireAuth, async (req, res) => { res.json({ favourites: await pastOrderFavourites(me(req)) }); });

// Restaurants
router.get('/restaurants', requireAuth, async (req, res) => {
  const { q, query, ...rest } = searchQuerySchema.parse(req.query);
  res.json({ restaurants: await searchRestaurants(me(req), { ...rest, query: query ?? q }) });
});
router.get('/restaurants/:id/menu', requireAuth, async (req, res) => { res.json(await getMenu(me(req), String(req.params.id))); });

// Cart
router.get('/cart', requireAuth, async (req, res) => { res.json(await getCart(me(req))); });
router.post('/cart', requireAuth, validateBody(addToCartSchema), async (req, res) => { res.json(await addToCart(me(req), req.body)); });
router.patch('/cart', requireAuth, validateBody(updateCartSchema), async (req, res) => { res.json(await updateCartItem(me(req), req.body)); });
router.delete('/cart', requireAuth, async (req, res) => { res.json(await clearCart(me(req))); });

// Orders
router.post('/orders/preview', requireAuth, async (req, res) => { res.json(await previewOrder(me(req))); });
router.post('/orders', requireAuth, validateBody(placeOrderSchema), async (req, res) => { res.status(201).json(await placeOrder(me(req), req.body)); });
router.get('/orders', requireAuth, async (req, res) => { res.json({ orders: await listOrders(me(req)) }); });
router.get('/orders/:id', requireAuth, async (req, res) => { res.json(await trackOrder(me(req), String(req.params.id))); });
router.post('/orders/:id/cancel', requireAuth, async (req, res) => { res.json(await cancelOrder(me(req), String(req.params.id))); });

export default router;
