import { Link } from 'react-router-dom';
import logo from '../../assets/logo-tagline.png';

const col = 'mb-3 text-sm font-bold uppercase tracking-wide text-white';
const link = 'hover:text-white';

export default function Footer() {
  return (
    <footer className="mt-16 bg-ink text-gray-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <img src={logo} alt="Gearoom - find the part that fits your ride" className="h-16 w-auto rounded bg-white p-2" />
          <p className="mt-3 text-sm">Genuine auto parts, matched to your vehicle.</p>
        </div>
        <div>
          <h4 className={col}>Shop</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/products" className={link}>All parts</Link></li>
            <li><Link to="/garage" className={link}>My Garage</Link></li>
            <li><Link to="/wishlist" className={link}>Wishlist</Link></li>
            <li><Link to="/cart" className={link}>Cart</Link></li>
          </ul>
        </div>
        <div>
          <h4 className={col}>My account</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/orders" className={link}>My orders</Link></li>
            <li><Link to="/login" className={link}>Log in</Link></li>
            <li><Link to="/register" className={link}>Create account</Link></li>
          </ul>
        </div>
        <div>
          <h4 className={col}>Help</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/about" className={link}>About Gearoom</Link></li>
            <li><Link to="/contact" className={link}>Contact us</Link></li>
            <li><Link to="/contact" className={link}>Shipping &amp; returns</Link></li>
          </ul>
          <p className="mt-4 text-xs text-gray-400">Free shipping on orders of ₹1000+<br />Returns within 7 days of delivery</p>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-gray-400">
        <p>© {new Date().getFullYear()} Gearoom. All rights reserved.</p>
      </div>
    </footer>
  );
}