const loaded = {};

// loads an external <script> once (used for Razorpay's payment popup)
export function loadScript(src) {
  if (loaded[src]) return loaded[src];
  loaded[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => {
      delete loaded[src]; // allow a retry
      reject(new Error('Could not load the payment window. Please check your internet connection.'));
    };
    document.body.appendChild(s);
  });
  return loaded[src];
}