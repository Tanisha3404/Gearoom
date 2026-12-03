import { Link } from 'react-router-dom';

const STEPS = [
  ['1', 'Pick your vehicle', 'Choose make, model and year once. Gearoom remembers it in My Garage.'],
  ['2', 'See what fits', 'Every part is marked as fitting your vehicle, or not, so there is no guessing.'],
  ['3', 'Checkout and track', 'Pay securely, then follow your order from packed to delivered.'],
];

const PROMISES = [
  ['Fitment you can trust', 'Parts are matched to your make, model and year, so you do not order the wrong brake pad.'],
  ['Clear, honest pricing', 'Prices are calculated on our server, and shipping is free on orders of ₹1000 or more.'],
  ['Easy returns', 'Not right? Request a return within 7 days of delivery and get a refund once it is approved.'],
  ['Secure payments', 'Payments go through Razorpay. Gearoom never sees or stores your card details.'],
];

export default function About() {
  return (
    <div>
      <section className="bg-gradient-to-b from-brand-50 to-white">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center">
          <h1 className="text-4xl font-extrabold">About <span className="text-brand-600">Gearoom</span></h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-600">
            Gearoom makes buying car parts simple: tell us what you drive, and we show you the brakes, batteries, tyres and more that actually fit it.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10">
        <h2 className="text-2xl font-extrabold">How it works</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-3">
          {STEPS.map(([n, title, text]) => (
            <li key={n} className="rounded-xl border border-gray-200 bg-white p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 font-extrabold text-white">{n}</span>
              <h3 className="mt-3 font-bold">{title}</h3>
              <p className="mt-1 text-sm text-gray-600">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-10">
        <h2 className="text-2xl font-extrabold">What we promise</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {PROMISES.map(([title, text]) => (
            <li key={title} className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="font-bold text-brand-700">{title}</h3>
              <p className="mt-1 text-sm text-gray-600">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-12">
        <div className="text-center">
          <Link to="/products" className="btn-primary">Browse parts</Link>
        </div>
      </section>
    </div>
  );
}