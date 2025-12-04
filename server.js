import express from "express";
import axios from "axios";
import cors from "cors";
import bodyParser from "body-parser";
import crypto from "crypto";

const app = express();

// capture raw body for webhook signature
app.use(bodyParser.json({
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));

app.use(cors());

// Env variables from Render
const APP_ID = process.env.CF_APP_ID;
const SECRET_KEY = process.env.CF_SECRET_KEY;
const WEBHOOK_SECRET = process.env.CF_WEBHOOK_SECRET;

// -------- CREATE ORDER --------
app.post("/create-order", async (req, res) => {
  const { amount } = req.body;

  try {
    const response = await axios.post(
      "https://sandbox.cashfree.com/pg/orders",
      {
        order_amount: amount,
        order_currency: "INR",
        order_id: "ORDER_" + Date.now(),
        customer_details: {
          customer_id: "CUST_" + Date.now(),
          customer_phone: "9999999999",
          customer_email: "test@example.com"
        }
      },
      {
        headers: {
          "x-client-id": APP_ID,
          "x-client-secret": SECRET_KEY
        }
      }
    );

    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: err.response?.data || err });
  }
});

// -------- WEBHOOK (with signature verification) --------
app.post("/payment-webhook", (req, res) => {
  const receivedSignature = req.headers["x-webhook-signature"];
  const expectedSignature = crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(req.rawBody)
    .digest("hex");

  if (receivedSignature !== expectedSignature) {
    console.log("❌ Invalid signature");
    return res.status(400).send("Invalid signature");
  }

  console.log("✔ Valid Webhook Received:");
  console.log(req.body);

  res.status(200).send("OK");
});

// -------- CHECK PAYMENT --------
app.get("/check-payment/:order_id", async (req, res) => {
  try {
    const order_id = req.params.order_id;
    const response = await axios.get(
      `https://sandbox.cashfree.com/pg/orders/${order_id}`,
      {
        headers: {
          "x-client-id": APP_ID,
          "x-client-secret": SECRET_KEY
        }
      }
    );
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: err.response?.data || err });
  }
});

app.get("/", (req, res) => {
  res.send("Cashfree Backend Running ✔");
});

app.listen(process.env.PORT || 5000, () =>
  console.log("Server running...")
);
