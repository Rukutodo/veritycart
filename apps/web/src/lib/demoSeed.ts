import { api, setStoredToken } from './api';
import type { User } from '../../../../packages/shared-types';

const DEMO_EMAIL = 'demo@veritycart.local';
const DEMO_PASSWORD = 'demo-password-123';
const DEMO_NAME = 'Demo Shopper';

/**
 * Signs into (or creates) a local demo account and seeds it with 3 realistic
 * scans + 1 watchlisted URL so the dashboard feels alive immediately.
 */
export async function launchDemoWorkspace(): Promise<User> {
  let user: User;
  try {
    const res = await api.login({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    setStoredToken(res.access_token);
    user = res.user;
  } catch {
    const res = await api.signup({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      full_name: DEMO_NAME,
    });
    setStoredToken(res.access_token);
    user = res.user;
  }

  const existing = await api.listScans();
  if (existing.length === 0) {
    await api.analyzeDom({
      url: 'http://127.0.0.1:7002',
      source_type: 'url',
      snippets: [
        'HURRY! Only 2 left in stock — offer resets in 04:59!',
        '19 people are viewing this product right now — 250+ bought in the last hour',
        '2-year Extended Damage Warranty (₹499) automatically added to your cart',
        'Mandatory convenience fee of ₹49 added at the final payment step',
        'No thanks, I prefer paying full price and losing ₹500',
      ],
      reload_second_snippets: [
        'HURRY! Only 4 left in stock — offer resets in 04:59!',
      ],
    });
    await api.analyzeDom({
      url: 'https://quickstay-demo.example/hotel/goa',
      source_type: 'dom',
      snippets: [
        'Only 1 room left at this price — 14 travelers looking right now',
        'Resort fee and cleaning fee ($68/night) not included in advertised room price',
        'Skip travel protection — I prefer risking my trip cancellation',
      ],
    });
    await api.analyzeDom({
      url: 'http://127.0.0.1:7002/clean.html',
      source_type: 'url',
      snippets: [
        'Festive sale ends Sunday, December 27 at 11:59 PM IST',
        'Total includes all taxes and shipping fees — no hidden charges',
        'Optional: Add 1-year protection plan for ₹499 (unchecked by default)',
        'Currently in stock — ships within 2 to 3 business days',
      ],
    });
    await api.addWatchItem({
      url: 'http://127.0.0.1:7002',
      last_stock_text: 'Only 2 left',
      last_price: 2499,
    });
  }

  return user;
}
