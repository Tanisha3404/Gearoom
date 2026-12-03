-- Gearoom - Database schema (PostgreSQL / Supabase)

DROP TABLE IF EXISTS password_resets   CASCADE;
DROP TABLE IF EXISTS reviews           CASCADE;
DROP TABLE IF EXISTS payments          CASCADE;
DROP TABLE IF EXISTS order_items       CASCADE;
DROP TABLE IF EXISTS orders            CASCADE;
DROP TABLE IF EXISTS coupons           CASCADE;
DROP TABLE IF EXISTS wishlist          CASCADE;
DROP TABLE IF EXISTS cart_items        CASCADE;
DROP TABLE IF EXISTS carts             CASCADE;
DROP TABLE IF EXISTS user_vehicles     CASCADE;
DROP TABLE IF EXISTS product_fitment   CASCADE;
DROP TABLE IF EXISTS vehicles          CASCADE;
DROP TABLE IF EXISTS product_images    CASCADE;
DROP TABLE IF EXISTS products          CASCADE;
DROP TABLE IF EXISTS brands            CASCADE;
DROP TABLE IF EXISTS categories        CASCADE;
DROP TABLE IF EXISTS addresses         CASCADE;
DROP TABLE IF EXISTS users             CASCADE;

DROP SEQUENCE IF EXISTS invoice_seq;
DROP TYPE IF EXISTS user_role, order_status, payment_status, discount_type;

-- Enums
CREATE TYPE user_role      AS ENUM ('customer', 'admin');
CREATE TYPE order_status   AS ENUM ('placed', 'packed', 'shipped', 'delivered', 'cancelled', 'return_requested', 'returned');
CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded');
CREATE TYPE discount_type  AS ENUM ('percent', 'flat');

-- Users & addresses
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100)  NOT NULL,
  email         VARCHAR(255)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  role          user_role     NOT NULL DEFAULT 'customer',
  phone         VARCHAR(20),
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE addresses (
  id         SERIAL PRIMARY KEY,
  user_id    INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name  VARCHAR(100) NOT NULL,
  phone      VARCHAR(20)  NOT NULL,
  line1      VARCHAR(255) NOT NULL,
  line2      VARCHAR(255),
  city       VARCHAR(100) NOT NULL,
  state      VARCHAR(100) NOT NULL,
  pincode    VARCHAR(12)  NOT NULL,
  country    VARCHAR(100) NOT NULL DEFAULT 'India',
  is_default BOOLEAN      NOT NULL DEFAULT FALSE
);
CREATE INDEX idx_addresses_user ON addresses(user_id);

-- Catalog 
CREATE TABLE categories (
  id        SERIAL PRIMARY KEY,
  name      VARCHAR(100) NOT NULL,
  slug      VARCHAR(120) NOT NULL UNIQUE,
  parent_id INT REFERENCES categories(id) ON DELETE SET NULL,
  image_url TEXT
);

CREATE TABLE brands (
  id   SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE products (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(200)  NOT NULL,
  slug        VARCHAR(220)  NOT NULL UNIQUE,
  sku         VARCHAR(60)   NOT NULL UNIQUE,
  description TEXT,
  price       NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  mrp         NUMERIC(10,2) CHECK (mrp IS NULL OR mrp >= price),   
  stock       INT           NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category_id INT REFERENCES categories(id) ON DELETE SET NULL,
  brand_id    INT REFERENCES brands(id)     ON DELETE SET NULL,
  specs       JSONB         NOT NULL DEFAULT '{}'::jsonb,
  is_active   BOOLEAN       NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  search_vector TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(name,'') || ' ' || coalesce(description,'') || ' ' || coalesce(sku,''))
  ) STORED
);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_brand    ON products(brand_id);
CREATE INDEX idx_products_price    ON products(price);
CREATE INDEX idx_products_search   ON products USING GIN (search_vector);

CREATE TABLE product_images (
  id         SERIAL PRIMARY KEY,
  product_id INT  NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  position   INT  NOT NULL DEFAULT 0
);
CREATE INDEX idx_product_images_product ON product_images(product_id);

-- Vehicles & fitment
CREATE TABLE vehicles (
  id    SERIAL PRIMARY KEY,
  make  VARCHAR(60) NOT NULL,
  model VARCHAR(80) NOT NULL,
  year  INT         NOT NULL CHECK (year BETWEEN 1980 AND 2100),
  UNIQUE (make, model, year)
);

CREATE TABLE product_fitment (
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  vehicle_id INT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, vehicle_id)
);
CREATE INDEX idx_fitment_vehicle ON product_fitment(vehicle_id);

-- "My Garage": vehicles saved by a user
CREATE TABLE user_vehicles (
  user_id    INT NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  vehicle_id INT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  is_active  BOOLEAN NOT NULL DEFAULT FALSE,       -- the vehicle currently used for filtering
  PRIMARY KEY (user_id, vehicle_id)
);

-- Cart & wishlist
CREATE TABLE carts (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cart_items (
  cart_id    INT NOT NULL REFERENCES carts(id)    ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity   INT NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (cart_id, product_id)
);

CREATE TABLE wishlist (
  user_id    INT NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, product_id)
);

-- Coupons 
CREATE TABLE coupons (
  id          SERIAL PRIMARY KEY,
  code        VARCHAR(40)   NOT NULL UNIQUE,
  type        discount_type NOT NULL,
  value       NUMERIC(10,2) NOT NULL CHECK (value > 0),
  min_order   NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_discount NUMERIC(10,2),                       -- cap for percent coupons
  expires_at  TIMESTAMPTZ,
  usage_limit INT,                                  -- NULL = unlimited
  used_count  INT           NOT NULL DEFAULT 0,
  is_active   BOOLEAN       NOT NULL DEFAULT TRUE
);

-- Orders
CREATE SEQUENCE invoice_seq START 1001;

CREATE TABLE orders (
  id             SERIAL PRIMARY KEY,
  user_id        INT NOT NULL REFERENCES users(id),
  ship_name      VARCHAR(100) NOT NULL,
  ship_phone     VARCHAR(20)  NOT NULL,
  ship_address   TEXT         NOT NULL,
  subtotal       NUMERIC(10,2) NOT NULL,
  discount       NUMERIC(10,2) NOT NULL DEFAULT 0,
  shipping_fee   NUMERIC(10,2) NOT NULL DEFAULT 0,
  total          NUMERIC(10,2) NOT NULL,
  coupon_id      INT REFERENCES coupons(id) ON DELETE SET NULL,
  status         order_status   NOT NULL DEFAULT 'placed',
  payment_status payment_status NOT NULL DEFAULT 'pending',
  invoice_number VARCHAR(30) UNIQUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancel_reason  TEXT,
  return_reason  TEXT,
  delivered_at   TIMESTAMPTZ
);
CREATE INDEX idx_orders_user   ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);

CREATE TABLE order_items (
  id           SERIAL PRIMARY KEY,
  order_id     INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INT REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(200)  NOT NULL,
  sku          VARCHAR(60)   NOT NULL,
  price        NUMERIC(10,2) NOT NULL,
  quantity     INT           NOT NULL CHECK (quantity > 0)
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

CREATE TABLE payments (
  id                SERIAL PRIMARY KEY,
  order_id          INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  stripe_session_id VARCHAR(255) UNIQUE,
  stripe_payment_id VARCHAR(255),
  amount            NUMERIC(10,2) NOT NULL,
  status            payment_status NOT NULL DEFAULT 'pending',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE payments RENAME COLUMN stripe_session_id TO gateway_order_id;
ALTER TABLE payments RENAME COLUMN stripe_payment_id TO gateway_payment_id;

-- Reviews
CREATE TABLE reviews (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  rating     INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)                      
);
CREATE INDEX idx_reviews_product ON reviews(product_id);

-- Password reset 
CREATE TABLE password_resets (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,                 -- store a hash, never the raw token
  expires_at TIMESTAMPTZ  NOT NULL,
  used       BOOLEAN      NOT NULL DEFAULT FALSE
);
CREATE INDEX idx_password_resets_user ON password_resets(user_id);
