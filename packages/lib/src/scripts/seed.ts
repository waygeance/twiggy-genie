import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Dish, Restaurant } from '@twiggy/models';
import { connectDB, disconnectDB } from '../core.js';

const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../data/twiggy_genie_v1');

async function main() {
  await connectDB();
  const restaurants = JSON.parse(await readFile(resolve(dataDir, 'restaurants.json'), 'utf8')) as any[];
  const dishes = JSON.parse(await readFile(resolve(dataDir, 'dishes.json'), 'utf8')) as any[];
  await Restaurant.bulkWrite(restaurants.map((r) => ({
    replaceOne: {
      filter: { _id: r.id },
      upsert: true,
      replacement: {
        _id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, description: r.description ?? '',
        lat: r.lat, lng: r.lng, rating: r.rating, openHours: r.open_hours, isOpen: !!r.is_open, priceBand: r.price_band,
      },
    },
  })));
  for (let i = 0; i < dishes.length; i += 500) {
    await Dish.bulkWrite(dishes.slice(i, i + 500).map((d) => ({
      replaceOne: {
        filter: { _id: d.id },
        upsert: true,
        replacement: {
          _id: d.id, restaurantId: d.restaurant_id, name: d.name, vegType: d.veg_type, jainFriendly: !!d.jain_friendly,
          spiceLevel: d.spice_level, allergens: (d.allergens ?? []).map((a: string) => a.toLowerCase().trim()),
          price: d.price, prepMinutes: d.prep_minutes, rating: d.rating,
        },
      },
    })));
  }
  await Promise.all([Restaurant.syncIndexes(), Dish.syncIndexes()]);
  const [rc, dc] = await Promise.all([Restaurant.countDocuments(), Dish.countDocuments()]);
  console.log(`Seeded restaurants=${rc} dishes=${dc}`);
  await disconnectDB();
}

main().catch(async (e) => { console.error(e); await disconnectDB().catch(() => {}); process.exit(1); });
