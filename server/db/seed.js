// Seeds demo data: admin + demo customer, categories, brands, vehicles, products, fitment, coupons
import bcrypt from 'bcrypt';
import { pool } from '../src/config/db.js';

const slugify = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// Placeholder images 
const img = (label) => `https://placehold.co/800x800/e8f5ec/15803d?text=${encodeURIComponent(label)}`;

const categories = [
  'Brakes', 'Batteries', 'Tires & Wheels', 'Engine Parts',
  'Lights', 'Filters & Oils', 'Electronics', 'Tools & Accessories',
];

const brands = ['Bosch', 'Exide', 'MRF', 'Castrol', 'Philips', 'Denso', 'Mahle', 'Gearoom Basics'];

const vehicles = [
  ['Maruti Suzuki', 'Swift', [2018, 2019, 2020, 2021, 2022]],
  ['Maruti Suzuki', 'Baleno', [2019, 2020, 2021, 2022]],
  ['Hyundai', 'i20', [2018, 2019, 2020, 2021, 2022]],
  ['Hyundai', 'Creta', [2019, 2020, 2021, 2022]],
  ['Tata', 'Nexon', [2019, 2020, 2021, 2022, 2023]],
  ['Honda', 'City', [2018, 2019, 2020, 2021]],
  ['Toyota', 'Innova Crysta', [2018, 2019, 2020, 2021]],
  ['Mahindra', 'Thar', [2020, 2021, 2022, 2023]],
];

// [name, sku, category, brand, price, mrp, stock, description, specs, fits (array of "Make Model" or "ALL")]
const products = [
  ['Front Brake Pad Set', 'BR-001', 'Brakes', 'Bosch', 1899, 2399, 40, 'Low-dust ceramic brake pads for smooth, quiet stopping.', { position: 'Front', material: 'Ceramic', pieces: 4 }, ['Maruti Suzuki Swift', 'Maruti Suzuki Baleno', 'Hyundai i20']],
  ['Rear Brake Shoe Set', 'BR-002', 'Brakes', 'Bosch', 1299, 1599, 35, 'Durable rear brake shoes with high friction lining.', { position: 'Rear', material: 'Semi-metallic' }, ['Maruti Suzuki Swift', 'Maruti Suzuki Baleno']],
  ['Ventilated Brake Disc (Pair)', 'BR-003', 'Brakes', 'Mahle', 3499, 4299, 18, 'Ventilated front discs for better heat dissipation.', { position: 'Front', diameter: '262 mm' }, ['Hyundai Creta', 'Honda City']],
  ['12V 45Ah Car Battery', 'BT-001', 'Batteries', 'Exide', 5499, 6299, 25, 'Maintenance-free battery with 48-month warranty.', { voltage: '12V', capacity: '45Ah', warranty: '48 months' }, ['Maruti Suzuki Swift', 'Maruti Suzuki Baleno', 'Hyundai i20']],
  ['12V 65Ah Car Battery', 'BT-002', 'Batteries', 'Exide', 7999, 8999, 15, 'High-capacity battery for SUVs and MUVs.', { voltage: '12V', capacity: '65Ah', warranty: '48 months' }, ['Toyota Innova Crysta', 'Mahindra Thar', 'Hyundai Creta']],
  ['All-Season Tyre 185/65 R15', 'TY-001', 'Tires & Wheels', 'MRF', 4299, 4799, 30, 'Tubeless all-season tyre with long tread life.', { size: '185/65 R15', type: 'Tubeless' }, ['Honda City', 'Hyundai i20']],
  ['SUV Tyre 215/60 R17', 'TY-002', 'Tires & Wheels', 'MRF', 6899, 7599, 20, 'Strong grip on highways and rough roads.', { size: '215/60 R17', type: 'Tubeless' }, ['Hyundai Creta', 'Tata Nexon']],
  ['Iridium Spark Plug (Set of 4)', 'EN-001', 'Engine Parts', 'Denso', 1599, 1999, 60, 'Long-life iridium plugs for better mileage and starting.', { pieces: 4, type: 'Iridium' }, ['Maruti Suzuki Swift', 'Maruti Suzuki Baleno', 'Honda City']],
  ['Timing Belt Kit', 'EN-002', 'Engine Parts', 'Mahle', 2899, 3399, 12, 'Complete timing belt kit with tensioner.', { includes: 'Belt, tensioner, idler' }, ['Hyundai i20', 'Honda City']],
  ['LED Headlight Bulb (Pair) H4', 'LT-001', 'Lights', 'Philips', 2199, 2799, 50, '6000K white LED bulbs, plug-and-play fitting.', { type: 'LED', socket: 'H4', color: '6000K' }, ['Maruti Suzuki Swift', 'Maruti Suzuki Baleno', 'Hyundai i20', 'Mahindra Thar']],
  ['Fog Lamp Set', 'LT-002', 'Lights', 'Philips', 1799, 2199, 22, 'Bright yellow-beam fog lamps for low visibility.', { type: 'Halogen', color: 'Yellow' }, ['Tata Nexon', 'Hyundai Creta']],
  ['Engine Oil Filter', 'FL-001', 'Filters & Oils', 'Mahle', 349, 449, 120, 'Spin-on oil filter with anti-drain valve.', { type: 'Spin-on' }, ['Maruti Suzuki Swift', 'Maruti Suzuki Baleno', 'Hyundai i20', 'Honda City']],
  ['Cabin Air Filter', 'FL-002', 'Filters & Oils', 'Bosch', 499, 649, 80, 'Activated-carbon cabin filter removes dust and odour.', { type: 'Carbon' }, ['Hyundai Creta', 'Tata Nexon', 'Toyota Innova Crysta']],
  ['Synthetic Engine Oil 5W-30 (3.5L)', 'FL-003', 'Filters & Oils', 'Castrol', 2599, 2999, 70, 'Fully synthetic oil for petrol engines.', { grade: '5W-30', volume: '3.5 L', type: 'Fully synthetic' }, ['ALL']],
  ['Dash Camera 1080p', 'EL-001', 'Electronics', 'Gearoom Basics', 3299, 4499, 28, 'Full-HD dash cam with night vision and loop recording.', { resolution: '1080p', storage: 'microSD up to 128GB' }, ['ALL']],
  ['Portable Jump Starter 12V', 'EL-002', 'Electronics', 'Gearoom Basics', 4599, 5499, 16, 'Compact jump starter with built-in torch and USB output.', { capacity: '12000 mAh' }, ['ALL']],
  ['65-Piece Tool Kit', 'TL-001', 'Tools & Accessories', 'Gearoom Basics', 2499, 3199, 33, 'Socket and spanner set in a sturdy carry case.', { pieces: 65 }, ['ALL']],
  ['Wiper Blade Set (Pair)', 'TL-002', 'Tools & Accessories', 'Bosch', 799, 999, 90, 'Streak-free aerodynamic wiper blades.', { length: '22 + 16 inch' }, ['Maruti Suzuki Swift', 'Hyundai i20', 'Honda City']],
  ['Waterproof Car Cover', 'TL-003', 'Tools & Accessories', 'Gearoom Basics', 1199, 1599, 45, 'UV and rain-resistant cover with elastic hem.', { material: 'Polyester' }, ['ALL']],
];

const coupons = [
  ['WELCOME10', 'percent', 10, 999, 500],
  ['FLAT200', 'flat', 200, 1999, null],
];

async function main() {
  console.log('Seeding database...');
  const client = await pool.connect();
  console.log('Connected to the database.');
  try {
    await client.query('BEGIN');

    // wipe (order matters little because of CASCADE)
    await client.query(
      `TRUNCATE users, categories, brands, products, vehicles, coupons RESTART IDENTITY CASCADE`
    );

    // users
    const adminHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@123', 10);
    const demoHash = await bcrypt.hash(process.env.DEMO_PASSWORD || 'Demo@123', 10);
    await client.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES
         ('Gearoom Admin', $1, $2, 'admin'),
         ('Demo Customer', $3, $4, 'customer')`,
      [process.env.ADMIN_EMAIL || 'admin@demo.com', adminHash, process.env.DEMO_EMAIL || 'demo@user.com', demoHash]
    );

    // categories & brands
    const catId = {};
    for (const name of categories) {
      const r = await client.query(
        'INSERT INTO categories (name, slug, image_url) VALUES ($1,$2,$3) RETURNING id',
        [name, slugify(name), img(name)]
      );
      catId[name] = r.rows[0].id;
    }
    const brandId = {};
    for (const name of brands) {
      const r = await client.query('INSERT INTO brands (name) VALUES ($1) RETURNING id', [name]);
      brandId[name] = r.rows[0].id;
    }

    // vehicles
    const vehicleIds = {}; // "Make Model" -> [ids]
    for (const [make, model, years] of vehicles) {
      for (const year of years) {
        const r = await client.query(
          'INSERT INTO vehicles (make, model, year) VALUES ($1,$2,$3) RETURNING id',
          [make, model, year]
        );
        (vehicleIds[`${make} ${model}`] ||= []).push(r.rows[0].id);
      }
    }
    const allVehicleIds = Object.values(vehicleIds).flat();

    // products, images, fitment
    for (const [i, p] of products.entries()) {
      const [name, sku, cat, brand, price, mrp, stock, description, specs, fits] = p;
      const r = await client.query(
        `INSERT INTO products (name, slug, sku, description, price, mrp, stock, category_id, brand_id, specs, is_featured)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [name, slugify(name), sku, description, price, mrp, stock, catId[cat], brandId[brand], JSON.stringify(specs), i % 4 === 0]
      );
      const pid = r.rows[0].id;

      await client.query('INSERT INTO product_images (product_id, url, position) VALUES ($1,$2,0)', [pid, img(name)]);

      const ids = fits.includes('ALL') ? allVehicleIds : fits.flatMap((f) => vehicleIds[f] || []);
      for (const vid of ids) {
        await client.query('INSERT INTO product_fitment (product_id, vehicle_id) VALUES ($1,$2)', [pid, vid]);
      }
    }

    // coupons
    for (const [code, type, value, minOrder, maxDiscount] of coupons) {
      await client.query(
        `INSERT INTO coupons (code, type, value, min_order, max_discount, expires_at)
         VALUES ($1,$2,$3,$4,$5, NOW() + INTERVAL '1 year')`,
        [code, type, value, minOrder, maxDiscount]
      );
    }

    await client.query('COMMIT');
    console.log(
      `Seeded: 2 users, ${categories.length} categories, ${brands.length} brands, ` +
        `${allVehicleIds.length} vehicles, ${products.length} products, ${coupons.length} coupons.`
    );
    console.log(`Admin: ${process.env.ADMIN_EMAIL || 'admin@demo.com'}  |  Demo: ${process.env.DEMO_EMAIL || 'demo@user.com'}`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
  }
}

main()
  .catch((err) => {
    console.error('Seed could not start:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());