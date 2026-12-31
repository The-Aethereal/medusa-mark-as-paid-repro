// Marks an unpaid order as paid twice: first one request after the other, then both at once.
// Medusa must be running on port 9000. See README.md.

const URL = "http://localhost:9000"
const EMAIL = "admin@example.com"
const PASSWORD = "supersecret"
const ROUNDS = 5

let token

async function api(method, path, body) {
  const response = await fetch(URL + path, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  })
  return { status: response.status, data: await response.json() }
}

// Same as api(), but stops the script if the request fails.
async function must(method, path, body) {
  const { status, data } = await api(method, path, body)
  if (status !== 200) throw new Error(`${method} ${path}: ${status} ${JSON.stringify(data)}`)
  return data
}

async function getRegion() {
  const { regions } = await must("GET", "/admin/regions")
  if (regions.length) return regions[0]
  return (await must("POST", "/admin/regions", { name: "Test region", currency_code: "eur" })).region
}

// A draft order with one item of 50, converted to an order, with a payment collection of 50.
async function createUnpaidOrder(region) {
  const { draft_order } = await must("POST", "/admin/draft-orders", {
    email: "customer@example.com",
    region_id: region.id,
    items: [{ title: "Test item", quantity: 1, unit_price: 50 }],
  })
  await must("POST", `/admin/draft-orders/${draft_order.id}/convert-to-order`)
  const { payment_collection } = await must("POST", "/admin/payment-collections", {
    order_id: draft_order.id,
    amount: 50,
  })
  return { orderId: draft_order.id, collectionId: payment_collection.id }
}

function markAsPaid({ orderId, collectionId }) {
  return api("POST", `/admin/payment-collections/${collectionId}/mark-as-paid`, { order_id: orderId })
}

async function show(name, order, answers) {
  const { order: o } = await must(
    "GET",
    `/admin/orders/${order.orderId}?fields=display_id,total,summary.*,payment_collections.payments.captures.amount`
  )
  const captures = o.payment_collections.flatMap((c) => c.payments).flatMap((p) => p.captures)
  console.log(
    `${name}: answers ${answers.map((a) => a.status).join(" and ")}, order #${o.display_id}, ` +
      `total ${o.total}, captured ${captures.map((c) => c.amount).join(" + ")}, summary.paid_total ${o.summary.paid_total}`
  )
}

token = (await must("POST", "/auth/user/emailpass", { email: EMAIL, password: PASSWORD })).token
const region = await getRegion()

const order = await createUnpaidOrder(region)
await show("One after the other", order, [await markAsPaid(order), await markAsPaid(order)])

for (let i = 1; i <= ROUNDS; i++) {
  const order = await createUnpaidOrder(region)
  await show(`Both at once, try ${i}`, order, await Promise.all([markAsPaid(order), markAsPaid(order)]))
}
