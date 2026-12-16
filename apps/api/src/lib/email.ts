import nodemailer from "nodemailer";
import crypto from "crypto";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import type { Order, Product, CartItem } from "@blossompot/shared";
import type { LeadCaptureInput } from "@blossompot/shared";
import {
  ORDER_STATUS,
  WELCOME_DISCOUNT_PERCENT,
  LOW_STOCK_ALERT_EMAIL,
  ABANDONED_CART_DISCOUNT_PERCENT,
  isAdminExtremeDiscount,
  buildOrderConfirmedEmailHtml,
  buildOrderConfirmedEmailText,
  buildOrderConfirmedWhatsAppMessage,
  buildOrderDeliveredEmailHtml,
  buildOrderDeliveredEmailText,
  buildOrderDeliveredWhatsAppMessage,
  displayOrderRef,
} from "@blossompot/shared";
import {
  abandonedCartWhatsAppMessage,
  contactAckWhatsAppMessage,
  notifyCustomerWhatsApp,
  orderPaidWhatsAppMessage,
  orderStatusWhatsAppMessage,
  pendingPaymentWhatsAppMessage,
  reviewRequestWhatsAppMessage,
  welcomeCouponWhatsAppMessage,
} from "./whatsapp";

const DEFAULT_NOTIFY = "order@blossompot.com";
/** High-volume transactional mailbox (reminders / operational). Same SMTP password as order@. */
const DEFAULT_ORDERS_MAILBOX = "orders@blossompot.com";
/** Admin inbox for new orders + contact form (comma-separated). */
const DEFAULT_ADMIN_NOTIFY =
  "order@blossompot.com,priya.yadav@mydgv.com,dgv@mydgv.com";
const SITE_NAME = "BlossomPot";

/** order@ = order notifications; orders@ = reminders / high-volume transactional. */
export type TransactionalMailbox = "order" | "orders";

export type EmailSendResult = {
  ok: boolean;
  error?: string;
  skipped?: boolean;
};

function smtpPassword(): string | undefined {
  return (
    process.env.SMTP_PASS?.trim() ||
    process.env.SMTP_PASSWORD?.trim() ||
    undefined
  );
}

function smtpConfigured(): boolean {
  const user = process.env.SMTP_USER?.trim() || DEFAULT_NOTIFY;
  return Boolean(user && smtpPassword());
}

function smtpUser(mailbox: TransactionalMailbox = "order"): string {
  if (mailbox === "orders") {
    return (
      process.env.SMTP_ORDERS_USER?.trim() ||
      process.env.SMTP_USER_ORDERS?.trim() ||
      DEFAULT_ORDERS_MAILBOX
    );
  }
  return process.env.SMTP_USER?.trim() || DEFAULT_NOTIFY;
}

function fromAddressFor(mailbox: TransactionalMailbox = "order"): string {
  if (mailbox === "orders") {
    return (
      process.env.SMTP_ORDERS_FROM?.trim() ||
      process.env.SMTP_FROM_ORDERS?.trim() ||
      smtpUser("orders")
    );
  }
  return process.env.SMTP_FROM?.trim() || smtpUser("order") || notifyAddress();
}

function smtpHosts(): string[] {
  const primary = process.env.SMTP_HOST?.trim();
  const extras = (process.env.SMTP_HOSTS ?? "mail.blossompot.com,smtp.blossompot.com")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  const all = primary ? [primary, ...extras] : extras;
  return [...new Set(all)];
}

function transportConfigs(
  host: string,
  mailbox: TransactionalMailbox = "order"
): SMTPTransport.Options[] {
  // Prefer mailbox-specific auth; fall back to primary SMTP_USER (same password for both).
  const user = smtpUser(mailbox);
  const authUser =
    mailbox === "orders"
      ? process.env.SMTP_ORDERS_USER?.trim() ||
        process.env.SMTP_USER?.trim() ||
        user
      : process.env.SMTP_USER?.trim() || user;
  const pass = smtpPassword()!;
  const portEnv = process.env.SMTP_PORT?.trim();

  if (portEnv) {
    const port = Number(portEnv);
    const secure = process.env.SMTP_SECURE?.trim()
      ? process.env.SMTP_SECURE === "true"
      : port === 465;
    return [{ host, port, secure, auth: { user: authUser, pass } }];
  }

  return [
    { host, port: 465, secure: true, auth: { user: authUser, pass } },
    { host, port: 587, secure: false, auth: { user: authUser, pass }, requireTLS: true },
  ];
}

async function createWorkingTransporter(mailbox: TransactionalMailbox = "order") {
  const hosts = smtpHosts();
  let lastError: unknown;

  for (const host of hosts) {
    for (const config of transportConfigs(host, mailbox)) {
      const transporter = nodemailer.createTransport({
        ...config,
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
        tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
      });

      try {
        await transporter.verify();
        return transporter;
      } catch (err) {
        lastError = err;
        console.error("SMTP verify failed", { host, port: config.port, mailbox, err });
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("SMTP connection failed");
}

/** Public support address shown to customers (single inbox). */
function notifyAddress(): string {
  const raw = process.env.NOTIFY_EMAIL?.trim() || DEFAULT_ADMIN_NOTIFY;
  return raw.split(",")[0]?.trim() || DEFAULT_NOTIFY;
}

/** All admin recipients for order/contact alerts (comma-separated OK for nodemailer). */
function adminNotifyAddresses(): string {
  return process.env.NOTIFY_EMAIL?.trim() || DEFAULT_ADMIN_NOTIFY;
}

function fromAddress(): string {
  return fromAddressFor("order");
}

export async function sendNewsletterEmails(input: {
  email: string;
  page?: string;
  metadata?: Record<string, string>;
  coupon?: { code: string; expiresAt: string; discountPercent: number };
}): Promise<EmailSendResult> {
  if (!smtpConfigured()) {
    return { ok: false, skipped: true, error: "SMTP not configured on server" };
  }

  const coupon = input.coupon ?? {
    code: input.metadata?.couponCode ?? "",
    expiresAt: input.metadata?.couponExpiresAt ?? "",
    discountPercent: Number(input.metadata?.discountPercent ?? WELCOME_DISCOUNT_PERCENT),
  };

  const expiryLabel = coupon.expiresAt
    ? new Date(coupon.expiresAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "America/New_York",
      })
    : "1 hour";

  const pct = coupon.discountPercent || WELCOME_DISCOUNT_PERCENT;
  const skipCustomer = input.metadata?.alreadyClaimedToday === "true";

  if (skipCustomer) {
    return { ok: true };
  }

  const adminText = [
    "Source: Discount of the Day spin",
    `Email: ${input.email}`,
    input.metadata?.phone ? `Phone: ${input.metadata.phone}` : null,
    coupon.code ? `Coupon: ${coupon.code} (${pct}% off)` : null,
    coupon.expiresAt ? `Expires: ${coupon.expiresAt}` : null,
    input.page ? `Page: ${input.page}` : null,
    input.metadata ? `Details: ${JSON.stringify(input.metadata)}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  // Use order@ mailbox — shared-host SMTP auth is order@; From orders@ was rejected (550).
  const admin = await sendEmail({
    to: adminNotifyAddresses(),
    subject: `[${SITE_NAME}] Discount of the Day — ${input.email} (${pct}% off)`,
    text: adminText,
    replyTo: input.email,
  });
  if (!admin.ok) return admin;

  if (!coupon.code) {
    return { ok: true };
  }

  const customer = await sendEmail({
    to: input.email,
    subject: `Your Discount of the Day: ${pct}% off — ${SITE_NAME}`,
    text: `You spun the Discount of the Day wheel at BlossomPot!

Your exclusive code:

  Coupon code: ${coupon.code}
  Discount: ${pct}% off
  Valid until: ${expiryLabel} (1 hour from spin)

Enter this code at checkout on https://www.blossompot.com/checkout

One spin per mobile number per day. Shop premium gifts with USA delivery:
https://www.blossompot.com/gifts-to-usa

Order early for on-time delivery in the United States.

— ${SITE_NAME} Team
order@blossompot.com`,
  });

  const waPhone = input.metadata?.phone?.trim();
  if (waPhone && coupon.code && coupon.expiresAt) {
    await notifyCustomerWhatsApp({
      phone: waPhone,
      context: "welcome-coupon",
      message: welcomeCouponWhatsAppMessage({
        code: coupon.code,
        discountPercent: pct,
        expiresAt: coupon.expiresAt,
      }),
    });
  }

  if (!customer.ok) {
    console.error("Discount of the Day email failed:", customer.error);
    return customer;
  }

  return { ok: true };
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  /** Default order@ for order alerts; use orders@ for reminders / high volume. */
  mailbox?: TransactionalMailbox;
}): Promise<EmailSendResult> {
  const { isLoadTestMode } = await import("./load-test");
  if (isLoadTestMode()) {
    return { ok: true, skipped: true };
  }

  if (!smtpConfigured()) {
    console.warn("Email skipped: SMTP not configured");
    return { ok: false, skipped: true, error: "SMTP not configured on server" };
  }

  const mailbox = opts.mailbox ?? "order";
  try {
    const transporter = await createWorkingTransporter(mailbox);
    const from = fromAddressFor(mailbox);
    await transporter.sendMail({
      from: `"${SITE_NAME}" <${from}>`,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html ?? opts.text.replace(/\n/g, "<br>"),
      replyTo: opts.replyTo,
      headers: {
        "X-Entity-Ref-ID": crypto.randomUUID(),
        "Auto-Submitted": "auto-generated",
      },
    });
    console.info("sendEmail.ok", { mailbox, from, to: opts.to, subject: opts.subject });
    return { ok: true };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const message = /Daily send limit/i.test(raw)
      ? `${raw} — transactional mailbox (${mailbox === "orders" ? DEFAULT_ORDERS_MAILBOX : DEFAULT_NOTIFY}) hit its daily cap (shared hosting). Marketing campaigns must use Mailercloud only; ask the host to raise the limit or wait for daily reset.`
      : raw;
    console.error("sendEmail failed:", { mailbox, message });
    return { ok: false, error: message };
  }
}

function formatLeadSource(source?: string): string {
  switch (source) {
    case "contact":
      return "Contact form";
    case "newsletter":
      return "Newsletter / exit offer";
    case "chat":
      return "Chat widget";
    case "review":
      return "Customer review";
    case "checkout":
      return "Checkout";
    case "product":
      return "Product page";
    default:
      return source ?? "Website";
  }
}

export type ContactEmailInput = {
  name: string;
  email: string;
  phone?: string;
  message: string;
  page?: string;
};

export async function sendContactEmails(input: ContactEmailInput): Promise<EmailSendResult> {
  if (!smtpConfigured()) {
    return { ok: false, skipped: true, error: "SMTP not configured on server" };
  }

  const adminText = [
    `Source: Contact form`,
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    input.phone ? `Phone: ${input.phone}` : null,
    input.page ? `Page: ${input.page}` : null,
    "",
    "Message:",
    input.message,
  ]
    .filter(Boolean)
    .join("\n");

  const admin = await sendEmail({
    to: adminNotifyAddresses(),
    subject: `[${SITE_NAME}] New contact enquiry from ${input.name}`,
    text: adminText,
    replyTo: input.email,
  });

  if (!admin.ok) return admin;

  const customer = await sendEmail({
    to: input.email,
    subject: `We received your message — ${SITE_NAME}`,
    text: `Hi ${input.name},

Thank you for contacting ${SITE_NAME}. We received your message and will reply as soon as possible (usually within 24 hours).

For urgent order help, WhatsApp us or email ${notifyAddress()}.

— ${SITE_NAME} Team
https://www.blossompot.com`,
  });

  if (input.phone) {
    await notifyCustomerWhatsApp({
      phone: input.phone,
      context: "contact-ack",
      message: contactAckWhatsAppMessage({ name: input.name }),
    });
  }

  if (!customer.ok) {
    console.error("Customer auto-reply failed:", customer.error);
  }

  return { ok: true };
}

export async function notifyAdminLead(lead: LeadCaptureInput): Promise<EmailSendResult> {
  const message = lead.metadata?.message?.trim();
  const isContact = lead.source === "contact";
  const isReview = lead.source === "review";

  if (isContact && lead.name && lead.email && message) {
    return sendContactEmails({
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      message,
      page: lead.page,
    });
  }

  if (lead.source === "newsletter") {
    // Banner “Stay Updated” — email-only list signup (no spin coupon).
    if (lead.metadata?.stayUpdated === "1") {
      if (!smtpConfigured()) return { ok: true, skipped: true };
      if (!lead.email) return { ok: true, skipped: true };
      return sendEmail({
        to: adminNotifyAddresses(),
        subject: `[${SITE_NAME}] Stay Updated signup — ${lead.email}`,
        text: [
          "Source: Stay Updated (offers / top sellers)",
          `Email: ${lead.email}`,
          lead.page ? `Page: ${lead.page}` : null,
          lead.metadata?.intent ? `Intent: ${lead.metadata.intent}` : null,
          `\nSession: ${lead.sessionId}`,
        ]
          .filter(Boolean)
          .join("\n"),
        replyTo: lead.email,
      });
    }

    const coupon =
      lead.metadata?.couponCode && lead.metadata?.couponExpiresAt
        ? {
            code: lead.metadata.couponCode,
            expiresAt: lead.metadata.couponExpiresAt,
            discountPercent: Number(lead.metadata.discountPercent ?? WELCOME_DISCOUNT_PERCENT),
          }
        : undefined;
    if (lead.email) {
      return sendNewsletterEmails({
        email: lead.email,
        page: lead.page,
        metadata: {
          ...lead.metadata,
          ...(lead.phone ? { phone: lead.phone } : {}),
        },
        coupon,
      });
    }
    // Phone-only spin — WhatsApp customer + admin email (no customer email).
    const pct = coupon?.discountPercent ?? WELCOME_DISCOUNT_PERCENT;
    const alreadyClaimed = lead.metadata?.alreadyClaimedToday === "true";
    if (!alreadyClaimed && lead.phone && coupon?.code && coupon.expiresAt) {
      await notifyCustomerWhatsApp({
        phone: lead.phone,
        context: "welcome-coupon-phone",
        message: welcomeCouponWhatsAppMessage({
          code: coupon.code,
          discountPercent: pct,
          expiresAt: coupon.expiresAt,
        }),
      });
    }
    if (!smtpConfigured()) return { ok: true, skipped: true };
    return sendEmail({
      to: adminNotifyAddresses(),
      subject: `[${SITE_NAME}] Discount of the Day — phone ${lead.phone ?? "unknown"} (${pct}% off)`,
      text: [
        "Source: Discount of the Day spin (phone only)",
        lead.phone ? `Phone: ${lead.phone}` : null,
        coupon?.code ? `Coupon: ${coupon.code} (${pct}% off)` : null,
        coupon?.expiresAt ? `Expires: ${coupon.expiresAt}` : null,
        lead.page ? `Page: ${lead.page}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }

  if (!smtpConfigured()) {
    return { ok: false, skipped: true, error: "SMTP not configured" };
  }

  const isEnquiry = isContact || isReview || Boolean(message);
  if (!isEnquiry) return { ok: true, skipped: true };

  const lines = [
    `Source: ${formatLeadSource(lead.source)}`,
    lead.name ? `Name: ${lead.name}` : null,
    lead.email ? `Email: ${lead.email}` : null,
    lead.phone ? `Phone: ${lead.phone}` : null,
    lead.page ? `Page: ${lead.page}` : null,
    lead.productSlug ? `Product: ${lead.productSlug}` : null,
    isReview ? "\nReview moderation: Do not publish this review until the owner approves it and the customer gives permission." : null,
    message ? `\nMessage:\n${message}` : null,
    lead.metadata && Object.keys(lead.metadata).length > 0
      ? `\nMetadata: ${JSON.stringify(lead.metadata, null, 2)}`
      : null,
    `\nSession: ${lead.sessionId}`,
  ]
    .filter(Boolean)
    .join("\n");

  return sendEmail({
    to: adminNotifyAddresses(),
    subject: isReview
      ? `[${SITE_NAME}] Review submitted for approval`
      : `[${SITE_NAME}] New enquiry — ${formatLeadSource(lead.source)}`,
    text: lines,
    replyTo: lead.email,
  });
}

function formatOrderItems(order: Order): string {
  return order.items
    .map((i) => {
      const unit = i.price + (i.addons?.reduce((s, a) => s + a.price * a.quantity, 0) ?? 0);
      const lines = [
        `- ${i.name} × ${i.quantity} — ${order.currency} ${(unit * i.quantity).toFixed(2)}`,
      ];
      for (const a of i.addons ?? []) {
        const qtyLabel = a.quantity > 1 ? `${a.quantity}× ` : "";
        lines.push(
          `    + ${qtyLabel}${a.name} (${order.currency} ${(a.price * a.quantity * i.quantity).toFixed(2)})`
        );
      }
      return lines.join("\n");
    })
    .join("\n");
}

function formatAddress(order: Order): string {
  const a = order.shippingAddress;
  if (!a) return "—";
  return [
    a.name,
    a.line1,
    a.line2,
    `${a.city}, ${a.state} ${a.postalCode}`,
    a.country,
    a.phone ? `Phone: ${a.phone}` : null,
    a.email ? `Email: ${a.email}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function adminOrderSubject(label: string, order: Order): string {
  return `[${SITE_NAME}] ${label} — ${order.orderId.slice(0, 8)} (${order.currency} ${order.total.toFixed(2)})`;
}

function buildOrderAdminBody(order: Order, headline: string): string {
  return [
    headline,
    "",
    `Order ID: ${order.orderId}`,
    `Total: ${order.currency} ${order.total.toFixed(2)}`,
    `Payment method: ${order.paymentProvider ?? "—"}`,
    `Status: ${order.status}`,
    "",
    "Items:",
    formatOrderItems(order),
    "",
    "Ship to:",
    formatAddress(order),
    "",
    `Placed: ${order.createdAt}`,
  ].join("\n");
}

export async function notifyAdminOrderPlaced(order: Order): Promise<EmailSendResult> {
  return sendEmail({
    to: adminNotifyAddresses(),
    subject: adminOrderSubject("Order added in cart - payment pending", order),
    text: buildOrderAdminBody(
      order,
      `A customer started checkout on ${SITE_NAME}. Payment is still pending — not a confirmed order yet.`
    ),
    replyTo: order.shippingAddress?.email,
  });
}

export async function notifyAdminOrderPaid(order: Order): Promise<EmailSendResult> {
  const admin = await sendEmail({
    to: adminNotifyAddresses(),
    subject: adminOrderSubject("New order - paid", order),
    text: buildOrderAdminBody(order, `Payment confirmed — new paid order on ${SITE_NAME}.`),
    replyTo: order.shippingAddress?.email,
  });

  if (!admin.ok) return admin;

  const customerEmail = order.shippingAddress?.email?.trim();
  const totalLabel = `${order.currency} ${order.total.toFixed(2)}`;
  if (customerEmail && customerEmail.includes("@")) {
    await sendEmail({
      to: customerEmail,
      subject: `Order confirmed — ${SITE_NAME}`,
      text: `Hi${order.shippingAddress?.name ? ` ${order.shippingAddress.name}` : ""},

Thank you for your order! Payment has been received.

Order ID: ${displayOrderRef(order)}
Total: ${totalLabel}

We deliver to addresses in the United States. Timing follows the delivery date selected at checkout.

Questions? Reply to this email or WhatsApp us.

— ${SITE_NAME} Team`,
    });
  }

  await notifyCustomerWhatsApp({
    phone: order.shippingAddress?.phone,
    context: "order-paid",
    message: orderPaidWhatsAppMessage({
      name: order.shippingAddress?.name?.split(" ")[0],
      orderId: order.orderId,
      orderRef: displayOrderRef(order),
      totalLabel,
    }),
  });

  return { ok: true };
}

export async function notifyAdminOrderPaymentFailed(order: Order): Promise<EmailSendResult> {
  return sendEmail({
    to: adminNotifyAddresses(),
    subject: adminOrderSubject("New order - payment failed", order),
    text: buildOrderAdminBody(
      order,
      `Checkout on ${SITE_NAME} was cancelled or payment failed. No payment was received.`
    ),
    replyTo: order.shippingAddress?.email,
  });
}

export async function notifyLowStock(product: Product, inventory: number): Promise<EmailSendResult> {
  const soldOut = inventory <= 0;
  const subject = soldOut
    ? `[${SITE_NAME}] SOLD OUT — restock ${product.name}`
    : `[${SITE_NAME}] Low stock (${inventory} left) — ${product.name}`;

  const text = soldOut
    ? `Product sold out on ${SITE_NAME}

Product: ${product.name}
SKU: ${product.sku ?? "—"}
Slug: ${product.slug}
Category: ${product.categorySlug}
Current inventory: 0

Please restock this item in the admin portal (Products → edit stock).

Admin: https://www.blossompot.com/admin/products`
    : `Low stock alert on ${SITE_NAME}

Product: ${product.name}
SKU: ${product.sku ?? "—"}
Slug: ${product.slug}
Category: ${product.categorySlug}
Current inventory: ${inventory} (threshold: 10 or below)

Please restock this item in the admin portal.

Admin: https://www.blossompot.com/admin/products`;

  return sendEmail({
    to: LOW_STOCK_ALERT_EMAIL,
    subject,
    text,
  });
}

function siteUrl(): string {
  return (process.env.SITE_URL ?? "https://www.blossompot.com").replace(/\/$/, "");
}

/** Customer-facing copy for each fulfillment / terminal status step. */
function customerStatusEmailContent(
  order: Order
): { subject: string; body: string; html?: string } | null {
  const name = order.shippingAddress?.name?.split(" ")[0] ?? "there";
  const shortId = displayOrderRef(order);
  const total = `${order.currency} ${order.total.toFixed(2)}`;
  const trackingLines = [
    order.carrier ? `Carrier: ${order.carrier}` : null,
    order.trackingNumber ? `Tracking number: ${order.trackingNumber}` : null,
    order.estimatedDeliveryAt
      ? `Estimated delivery: ${new Date(order.estimatedDeliveryAt).toLocaleDateString("en-US", {
          dateStyle: "medium",
          timeZone: "America/New_York",
        })}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const footer = `

View your order: ${siteUrl()}/orders/${order.orderId}

Questions? Reply to this email or WhatsApp us.

— ${SITE_NAME} Team
${siteUrl()}`;

  switch (order.status) {
    case ORDER_STATUS.PAID:
      return {
        subject: `Order confirmed — ${SITE_NAME}`,
        body: `Hi ${name},

Thank you for your order! Payment has been received.

Order ID: ${shortId}
Total: ${total}

We deliver to addresses in the United States. Timing follows the delivery date selected at checkout.${footer}`,
      };
    case ORDER_STATUS.ACCEPTED:
      return {
        subject: `Your Order is Confirmed! — ${shortId} | ${SITE_NAME}`,
        body: buildOrderConfirmedEmailText(order),
        html: buildOrderConfirmedEmailHtml(order),
      };
    case ORDER_STATUS.ON_HOLD:
      return {
        subject: `Order on hold — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

Your order #${shortId} is temporarily on hold while our team reviews it.

Order total: ${total}

No action is needed from you right now. We'll email you as soon as fulfillment resumes or if we need anything.${footer}`,
      };
    case ORDER_STATUS.PROCESSING:
      return {
        subject: `Order packing — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

Your order #${shortId} is now being packed at our warehouse.

Order total: ${total}

You'll receive another update with tracking details once it ships.${footer}`,
      };
    case ORDER_STATUS.SHIPPED:
      return {
        subject: `Order shipped — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

Your gift order #${shortId} is on its way!

${trackingLines || "Tracking details will appear on your order page shortly."}

Order total: ${total}

Typical USA delivery follows the date selected at checkout.${footer}`,
      };
    case ORDER_STATUS.IN_TRANSIT:
      return {
        subject: `Order in transit — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

Your order #${shortId} is in transit with the carrier.

${trackingLines || "Tracking details are on your order page."}

Order total: ${total}

We'll email you again when it's out for delivery or delivered.${footer}`,
      };
    case ORDER_STATUS.OUT_FOR_DELIVERY:
      return {
        subject: `Out for delivery — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

Great news — order #${shortId} is out for delivery today.

${trackingLines || "See tracking on your order page."}

Please watch for the carrier. Enjoy your gift!${footer}`,
      };
    case ORDER_STATUS.DELIVERY_EXCEPTION:
      return {
        subject: `Delivery update — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

The carrier reported a delivery exception for order #${shortId}.

${trackingLines || "Check tracking on your order page for details."}

If you need help, reply to this email and our team will assist.${footer}`,
      };
    case ORDER_STATUS.DELIVERED:
      return {
        subject: `Your Order Has Been Delivered! — ${shortId} | ${SITE_NAME}`,
        body: buildOrderDeliveredEmailText(order, "delivered"),
        html: buildOrderDeliveredEmailHtml(order, "delivered"),
      };
    case ORDER_STATUS.COMPLETE:
      return {
        subject: `Your Order is Complete! — ${shortId} | ${SITE_NAME}`,
        body: buildOrderDeliveredEmailText(order, "complete"),
        html: buildOrderDeliveredEmailHtml(order, "complete"),
      };
    case ORDER_STATUS.CANCELLED:
      return {
        subject: `Order cancelled — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

Your order #${shortId} has been cancelled.

Order total: ${total}

If you did not request this or have questions about a refund, reply to this email and our team will help.${footer}`,
      };
    case ORDER_STATUS.REFUNDED:
      return {
        subject: `Refund processed — #${shortId} | ${SITE_NAME}`,
        body: `Hi ${name},

A refund has been processed for order #${shortId}.

Order total: ${total}

Depending on your bank or payment method, the credit may take a few business days to appear. Questions? Just reply to this email.${footer}`,
      };
    default:
      return null;
  }
}

/**
 * Daily SMTP reminder while an order is still pending_payment (through 28 Aug 2026).
 * Do NOT use SES — transactional path only.
 */
export async function sendPendingPaymentReminderEmail(order: Order): Promise<EmailSendResult> {
  if (!smtpConfigured()) {
    return { ok: false, skipped: true, error: "SMTP not configured" };
  }

  const customerEmail = order.shippingAddress?.email?.trim();
  if (!customerEmail?.includes("@")) {
    return { ok: false, skipped: true, error: "No customer email" };
  }

  const name = order.shippingAddress?.name?.split(" ")[0] ?? "there";
  const shortId = displayOrderRef(order);
  const total = `${order.currency} ${order.total.toFixed(2)}`;
  const count = (order.pendingPaymentReminderCount ?? 0) + 1;
  const orderUrl = `${siteUrl()}/orders/${order.orderId}`;
  const checkoutUrl = `${siteUrl()}/checkout`;
  const unsubUrl = `${siteUrl()}/unsubscribe/payment-reminders?email=${encodeURIComponent(customerEmail)}`;

  const text = `Hi ${name},

This is a friendly reminder — your gift order #${shortId} is still waiting for payment.

Order total: ${total}
Status: Payment pending

Complete payment so we can pack and ship your gift so we can pack and ship:
→ ${orderUrl}
→ ${checkoutUrl}

We'll keep reminding you once a day until payment is completed (last reminder day: August 28, 2026).

Questions? Reply to this email or WhatsApp us.

— ${SITE_NAME} Team
${siteUrl()}
(Reminder #${count})

---
Don't want payment reminders? Unsubscribe here (you will still get order updates if you pay):
${unsubUrl}`;

  const emailResult = await sendEmail({
    to: customerEmail,
    mailbox: "orders",
    subject: `Payment reminder — order #${shortId} | ${SITE_NAME}`,
    text,
    replyTo: notifyAddress(),
  });

  await notifyCustomerWhatsApp({
    phone: order.shippingAddress?.phone,
    context: "pending-payment",
    message: pendingPaymentWhatsAppMessage({
      name,
      orderId: order.orderId,
      orderRef: displayOrderRef(order),
      totalLabel: total,
    }),
  });

  return emailResult;
}

function statusLabelForAdmin(status: string): string {
  return status.replace(/_/g, " ");
}

/** Internal inbox copy when fulfillment status changes (order@blossompot + NOTIFY_EMAIL list). */
async function notifyAdminOrderStatusChange(order: Order): Promise<EmailSendResult> {
  const shortId = order.orderId.slice(0, 8).toUpperCase();
  const statusLabel = statusLabelForAdmin(order.status);
  const trackingLines = [
    order.carrier ? `Carrier: ${order.carrier}` : null,
    order.trackingNumber ? `Tracking: ${order.trackingNumber}` : null,
    order.estimatedDeliveryAt
      ? `Estimated delivery: ${new Date(order.estimatedDeliveryAt).toLocaleDateString("en-US", {
          dateStyle: "medium",
          timeZone: "America/New_York",
        })}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const text = [
    `Order status updated to: ${statusLabel}`,
    "",
    `Order ID: ${order.orderId} (#${shortId})`,
    `Total: ${order.currency} ${order.total.toFixed(2)}`,
    `Payment: ${order.paymentProvider ?? "—"}`,
    "",
    "Customer:",
    `  ${order.shippingAddress?.name ?? "—"}`,
    `  ${order.shippingAddress?.email ?? "—"}`,
    `  ${order.shippingAddress?.phone ?? "—"}`,
    "",
    "Items:",
    formatOrderItems(order),
    "",
    "Ship to:",
    formatAddress(order),
    trackingLines ? `\n${trackingLines}` : "",
    "",
    `Admin: ${siteUrl()}/admin/orders/${order.orderId}`,
    `Updated: ${order.updatedAt ?? nowIsoFallback()}`,
  ]
    .filter((line) => line !== "")
    .join("\n");

  return sendEmail({
    to: adminNotifyAddresses(),
    subject: adminOrderSubject(`Status → ${statusLabel}`, order),
    text,
    replyTo: order.shippingAddress?.email,
  });
}

function nowIsoFallback(): string {
  return new Date().toISOString();
}

/**
 * Transactional emails on order-status change (admin portal or vendor tracking).
 * Sends to the customer AND order@blossompot / NOTIFY_EMAIL so the team sees updates
 * without opening the admin portal.
 * Uses SMTP via sendEmail() (same path as paid confirmation / review request).
 * Do NOT use SES here — SES is reserved for marketing campaigns (/ses-email/*).
 * Skips pending_payment and unknown statuses. Status update still succeeds if SMTP is down.
 * Duplicate saves of the same status are skipped via previousNotificationStatus.
 * Missing customer email or WhatsApp number skips that channel without throwing.
 */
export async function notifyCustomerOrderStatusChange(
  order: Order,
  opts?: { previousNotificationStatus?: string }
): Promise<EmailSendResult> {
  try {
    const content = customerStatusEmailContent(order);
    if (!content) {
      return { ok: true, skipped: true };
    }

    if (
      opts?.previousNotificationStatus &&
      opts.previousNotificationStatus === order.status
    ) {
      return { ok: true, skipped: true, error: "Already notified for this status" };
    }

    if (smtpConfigured()) {
      const adminResult = await notifyAdminOrderStatusChange(order);
      if (!adminResult.ok && !adminResult.skipped) {
        console.error("Admin order status email failed:", adminResult.error);
      }
    }

    const customerEmail = order.shippingAddress?.email?.trim();
    let emailResult: EmailSendResult = { ok: true, skipped: true };

    if (!smtpConfigured()) {
      emailResult = { ok: false, skipped: true, error: "SMTP not configured" };
    } else if (!customerEmail?.includes("@")) {
      emailResult = { ok: true, skipped: true, error: "No customer email" };
    } else {
      emailResult = await sendEmail({
        to: customerEmail,
        subject: content.subject,
        text: content.body,
        html: content.html,
        replyTo: notifyAddress(),
      });
    }

    const whatsappMessage =
      order.status === ORDER_STATUS.ACCEPTED
        ? buildOrderConfirmedWhatsAppMessage(order)
        : order.status === ORDER_STATUS.DELIVERED
          ? buildOrderDeliveredWhatsAppMessage(order, "delivered")
          : order.status === ORDER_STATUS.COMPLETE
            ? buildOrderDeliveredWhatsAppMessage(order, "complete")
            : orderStatusWhatsAppMessage({
                name: order.shippingAddress?.name?.split(" ")[0],
                orderId: order.orderId,
                orderRef: displayOrderRef(order),
                status: order.status,
                totalLabel: `${order.currency} ${order.total.toFixed(2)}`,
                carrier: order.carrier,
                trackingNumber: order.trackingNumber,
              });

    await notifyCustomerWhatsApp({
      phone: order.shippingAddress?.phone,
      context: `order-status-${order.status}`,
      message: whatsappMessage,
    });

    return emailResult;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Order status notify failed:", message);
    return { ok: false, error: message };
  }
}

export async function sendReviewRequestEmail(order: Order): Promise<EmailSendResult> {
  if (!smtpConfigured()) {
    return { ok: false, skipped: true, error: "SMTP not configured" };
  }

  const customerEmail = order.shippingAddress?.email?.trim();
  if (!customerEmail?.includes("@")) {
    return { ok: false, skipped: true, error: "No customer email" };
  }

  const name = order.shippingAddress?.name?.split(" ")[0] ?? "there";
  const shortId = displayOrderRef(order);
  const reviewUrl = `${siteUrl()}/reviews`;

  const text = `Hi ${name},

We hope your gift order #${shortId} arrived safely and made your celebration special!

We're BlossomPot — dedicated to thoughtful USA gifting — and your feedback helps others trust us for gift delivery.

Would you take 30 seconds to share your experience?
${reviewUrl}

You can mention delivery speed, packaging, or how they liked the gift. We read every review.

Thank you for choosing ${SITE_NAME}.

— Team ${SITE_NAME}
${siteUrl()}
WhatsApp / support: ${notifyAddress()}`;

  const emailResult = await sendEmail({
    to: customerEmail,
    mailbox: "orders",
    subject: `How was your gift delivery? — ${SITE_NAME}`,
    text,
    replyTo: notifyAddress(),
  });

  await notifyCustomerWhatsApp({
    phone: order.shippingAddress?.phone,
    context: "review-request",
    message: reviewRequestWhatsAppMessage({
      name,
      orderId: order.orderId,
      orderRef: displayOrderRef(order),
    }),
  });

  return emailResult;
}

function formatCartLines(items: CartItem[], currency: string): string {
  if (!items.length) return "  (items in your cart)";
  return items
    .map((i) => `  • ${i.quantity}× ${i.name} — ${i.currency ?? currency} ${(i.price * i.quantity).toFixed(2)}`)
    .join("\n");
}

export async function sendAbandonedCartEmail(input: {
  email: string;
  name: string;
  phone?: string;
  items: CartItem[];
  value: number;
  currency: string;
  couponCode: string;
  expiresAt: string;
  reminder: 1 | 2;
}): Promise<EmailSendResult> {
  if (!smtpConfigured()) {
    return { ok: false, skipped: true, error: "SMTP not configured on server" };
  }

  const expiryLabel = input.expiresAt
    ? new Date(input.expiresAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "America/New_York",
      })
    : "4 hours";

  const cartLines = formatCartLines(input.items, input.currency);
  const totalLabel = `${input.currency} ${input.value.toFixed(2)}`;
  const reminderLine =
    input.reminder === 1
      ? "You left items in your cart."
      : "Still thinking it over? Your cart is waiting — plus an extra nudge from us.";

  const text = `Hi ${input.name},

${reminderLine}

Your cart (${totalLabel}):
${cartLines}

Complete checkout with ${ABANDONED_CART_DISCOUNT_PERCENT}% off — use code ${input.couponCode} at checkout.
Valid until: ${expiryLabel}

→ https://www.blossompot.com/cart
→ https://www.blossompot.com/checkout

Order early for on-time USA delivery.

— ${SITE_NAME} Team
order@blossompot.com`;

  const emailResult = await sendEmail({
    to: input.email,
    mailbox: "orders",
    subject:
      input.reminder === 1
        ? `You left items in your cart — ${ABANDONED_CART_DISCOUNT_PERCENT}% off inside`
        : `Last chance: ${ABANDONED_CART_DISCOUNT_PERCENT}% off your cart (${input.couponCode})`,
    text,
  });

  await notifyCustomerWhatsApp({
    phone: input.phone,
    context: `abandoned-cart-${input.reminder}`,
    message: abandonedCartWhatsAppMessage({
      name: input.name,
      couponCode: input.couponCode,
      discountPercent: ABANDONED_CART_DISCOUNT_PERCENT,
      expiresAt: input.expiresAt || undefined,
      reminder: input.reminder,
    }),
  });

  return emailResult;
}

/** Customer + staff alerts when an admin issues an abandoned-cart or confirmed-sale coupon. */
export async function sendAdminAbandonedCouponEmails(input: {
  customerEmail?: string;
  phone?: string;
  code: string;
  discountPercent: number;
  expiresAt: string;
  hours?: number;
  confirmedSale?: boolean;
  createdByAdminEmail: string;
  whatsappDeepLink?: string;
}): Promise<{ customer: EmailSendResult; notify: EmailSendResult }> {
  const expiryLabel = new Date(input.expiresAt).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
  const hours = input.hours ?? 1;
  const hoursLabel = hours === 1 ? "1 hour" : `${hours} hours`;
  const extreme = isAdminExtremeDiscount(input.discountPercent);
  const saleTag = extreme
    ? "Special offer · "
    : input.confirmedSale
      ? "Confirmed sale · "
      : "";
  const checkoutUrl = `${siteUrl()}/checkout`;
  const bindLines = [
    input.customerEmail ? `Email at checkout: ${input.customerEmail}` : null,
    input.phone ? `Phone at checkout: ${input.phone}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const customerText = `Hi,

${
  input.confirmedSale || extreme
    ? "Thank you for confirming your BlossomPot order. Here is your reserved discount:"
    : "Thank you for considering BlossomPot. We've reserved a personal discount for you:"
}

Coupon code: ${input.code}
Discount: ${input.discountPercent}% off${extreme ? " (Special offer)" : input.confirmedSale ? " (Confirmed sale)" : ""}
Valid for: ${hoursLabel} (until ${expiryLabel} ET)
${bindLines}

Use this code at checkout with the matching email or phone above:
${checkoutUrl}

Questions? Reply to this email or WhatsApp us.

— ${SITE_NAME} Team
${siteUrl()}`;

  // Same inbox list as order/contact alerts (order@blossompot.com + team) — not marketing SMTP.
  // Always include the admin who generated the coupon (especially for extreme discounts).
  const notifyTo = [
    ...adminNotifyAddresses()
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    "order@mydgv.com",
    input.createdByAdminEmail.trim().toLowerCase(),
  ]
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .join(",");

  const waLine = input.whatsappDeepLink
    ? `\nOpen WhatsApp to customer:\n${input.whatsappDeepLink}\n`
    : "";

  const kindLabel = extreme
    ? "EXTREME DISCOUNT"
    : input.confirmedSale
      ? "CONFIRMED SALE"
      : "abandoned-cart";

  const notifyText = `Admin ${kindLabel} coupon generated

Customer email: ${input.customerEmail ?? "(none)"}
Phone: ${input.phone ?? "(none)"}
Coupon: ${input.code}
Discount: ${input.discountPercent}%${extreme ? " (Extreme / special offer)" : input.confirmedSale ? " (Confirmed sale)" : ""}
Expires: ${expiryLabel} ET (${hoursLabel})
Generated by: ${input.createdByAdminEmail}
${waLine}
${input.customerEmail ? "Customer was emailed this coupon." : "No customer email — coupon not emailed to shopper."}

— ${SITE_NAME} Admin`;

  const customer = input.customerEmail
    ? await sendEmail({
        to: input.customerEmail,
        subject: `${saleTag}Your ${input.discountPercent}% BlossomPot coupon (${input.code}) — valid ${hoursLabel}`,
        text: customerText,
        replyTo: notifyAddress(),
      })
    : { ok: false, error: "No customer email provided" };

  const notifySubjectTarget = input.customerEmail ?? input.phone ?? "customer";
  const notifySubject = extreme
    ? `Extreme discount offered — ${input.discountPercent}% ${input.code} by ${input.createdByAdminEmail} → ${notifySubjectTarget}`
    : `[Coupon]${input.confirmedSale ? " Confirmed sale" : ""} ${input.discountPercent}% ${input.code} → ${notifySubjectTarget}`;
  const notify = await sendEmail({
    to: notifyTo,
    subject: notifySubject,
    text: notifyText,
  });

  return { customer, notify };
}
