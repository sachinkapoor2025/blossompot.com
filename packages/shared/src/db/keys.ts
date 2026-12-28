/**
 * Key builders for the multi-table DynamoDB design.
 * Each domain has its own table; builders below are grouped per table.
 */

// ---- products table (products + categories + combos) ----
export const productKeys = {
  pk: (slug: string) => `PRODUCT#${slug}`,
  sk: () => "META" as const,
  gsi1pk: (categorySlug: string) => `CATEGORY#${categorySlug}`,
  gsi1sk: (slug: string) => `PRODUCT#${slug}`,
};

export const categoryKeys = {
  pk: (slug: string) => `CATEGORY#${slug}`,
  sk: () => "META" as const,
  /** GSI1: list all categories without table Scan */
  gsi1pk: () => "ENTITY#CATEGORY" as const,
  gsi1sk: (sortOrder: number, slug: string) =>
    `${String(Math.max(0, sortOrder || 0)).padStart(6, "0")}#${slug}`,
};

export const comboKeys = {
  pk: (slug: string) => `COMBO#${slug}`,
  sk: () => "META" as const,
  /** GSI1: list combos without a table Scan. Same partition style as categories. */
  gsi1pk: () => "ENTITY#COMBO" as const,
  /** Same zero-padded sort order as categoryKeys.gsi1sk. */
  gsi1sk: (sortOrder: number, slug: string) =>
    `${String(Math.max(0, sortOrder || 0)).padStart(6, "0")}#${slug}`,
};

/** FNP USA import history in the products table. One META item plus one item per row. */
export const importBatchKeys = {
  pk: (batchId: string) => `IMPORTBATCH#${batchId}`,
  sk: () => "META" as const,
  rowSk: (row: number) => `ROW#${String(Math.max(0, row)).padStart(6, "0")}`,
  gsi1pk: () => "ENTITY#FNP_IMPORT" as const,
  gsi1sk: (createdAt: string, batchId: string) => `${createdAt}#${batchId}`,
};

/**
 * Reservation for one catalog SKU. Written with the product in the same transaction.
 * Legacy products do not have this row until a later import reserves that SKU.
 */
export const productSkuKeys = {
  pk: (sku: string) => `SKU#${sku.trim().toLowerCase()}`,
  sk: () => "META" as const,
};

/** Idempotency pointer for one FNP product URL. */
export const importSourceKeys = {
  pk: (sourceKey: string) => `IMPORTSRC#${sourceKey}`,
  sk: () => "META" as const,
};

/** Records that a one-time catalog price/tax update was applied to this table. */
export const priceUpdateKeys = {
  pk: (batchId: string) => `PRICEUPDATE#${batchId}`,
  sk: () => "META" as const,
};

/** Hosted copy of one source image URL, so a repeated URL is not uploaded again. */
export const importImageKeys = {
  pk: (digest: string) => `IMPORTIMG#${digest}`,
  sk: () => "META" as const,
};

/** Product reviews live in the products table under PRODUCT#slug / REVIEW#id. */
export const reviewKeys = {
  pk: (productSlug: string) => `PRODUCT#${productSlug}`,
  sk: (reviewId: string) => `REVIEW#${reviewId}`,
  skPrefix: () => "REVIEW#" as const,
  /** GSI1: global published review feed by date */
  gsi1pk: () => "ENTITY#REVIEW" as const,
  gsi1sk: (createdAt: string, reviewId: string) => `${createdAt}#${reviewId}`,
};

// ---- orders table ----
export const orderKeys = {
  pk: (orderId: string) => `ORDER#${orderId}`,
  sk: () => "META" as const,
  // GSI1: list a customer's orders by date
  gsi1pk: (userKey: string) => `USER#${userKey}`,
  gsi1sk: (createdAt: string) => createdAt,
  // GSI2: global admin feed by date
  gsi2pk: () => "ENTITY#ORDER" as const,
  gsi2sk: (createdAt: string) => createdAt,
  // GSI3: filter by status, sorted by date
  gsi3pk: (status: string) => `STATUS#${status}`,
  gsi3sk: (createdAt: string) => createdAt,
  /** Atomic counters for human order numbers (OC / US). BP display numbers share the US counter. */
  counterPk: (prefix: "OC" | "US") => `COUNTER#ORDER#${prefix}`,
  counterSk: () => "META" as const,
  /** Lookup pointer: ORDERNUM#OC10001 → orderId (UUID). */
  numberPk: (orderNumber: string) => `ORDERNUM#${orderNumber.trim().toUpperCase()}`,
  numberSk: () => "META" as const,
};

// ---- carts table ----
export const cartKeys = {
  pk: (userKey: string) => `CART#${userKey}`,
  sk: () => "META" as const,
  // GSI1: scan recently-updated carts for abandoned-cart recovery
  gsi1pk: () => "ENTITY#CART" as const,
  gsi1sk: (updatedAt: string) => updatedAt,
};

// ---- customers table (session identity + lead events) ----
export const customerKeys = {
  pk: (sessionId: string) => `SESSION#${sessionId}`,
  profileSk: () => "PROFILE" as const,
  leadSk: (timestamp: string) => `LEAD#${timestamp}`,
  // GSI1: admin lead feed by date
  gsi1pk: () => "ENTITY#LEAD" as const,
  gsi1sk: (timestamp: string) => timestamp,
};

// ---- customers table (registered user account data) ----
export const accountKeys = {
  pk: (userId: string) => `USER#${userId}`,
  profileSk: () => "PROFILE" as const,
  addressSk: (addressId: string) => `ADDRESS#${addressId}`,
  addressSkPrefix: () => "ADDRESS#" as const,
};

// ---- events table (analytics) ----
export const eventKeys = {
  // per-session timeline
  pk: (sessionId: string) => `SESSION#${sessionId}`,
  sk: (timestamp: string, eventId: string) => `${timestamp}#${eventId}`,
  // GSI1: feed of one event type per day
  gsi1pk: (type: string, day: string) => `${type}#${day}`,
  gsi1sk: (timestamp: string) => timestamp,
  // daily rollup counters (kept long-term)
  rollupPk: (day: string) => `ROLLUP#${day}`,
  rollupSk: (metric: string) => metric,
  /**
   * Live presence partition — Query PK=PRESENCE#LIVE for active visitors.
   * Items carry DynamoDB TTL (`expiresAt`) so idle sessions drop off automatically.
   */
  presencePk: () => "PRESENCE#LIVE" as const,
  presenceSk: (sessionId: string) => `SESSION#${sessionId}`,
  /**
   * Product sales intelligence daily rollups (long-term).
   * PK = PRODUCT_SALES#yyyy-mm-dd, SK = META | PRODUCT#slug
   */
  productSalesDayPk: (day: string) => `PRODUCT_SALES#${day}`,
  productSalesMetaSk: () => "META" as const,
  productSalesProductSk: (productSlug: string) => `PRODUCT#${productSlug}`,
};

// ---- config table ----
export const configKeys = {
  payments: { pk: "CONFIG#PAYMENTS", sk: "META" as const },
  blogImages: { pk: "CONFIG#BLOG_IMAGES", sk: "META" as const },
  shipping: { pk: "CONFIG#SHIPPING", sk: "META" as const },
  /**
   * Countries BlossomPot currently offers to customers.
   * Separate from each catalog vendor's `deliveryCountries`.
   */
  catalogCountries: { pk: "CONFIG#CATALOG_COUNTRIES", sk: "META" as const },
  /** Growth-score weights + feature flags for Product Sales Intelligence. */
  productSalesIntel: { pk: "CONFIG#PRODUCT_SALES_INTEL", sk: "META" as const },
  /**
   * Derived homepage catalog for one delivery country.
   * Lives in the config table so it is shared across API instances and is not part of the product scan.
   */
  homepageCatalog: (countryIso: string) => ({
    pk: `CONFIG#HOMEPAGE_CATALOG#${countryIso.trim().toUpperCase()}`,
    sk: "META" as const,
  }),
  /**
   * Selected flower-guide cards for one delivery country.
   * Separate from the homepage record and from the product catalog scan.
   */
  flowerGuideCards: (countryIso: string) => ({
    pk: `CONFIG#FLOWER_GUIDE_CARDS#${countryIso.trim().toUpperCase()}`,
    sk: "META" as const,
  }),
};

/** Tracks admin S3 uploads → product slug for recovery if DB is reset. */
export const uploadRegistryKeys = {
  pk: (storageKey: string) => `UPLOAD#${storageKey.replace(/^\/+/, "")}`,
  sk: () => "META" as const,
};

export const couponKeys = {
  pk: (code: string) => `COUPON#${code.trim().toUpperCase()}`,
  sk: () => "META" as const,
  welcomeEmailPk: (email: string) => `WELCOME#${email.trim().toLowerCase()}`,
  welcomeEmailSk: () => "ACTIVE" as const,
  /** One-spin-per-day index keyed by normalized phone digits. */
  welcomePhonePk: (phoneDigits: string) => `WELCOMEPHONE#${phoneDigits}`,
  welcomePhoneSk: () => "ACTIVE" as const,
  abandonedEmailPk: (email: string) => `ABANDONED#${email.trim().toLowerCase()}`,
  abandonedEmailSk: () => "ACTIVE" as const,
};

/** Business expenses (config table). */
export const expenseKeys = {
  pk: (expenseId: string) => `EXPENSE#${expenseId}`,
  sk: () => "META" as const,
  pkPrefix: () => "EXPENSE#" as const,
};

/** Manual payment-gateway ledger entries (config table). */
export const paymentLedgerKeys = {
  pk: (paymentId: string) => `PAYLEDGER#${paymentId}`,
  sk: () => "META" as const,
  pkPrefix: () => "PAYLEDGER#" as const,
};

/** Vendor payout ledger entries (config table) — amounts paid to fulfill vendors. */
export const vendorPayoutKeys = {
  pk: (payoutId: string) => `VENDORPAY#${payoutId}`,
  sk: () => "META" as const,
  pkPrefix: () => "VENDORPAY#" as const,
};

/** Marketplace vendor partners (config table). */
export const marketplaceVendorKeys = {
  pk: (vendorId: string) => `MVENDOR#${vendorId}`,
  sk: () => "META" as const,
  pkPrefix: () => "MVENDOR#" as const,
  /** Email uniqueness lookup */
  emailPk: (email: string) => `MVENDOREMAIL#${email.trim().toLowerCase()}`,
  emailSk: () => "META" as const,
  /** Slug uniqueness lookup */
  slugPk: (slug: string) => `MVENDORSLUG#${slug}`,
  slugSk: () => "META" as const,
  sessionPk: (token: string) => `MVENDORSESSION#${token}`,
  sessionSk: () => "META" as const,
  ledgerPk: (entryId: string) => `MVENDORLEDGER#${entryId}`,
  ledgerSk: () => "META" as const,
  ledgerPrefix: () => "MVENDORLEDGER#" as const,
  commissionsPk: () => "CONFIG#VENDOR_COMMISSIONS" as const,
  commissionsSk: () => "META" as const,
  agreementPk: () => "CONFIG#VENDOR_AGREEMENT" as const,
  agreementSk: () => "META" as const,
};

/**
 * Built-in catalog vendors (config table).
 * Separate from marketplace applicants (`MVENDOR#<vendorId>`).
 */
export const catalogVendorKeys = {
  pk: (vendorSlug: string) => `CATALOGVENDOR#${vendorSlug}`,
  sk: () => "META" as const,
  pkPrefix: () => "CATALOGVENDOR#" as const,
};

/** Vendor delivery coverage rules (config table). */
export const vendorCoverageKeys = {
  pk: (vendorSlug: string) => `VCOV#${vendorSlug}`,
  metaSk: () => "META" as const,
  areaSk: (areaId: string) => `SAREA#${areaId}`,
  areaPrefix: () => "SAREA#" as const,
};

// ---- email campaigns table (SES bulk marketing) ----
export const sesEmailKeys = {
  campaignPk: (campaignId: string) => `CAMPAIGN#${campaignId}`,
  campaignSk: () => "META" as const,
  recipientSk: (email: string) => `RECIPIENT#${email.trim().toLowerCase()}`,
  queueSk: (email: string) => `QUEUE#${email.trim().toLowerCase()}`,
  /** GSI1: list campaigns by createdAt */
  entityCampaignPk: () => "ENTITY#CAMPAIGN" as const,
  entityCampaignSk: (createdAt: string) => createdAt,
  /** GSI2: find due/scheduled campaigns */
  statusPk: (status: string) => `STATUS#${status}`,
  statusSk: (at: string) => at,
  /** Pending queue scan for worker */
  pendingQueuePk: () => "QUEUE#PENDING" as const,
  pendingQueueSk: (campaignId: string, email: string) => `${campaignId}#${email.trim().toLowerCase()}`,
  templatePk: (templateId: string) => `TEMPLATE#${templateId}`,
  templateSk: () => "META" as const,
  entityTemplatePk: () => "ENTITY#TEMPLATE" as const,
  entityTemplateSk: (createdAt: string) => createdAt,
  suppressPk: (email: string) => `SUPPRESS#${email.trim().toLowerCase()}`,
  suppressSk: () => "META" as const,
  entitySuppressPk: () => "ENTITY#SUPPRESS" as const,
  entitySuppressSk: (createdAt: string) => createdAt,
  /** Pending bounce events from Mailercloud webhook (processed by bounce-sync Lambda). */
  bounceEventPk: (id: string) => `BOUNCEEVT#${id}`,
  bounceEventSk: () => "META" as const,
  pendingBouncePk: () => "BOUNCE#PENDING" as const,
  pendingBounceSk: (createdAt: string, email: string) =>
    `${createdAt}#${email.trim().toLowerCase()}`,
  settingsPk: () => "SETTINGS#SES" as const,
  settingsSk: () => "META" as const,
  trackOpenPk: (token: string) => `TRACKOPEN#${token}`,
  trackClickPk: (token: string) => `TRACKCLICK#${token}`,
  trackSk: () => "META" as const,
  notifyPk: (id: string) => `NOTIFY#${id}`,
  notifySk: () => "META" as const,
  entityNotifyPk: () => "ENTITY#NOTIFY" as const,
  entityNotifySk: (createdAt: string) => createdAt,
  dailyCounterPk: (day: string) => `DAILY#${day}`,
  dailyCounterSk: () => "META" as const,
};

// ---- reminder emails table (checkout nudges for non-buyers) ----
export const reminderEmailKeys = {
  pk: (email: string) => `EMAIL#${email.trim().toLowerCase()}`,
  sk: () => "META" as const,
  /** GSI1: list by status (show | deleted) */
  statusPk: (status: "show" | "deleted") => `STATUS#${status}`,
  statusSk: (createdAt: string, email: string) => `${createdAt}#${email.trim().toLowerCase()}`,
};

/**
 * Personal gifting assistant — user data lives on the customers table
 * (`USER#<id>` / `RECIPIENT#` …). Plans, settings, reminder queues and
 * admin indexes live on the config table (same PK/SK pattern as expenses).
 */
export const giftingKeys = {
  settings: { pk: "CONFIG#GIFTING", sk: "META" as const },
  analytics: { pk: "GIFTANALYTICS", sk: "META" as const },

  planPk: (planId: string) => `SUBPLAN#${planId}`,
  planSk: () => "META" as const,
  entityPlanPk: () => "ENTITY#SUBPLAN" as const,
  entityPlanSk: (sortOrder: number, planId: string) =>
    `${String(Math.max(0, sortOrder)).padStart(4, "0")}#${planId}`,

  recipientSk: (recipientId: string) => `RECIPIENT#${recipientId}`,
  recipientPrefix: () => "RECIPIENT#" as const,
  occasionSk: (occasionId: string) => `OCCASION#${occasionId}`,
  occasionPrefix: () => "OCCASION#" as const,
  subscriptionSk: () => "SUBSCRIPTION" as const,
  historySk: (historyId: string) => `GIFTHISTORY#${historyId}`,
  historyPrefix: () => "GIFTHISTORY#" as const,
  loyaltySk: () => "LOYALTY" as const,
  loyaltyTxSk: (txId: string) => `LOYALTYTX#${txId}`,
  loyaltyTxPrefix: () => "LOYALTYTX#" as const,
  streakSk: () => "STREAK" as const,
  messageSk: (messageId: string) => `GIFTMESSAGE#${messageId}`,
  messagePrefix: () => "GIFTMESSAGE#" as const,
  prefsSk: () => "GIFTPREFS" as const,
  reminderSk: (reminderId: string) => `REMINDER#${reminderId}`,
  reminderPrefix: () => "REMINDER#" as const,

  entityRecipientPk: () => "ENTITY#RECIPIENT" as const,
  entityOccasionPk: () => "ENTITY#OCCASION" as const,
  entitySubscriptionPk: () => "ENTITY#SUBSCRIPTION" as const,
  entityReminderPk: () => "ENTITY#REMINDER" as const,
  entityHistoryPk: () => "ENTITY#GIFTHISTORY" as const,
  entityNotifyPk: () => "ENTITY#GIFTNOTIFY" as const,
  reminderQueuePk: () => "QUEUE#GIFTREMINDER" as const,
  reminderTokenPk: (token: string) => `REMINDERTOKEN#${token}`,
  reminderTokenSk: () => "META" as const,
  notifyLogPk: (logId: string) => `GIFTNOTIFY#${logId}`,
  notifyLogSk: () => "META" as const,
};

/** Pending-payment reminder unsubscribe list (dedicated table). */
export const pendingPaymentUnsubKeys = {
  pk: (email: string) => `EMAIL#${email.trim().toLowerCase()}`,
  sk: () => "META" as const,
};

/**
 * Legacy single-table helpers — retained only for the one-time migration script
 * that reads the old `blossompot-{env}` table. Do not use in handlers.
 */
export const legacyKeys = {
  userPk: (userId: string) => `USER#${userId}`,
  orderSkPrefix: () => "ORDER#",
};
