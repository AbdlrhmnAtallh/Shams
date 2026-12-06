// SETUP (Netlify): save this file as netlify/functions/paymob.js next to shams.html (renamed index.html).
// In Netlify > Site settings > Environment variables add:
//   PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_INTEGRATION_IDS (comma-separated card / wallet integration IDs from your Paymob dashboard)
// In the Paymob dashboard set the redirection URL to your site address. Never put the secret key in the HTML file.
// Keep ITEMS prices in sync with the products in shams.html. Prices are checked here so nobody can change them in the browser.
const ITEMS = {
  1: ["48 Markers Set", 285], 2: ["Cozy Moments Coloring Book", 105], 3: ["Bear Keychain", 150],
  4: ["Bracelet Making Kit", 300], 5: ["80 Markers Set", 390], 6: ["36 Markers Set", 220], 7: ["24 Markers Set", 190]
};
const SHIPPING = 7, FALLBACK_EMAIL = "orders@your-domain.com"; // replace with your real email

exports.handler = async (event) => {
  try {
    const { items, customer: c } = JSON.parse(event.body);
    if (!items.length || items.some(i => !ITEMS[i.id] || !(i.qty > 0))) throw 0;
    const lines = items.map(i => ({ name: ITEMS[i.id][0], amount: ITEMS[i.id][1] * 100, quantity: i.qty }));
    lines.push({ name: "Shipping", amount: SHIPPING * 100, quantity: 1 });
    const [first, ...rest] = c.name.split(" "), last = rest.join(" ") || "NA", email = c.mail || FALLBACK_EMAIL;
    const res = await fetch("https://accept.paymob.com/v1/intention/", {
      method: "POST",
      headers: { Authorization: "Token " + process.env.PAYMOB_SECRET_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: lines.reduce((s, l) => s + l.amount * l.quantity, 0),
        currency: "EGP",
        payment_methods: process.env.PAYMOB_INTEGRATION_IDS.split(",").map(Number),
        items: lines,
        billing_data: { first_name: first, last_name: last, email, phone_number: c.phone, street: c.addr, city: c.city, country: "EG", apartment: "NA", floor: "NA", building: "NA", state: "NA" },
        customer: { first_name: first, last_name: last, email }
      })
    });
    const d = await res.json();
    if (!d.client_secret) throw 0;
    return { statusCode: 200, body: JSON.stringify({ url: `https://accept.paymob.com/unifiedcheckout/?publicKey=${process.env.PAYMOB_PUBLIC_KEY}&clientSecret=${d.client_secret}` }) };
  } catch (e) {
    return { statusCode: 400, body: "{}" };
  }
};
