/**
 * Fill blank product descriptions only.
 *
 * A description is blank when it is null, missing, or whitespace.
 * Existing non-empty descriptions are never written.
 *
 * Usage:
 *   node scripts/fill-missing-product-descriptions.mjs
 *   node scripts/fill-missing-product-descriptions.mjs --apply
 *
 * Reads AWS credentials from the environment. Defaults to blossompot-products-dev.
 * Pass --table blossompot-products-prod to scan production as well.
 */
import { writeFileSync } from "fs";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";

const APPLY = process.argv.includes("--apply");
const tableArg = process.argv.indexOf("--table");
const TABLE =
  tableArg >= 0 && process.argv[tableArg + 1]
    ? process.argv[tableArg + 1]
    : process.env.PRODUCTS_TABLE || "blossompot-products-dev";
const REGION = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1";
const REPORT = new URL("./data/missing-description-updates.json", import.meta.url);

const CATEGORY_LABEL = {
  flowers: "flower",
  "gift-hampers": "gift hamper",
  plants: "plant",
  combos: "combination gift",
  mugs: "mug",
  chocolates: "chocolate",
  "wine-hampers": "wine hamper",
  cakes: "cake",
  sweets: "sweet",
  "personalized-gifts": "personalised gift",
  "home-decor": "home decor",
  "soft-toys": "toy",
  "water-bottles": "water bottle",
  "rakhi-with-chocolates": "rakhi",
  "rakhi-with-sweets": "rakhi",
  "rakhi-with-dry-fruits": "rakhi",
  "dry-fruits": "dry fruit",
  cushions: "cushion",
  rakhi: "rakhi",
  jewelry: "jewelry",
};

const PART_RULES = [
  [/\bone dozen\b/i, "one dozen"],
  [/\btwo dozen\b/i, "two dozen"],
  [/\b50\s+red\s+roses\b/i, "50 red roses"],
  [/\b18\s+red\s+roses\b/i, "18 red roses"],
  [/\b12\s+beers\b/i, "12 beers"],
  [/\b20\s+stems\b/i, "20 stems"],
  [/\b10\s+pcs\b/i, "10 pieces"],
  [/\b20\s+pieces\b/i, "20 pieces"],
  [/\b340\s+gms\b/i, "340 g"],
  [/\b1\s+kg\b/i, "1 kg"],
  [/\bset of\s+2\b/i, "a set of 2"],
  [/\bset of\s+9\b/i, "a set of 9"],
  [/\b2\s*-?\s*layer\b/i, "two layers"],
  [/\b3\s*-?\s*layer\b/i, "three layers"],
  [/\b2\s*-?\s*photo\b/i, "two photos"],
  [/\btriple chocolate\b/i, "triple chocolate"],
  [/\bred velvet\b/i, "red velvet"],
  [/\bchocolate chip\b/i, "chocolate chip"],
  [/\bcookies and cream\b/i, "cookies and cream"],
  [/\bgluten[- ]free\b/i, "gluten-free ingredients"],
  [/\bpreserved\b/i, "preserved roses"],
  [/\beternal roses?\b/i, "eternal roses"],
  [/\bheart[- ]shaped\b/i, "a heart shape"],
  [/\bheart bamboo\b/i, "heart-shaped bamboo"],
  [/\bsheet cake\b/i, "a sheet cake"],
  [/\bcheesecake\b/i, "cheesecake"],
  [/\bcupcakes?\b/i, "cupcakes"],
  [/\bcake pops?\b/i, "cake pops"],
  [/\bbrownies?\b/i, "brownies"],
  [/\bcookies?\b/i, "cookies"],
  [/\bvanilla\b/i, "vanilla"],
  [/\bstrawberry|strawberries\b/i, "strawberry"],
  [/\bcoconut\b/i, "coconut"],
  [/\bcarrot\b/i, "carrot"],
  [/\btiramisu\b/i, "tiramisu"],
  [/\bcinnamon\b/i, "cinnamon"],
  [/\bpumpkin\b/i, "pumpkin"],
  [/\bkey lime\b/i, "key lime"],
  [/\beggnog\b/i, "eggnog"],
  [/\bmango\b/i, "mango"],
  [/\bmixed flowers?\b/i, "mixed flowers"],
  [/\bsunflowers?\b/i, "sunflowers"],
  [/\btulips?\b/i, "tulips"],
  [/\bdaisies|daisy\b/i, "daisies"],
  [/\bhydrangeas?\b/i, "hydrangeas"],
  [/\borchids?\b/i, "orchids"],
  [/\blilies|lily\b/i, "lilies"],
  [/\broses?\b/i, "roses"],
  [/\bsucculents?\b/i, "a succulent"],
  [/\bbamboo\b/i, "bamboo"],
  [/\bferrero rocher\b/i, "Ferrero Rocher"],
  [/\bferrero\b/i, "Ferrero"],
  [/\bgodiva\b/i, "Godiva"],
  [/\blindor\b/i, "Lindor"],
  [/\blindt\b/i, "Lindt"],
  [/\boreos?\b/i, "Oreos"],
  [/\bkaju katli\b/i, "kaju katli"],
  [/\bkaju roll\b/i, "kaju roll"],
  [/\bsoan papdi\b/i, "soan papdi"],
  [/\bgulab jamun\b/i, "gulab jamun"],
  [/\bladdoo\b/i, "laddoo"],
  [/\bdodha\b/i, "dodha barfi"],
  [/\brasgulla\b/i, "rasgulla"],
  [/\bmilk\s?cake\b/i, "milk cake"],
  [/\bpeda\b/i, "peda"],
  [/\bgujiya\b/i, "gujiya"],
  [/\balmonds?\b/i, "almonds"],
  [/\bcashews?\b/i, "cashews"],
  [/\bpistachios?|pista\b/i, "pistachios"],
  [/\bdry fruits?\b/i, "dry fruits"],
  [/\bgreeting card\b/i, "a greeting card"],
  [/\bdiyas?\b/i, "diyas"],
  [/\broli\b/i, "roli"],
  [/\bchawal\b/i, "chawal"],
  [/\bchampagne\b/i, "champagne"],
  [/\bcabernet\b/i, "Cabernet"],
  [/\bchardonnay\b/i, "Chardonnay"],
  [/\bmoscato\b/i, "Moscato"],
  [/\bbeers?\b/i, "beer"],
  [/\bred wine\b/i, "red wine"],
  [/\bwhite wine\b/i, "white wine"],
  [/\bwine\b/i, "wine"],
  [/\bchocolates?\b/i, "chocolate"],
  [/\bsnacks?\b/i, "snacks"],
  [/\bcheese\b/i, "cheese"],
  [/\bcoffee\b/i, "coffee"],
  [/\btea\b/i, "tea"],
  [/\bfruit\b/i, "fruit"],
  [/\bnuts?\b/i, "nuts"],
  [/\brakhis?\b/i, "a rakhi"],
  [/\bteddy|stuffed bear\b/i, "a teddy bear"],
  [/\bballoon\b/i, "a balloon"],
  [/\bnecklace\b/i, "a necklace"],
  [/\bceramic\b/i, "ceramic"],
  [/\bleds?\b/i, "LED lighting"],
  [/\bnotebook\b/i, "a notebook"],
  [/\bpen set|\bpen\b/i, "a pen"],
  [/\blego\b/i, "LEGO"],
  [/\bhot\s?wheels\b/i, "Hot Wheels"],
  [/\btransformers\b/i, "Transformers"],
  [/\bganesha\b|\bganesh\b/i, "a Ganesha idol"],
  [/\blaxmi\b/i, "a Laxmi figure"],
  [/\bdurga\b/i, "a Durga idol"],
  [/\bhanuman\b/i, "a Hanuman idol"],
  [/\bvishnu\b/i, "a Vishnu idol"],
  [/\bkrishna\b/i, "Krishna"],
  [/\bspider[- ]?man\b/i, "Spider-Man"],
  [/\bmickey mouse\b/i, "Mickey Mouse"],
  [/\bminnie mouse\b/i, "Minnie Mouse"],
  [/\bhello kitty\b/i, "Hello Kitty"],
  [/\bfrozen theme\b/i, "a Frozen theme"],
  [/\bsuperman\b/i, "Superman"],
  [/\bspa\b/i, "a spa theme"],
  [/\bphoto\b/i, "a photo"],
];

function wordCount(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function joinList(items) {
  const list = [...new Set(items)];
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(", ")}, and ${list[list.length - 1]}`;
}

function detectionText(name) {
  return name
    .replace(/\bchampagne pink\b/gi, "champagnepink")
    .replace(/\brose wine\b/gi, "rosewine")
    .replace(/\bchoocolate\b/gi, "chocolate");
}

function pruneParts(parts) {
  const lower = parts.map((part) => part.toLowerCase());
  return parts.filter((part, index) => {
    const value = part.toLowerCase();
    return !lower.some(
      (other, otherIndex) =>
        otherIndex !== index && other !== value && other.includes(value) && other.length > value.length
    );
  });
}

function detectParts(name) {
  const source = detectionText(name);
  const found = [];
  if (/\brose wine\b/i.test(name)) found.push("rose wine");
  if (/\bchampagne pink\b/i.test(name)) found.push("champagne pink roses");
  if (/\borganic\b/i.test(name) && /\bfruit\b/i.test(name)) found.push("organic fruit");
  if (/\bdozen\b/i.test(name) && !/\b(one|two) dozen\b/i.test(name)) found.push("a dozen");
  for (const [re, phrase] of PART_RULES) {
    if (re.test(source)) found.push(phrase);
  }
  if (/\bphoto\b/i.test(name) && /\b2\s*-?\s*photo\b/i.test(name)) {
    return pruneParts(found.filter((part) => part !== "a photo"));
  }
  return pruneParts([...new Set(found)]);
}

function detectOccasion(name) {
  const n = name.toLowerCase();
  if (/\brakhi\b|\braksha\b/.test(n)) return "Raksha Bandhan";
  if (/\bvalentines?\b/.test(n)) return "Valentine's Day";
  if (/\bmothers?\b/.test(n)) return "Mother's Day";
  if (/\bfathers?\b/.test(n)) return "Father's Day";
  if (/\bchristmas\b/.test(n)) return "Christmas";
  if (/\beaster\b/.test(n)) return "Easter";
  if (/\bholi\b/.test(n)) return "Holi";
  if (/\bramadan\b/.test(n)) return "Ramadan";
  if (/\bthanksgiving\b/.test(n)) return "Thanksgiving";
  if (/\banniversary\b/.test(n)) return "anniversaries";
  if (/\bbirthday\b/.test(n)) return "birthdays";
  if (/\bcongrats\b/.test(n)) return "congratulations";
  if (/\bthank you\b/.test(n)) return "thank-you gifts";
  if (/\bwedding\b/.test(n)) return "weddings";
  if (/\bkarwa/.test(n)) return "Karwa Chauth";
  return "";
}

function detectForm(name, category) {
  const n = detectionText(name).toLowerCase();
  const flower = /bouquet|blooms|arrangement|eternal rose|preserved|roses|lilies|orchid|sunflower|tulip|hydrangea|dais/.test(n);
  const drink = /rosewine|\bwine\b|\bchampagne\b|beer|cabernet|chardonnay|moscato|vodka/.test(n);
  const paired = flower && (drink || /chocolate|cake|teddy|balloon|necklace|ferrero|lindt|godiva/.test(n));
  if (/preserved|eternal rose/.test(n) && /rose/.test(n)) return "floral arrangement";
  if (/cookie/.test(n) && !/hamper|basket/.test(n)) return "cookie gift";
  if (/mug/.test(n)) return "mug";
  if (/cushion/.test(n)) return "cushion";
  if (category === "water-bottles" || /water bottle/.test(n)) return "water bottle";
  if (/notebook/.test(n)) return "notebook gift";
  if (/rakhi/.test(n)) return "rakhi gift";
  if (/necklace/.test(n)) return "necklace";
  if (paired && !/bouquet/.test(n)) return "gift combination";
  if (/bouquet/.test(n) && paired) return "flower and gift combination";
  if (/bouquet/.test(n)) return "flower bouquet";
  if (/arrangement|eternal rose|preserved/.test(n) && flower) return "floral arrangement";
  if (/cake pop|cupcake|cheesecake|brownie|sheet cake|\bcake\b/.test(n) && !/hamper|basket/.test(n)) return "cake";
  if (/succulent|bamboo|sansevieria|hoya|\bplant\b/.test(n) && !/bouquet/.test(n)) return "plant gift";
  if (/hamper|basket|crate|platter|tower/.test(n) || category === "gift-hampers" || category === "wine-hampers") {
    return "gift hamper";
  }
  if (category === "flowers" || flower) return "flower gift";
  if (category === "chocolates" || /chocolate|ferrero|godiva|lindt/.test(n)) return "chocolate gift";
  if (category === "sweets") return "sweet gift";
  if (category === "plants") return "plant gift";
  if (category === "soft-toys" || /lego|toy|bear|transformers|hot\s?wheels|truck/.test(n)) return "toy";
  if (category === "home-decor") return "home decor gift";
  if (category === "cushions") return "cushion";
  if (category === "mugs") return "mug";
  if (category === "cakes") return "cake";
  if (category === "jewelry") return "jewelry gift";
  if (category === "personalized-gifts") return "personalised gift";
  if (category === "combos") return "gift combination";
  return CATEGORY_LABEL[category] || "gift";
}

function colorsIn(name) {
  const found = name.match(
    /\b(red|pink|white|yellow|purple|blue|lavender|orange|gold|golden|blush|pastel|rainbow|black|green|scarlet)\b/gi
  );
  if (!found) return [];
  return [...new Set(found.map((c) => c.toLowerCase()))];
}

function hash(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick(seed, options) {
  return options[hash(seed) % options.length];
}

function occasionLine(name, form, occasion) {
  if (occasion === "Raksha Bandhan" || form === "rakhi gift") {
    return "It is a Raksha Bandhan gift, chosen when a rakhi is the way you want to mark the day.";
  }
  if (occasion) return `It is a natural choice for ${occasion}.`;
  const n = name.toLowerCase();
  if (/\bred\b/.test(n) && /rose/.test(n) && !/rose wine/.test(n)) {
    return "Red roses make it a romantic gift for anniversaries, Valentine's Day, and other love-themed occasions.";
  }
  const lines = {
    "flower bouquet": [
      "It suits birthdays, thank-yous, and other days when flowers are the gift.",
      "Send it for a birthday, a thank-you, or any moment that calls for flowers.",
    ],
    "flower gift": [
      "It suits birthdays, thank-yous, and other days when flowers are the gift.",
      "It works for birthdays and other cheerful occasions that call for flowers.",
    ],
    "floral arrangement": [
      "It suits romantic gifts, thank-yous, and celebrations where a floral arrangement is the present.",
    ],
    cake: ["It is a celebration cake for birthdays and other parties."],
    "gift hamper": [
      "It suits celebrations, thank-yous, and hosting, when a hamper is easier to give than a single item.",
      "Choose it for celebrations and thank-yous when you want a ready gift set.",
    ],
    "gift combination": [
      "It suits celebrations when you want the pieces named here given together.",
    ],
    "flower and gift combination": [
      "It suits celebrations when flowers and the other named piece belong in one gift.",
    ],
    mug: ["It suits birthdays, thank-yous, and everyday gifts at home."],
    cushion: ["It suits birthdays and personal gifts for the home."],
    "water bottle": ["It suits everyday gifting and personal presents at home."],
    "notebook gift": ["It suits thank-yous, desk gifts, and personal presents."],
    "plant gift": ["It suits birthdays and thoughtful gifts for someone who keeps plants at home."],
    "chocolate gift": ["It suits celebrations and thank-yous when chocolate is the treat."],
    "sweet gift": ["It suits festive gifting, celebrations, and thank-yous."],
    "cookie gift": ["It suits celebrations, thank-yous, and sharing something sweet."],
    toy: [
      /birthday|kids|hello kitty|mickey|minnie|spider|krishna/i.test(name)
        ? "It suits birthday gifting when this theme matches the recipient."
        : "It suits a gift for someone who likes the toy named here.",
    ],
    necklace: ["It suits romantic gifts and other special occasions."],
    "jewelry gift": ["It suits romantic gifts and other special occasions."],
    "home decor gift": ["It suits festive gifts and presents for the home."],
  };
  const options = lines[form] || ["It suits celebrations and thank-you gifting."];
  return pick(name + form, options);
}

function finish(name, sentences) {
  let text = sentences.filter(Boolean).join(" ");
  const extras = [
    pick(`${name}:a`, [
      "The details written in the product name are the details this gift is built around.",
      "Everything described here comes from the product name, so the gift matches that wording.",
      "The product name is what sets this gift apart from similar choices.",
    ]),
    pick(`${name}:b`, [
      "It is a straightforward present when you want this exact product.",
      "Choose it when the name matches the person you are gifting.",
      "It is ready to give once you have chosen this product.",
    ]),
    pick(`${name}:c`, [
      "That keeps the gift specific and easy to understand before you order.",
      "The result is a clear, name-matched gift rather than a vague assortment.",
    ]),
  ];
  let index = 0;
  while (wordCount(text) < 60 && index < extras.length) {
    text = `${text} ${extras[index]}`;
    index += 1;
  }
  return text.replace(/\s+/g, " ").trim();
}

export function describeProduct(product) {
  const name = String(product.name || product.slug || "").replace(/\s+/g, " ").trim();
  const category = String(product.categorySlug || "");
  const form = detectForm(name, category);
  const parts = detectParts(name);
  const colors = colorsIn(name).filter((color) => !parts.some((part) => part.toLowerCase().includes(color)));
  const features = [...parts];
  if (colors.length && !/champagne pink/.test(features.join(" "))) features.push(joinList(colors));
  const featureText = joinList(features);
  const occasion = detectOccasion(name);
  const personalised = /\b(personalised|personalized|custom)\b/i.test(name);
  const tier = (name.match(/\b(regular|premium|deluxe)\b/i) || [])[1];
  const tierLine = tier ? `This is the ${tier[0].toUpperCase()}${tier.slice(1).toLowerCase()} version named in the product title.` : "";
  const personalLine = personalised
    ? /\bphoto\b/i.test(name)
      ? "Personalisation uses a photo, as the product name states."
      : "The product name marks it as personalised, so the gift includes a custom detail for the recipient."
    : "";
  const why = occasionLine(name, form, occasion);

  if (form === "floral arrangement" && /rose/i.test(name)) {
    const dozen = /\bdozen\b/i.test(name) ? "a dozen " : "";
    const color = /champagne pink/i.test(name) ? "champagne pink " : "";
    const preserved = /preserved/i.test(name) ? "preserved " : "";
    const what = `${name} is a floral arrangement of ${dozen}${preserved}${color}roses.`;
    return finish(name, [what, tierLine, why, "The rose style and colour are the ones written in the product name."]);
  }
  if (form === "flower bouquet" || form === "flower gift" || form === "floral arrangement") {
    const what = featureText
      ? `${name} is a ${form} of ${featureText}.`
      : `${name} is a ${form}.`;
    const gathered = form === "flower bouquet" ? "The blooms are gathered into one bouquet." : "";
    return finish(name, [what, tierLine, gathered, why]);
  }
  if (form === "flower and gift combination" || form === "gift combination") {
    const what = featureText
      ? `${name} brings together ${featureText} in one gift.`
      : `${name} is a ${form}.`;
    return finish(name, [what, personalLine, why, "The pieces in the gift are the ones written in the product name."]);
  }
  if (form === "gift hamper") {
    const what = featureText
      ? `${name} is a gift hamper built around ${featureText}.`
      : `${name} is a gift hamper.`;
    return finish(name, [
      what,
      tierLine,
      why,
      featureText
        ? "Those named pieces are what this hamper is built from."
        : "It is given as a hamper under this product name.",
    ]);
  }
  if (form === "cake") {
    const style = features.find((feature) =>
      ["a sheet cake", "cheesecake", "cupcakes", "cake pops", "brownies"].includes(feature)
    );
    const rest = features.filter((feature) => feature !== style);
    const what = style
      ? `${name} is ${style.startsWith("a ") ? style : `a serving of ${style}`}${rest.length ? ` with ${joinList(rest)}` : ""}.`
      : featureText
        ? `${name} is a cake with ${featureText}.`
        : `${name} is a cake.`;
    return finish(name, [what, personalLine, why, "The flavour and style are the ones written in the product name."]);
  }
  if (form === "cookie gift") {
    const what = /flower shape/i.test(name) && /butter cookies/i.test(name)
      ? `${name} is an assortment of butter cookies shaped like flowers.`
      : featureText
        ? `${name} is a gift of ${featureText}.`
        : `${name} is a cookie gift.`;
    return finish(name, [what, why, "The cookie style is the one named on the product."]);
  }
  if (form === "plant gift") {
    const what = featureText ? `${name} is a plant gift of ${featureText}.` : `${name} is a plant gift.`;
    return finish(name, [what, why, "The plant is the variety named on the product."]);
  }
  if (form === "mug") {
    const what = /2\s*-?\s*photo/i.test(name) && /ceramic/i.test(name)
      ? `${name} is a ceramic mug personalised with two photos.`
      : featureText
        ? `${name} is a mug with ${featureText}.`
        : `${name} is a mug.`;
    return finish(name, [what, /2\s*-?\s*photo/i.test(name) ? "" : personalLine, why, "It is a drinkware gift."]);
  }
  if (form === "cushion") {
    const what = featureText ? `${name} is a cushion with ${featureText}.` : `${name} is a cushion.`;
    return finish(name, [what, personalLine, why, "It is a soft home gift under this product name."]);
  }
  if (form === "rakhi gift") {
    const rakhiFeatures = features.filter((feature) => feature !== "a rakhi");
    const what = rakhiFeatures.length
      ? `${name} is a rakhi gift with ${joinList(rakhiFeatures)}.`
      : `${name} is a rakhi gift.`;
    return finish(name, [what, why, "The rakhi design is the one named on the product."]);
  }
  if (form === "chocolate gift" || form === "sweet gift") {
    const noun = form === "chocolate gift" ? "chocolate gift" : "sweet gift";
    const what = featureText ? `${name} is a ${noun} of ${featureText}.` : `${name} is a ${noun}.`;
    return finish(name, [what, why, "The treat is the one named on the product."]);
  }
  if (form === "toy") {
    const what = featureText ? `${name} is a toy gift featuring ${featureText}.` : `${name} is a toy gift.`;
    return finish(name, [what, why]);
  }
  if (form === "necklace" || form === "jewelry gift") {
    const what = /cross pave/i.test(name) ? `${name} is a cross pave necklace.` : `${name} is a ${form}.`;
    return finish(name, [what, why, "The design is the one written in the product name."]);
  }
  if (form === "water bottle" || form === "notebook gift") {
    const cleaned = features.filter((feature) => !/necklace|notebook|pen/.test(feature) || form === "notebook gift");
    const what = cleaned.length && form !== "notebook gift"
      ? `${name} is a ${form} with ${joinList(cleaned)}.`
      : `${name} is a ${form}${form === "notebook gift" && /pen/.test(name) ? " with a pen" : ""}.`;
    return finish(name, [what, personalLine, why]);
  }
  if (form === "home decor gift") {
    const what = featureText ? `${name} is a home gift featuring ${featureText}.` : `${name} is a home decor gift.`;
    return finish(name, [what, why, "The decor piece is the one named on the product."]);
  }
  const what = featureText ? `${name} is a ${form} featuring ${featureText}.` : `${name} is a ${form}.`;
  return finish(name, [what, personalLine, tierLine, why]);
}

function isBlank(value) {
  return value == null || (typeof value === "string" && value.trim() === "");
}

function qualityIssues(products) {
  const issues = [];
  const seen = new Map();
  const banned = [
    "organic",
    "handmade",
    "hand-made",
    "fresh",
    "imported",
    "same-day",
    "same day",
    "free shipping",
    "guaranteed",
    "luxury",
    "deluxe",
    "premium",
    "artisanal",
    "gourmet",
  ];
  for (const row of products) {
    const text = row.description;
    const name = row.name.toLowerCase();
    const count = wordCount(text);
    if (count < 55 || count > 125) issues.push({ slug: row.slug, issue: `words:${count}` });
    if (/confirmed detail|not claimed|named above|title points|as the title states and/i.test(text)) {
      issues.push({ slug: row.slug, issue: "meta-copy" });
    }
    const key = text;
    if (seen.has(key)) issues.push({ slug: row.slug, issue: `duplicate-of:${seen.get(key)}` });
    else seen.set(key, row.slug);
    for (const word of banned) {
      const re = new RegExp(`\\b${word.replace(" ", "\\s+")}\\b`, "i");
      if (re.test(text) && !re.test(name)) issues.push({ slug: row.slug, issue: `banned:${word}` });
    }
  }
  return issues;
}

async function scanProducts(doc) {
  const products = [];
  let lastKey;
  do {
    const page = await doc.send(
      new ScanCommand({
        TableName: TABLE,
        ExclusiveStartKey: lastKey,
        ProjectionExpression: "PK, SK, slug, #n, description, categorySlug",
        ExpressionAttributeNames: { "#n": "name" },
      })
    );
    for (const item of page.Items || []) {
      if (!String(item.PK || "").startsWith("PRODUCT#")) continue;
      if (item.SK && item.SK !== "META") continue;
      products.push(item);
    }
    lastKey = page.LastEvaluatedKey;
  } while (lastKey);
  return products;
}

async function applyUpdates(doc, rows) {
  let updated = 0;
  let skipped = 0;
  const failed = [];
  const batchSize = 12;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (row) => {
        try {
          await doc.send(
            new UpdateCommand({
              TableName: TABLE,
              Key: { PK: `PRODUCT#${row.slug}`, SK: "META" },
              UpdateExpression: "SET description = :next",
              ConditionExpression:
                "attribute_exists(PK) AND (attribute_not_exists(description) OR description = :prev)",
              ExpressionAttributeValues: {
                ":next": row.description,
                ":prev": row.previousDescription ?? "",
              },
            })
          );
          updated += 1;
        } catch (err) {
          if (err.name === "ConditionalCheckFailedException") {
            skipped += 1;
            return;
          }
          failed.push({ slug: row.slug, error: String(err.message || err).slice(0, 240) });
        }
      })
    );
    if ((i + batch.length) % 120 === 0 || i + batch.length === rows.length) {
      console.log(`progress ${Math.min(i + batch.length, rows.length)}/${rows.length}`);
    }
  }
  return { updated, skipped, failed };
}

async function main() {
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }));
  const products = await scanProducts(doc);
  const withDescription = products.filter((item) => !isBlank(item.description));
  const missing = products.filter((item) => isBlank(item.description));
  const rows = missing.map((item) => ({
    slug: item.slug || String(item.PK).replace(/^PRODUCT#/, ""),
    name: item.name || "",
    categorySlug: item.categorySlug || "",
    previousDescription: typeof item.description === "string" ? item.description : null,
    description: describeProduct(item),
  }));
  const issues = qualityIssues(rows);
  const report = {
    generatedAt: new Date().toISOString(),
    table: TABLE,
    applied: false,
    totalProducts: products.length,
    alreadyDescribed: withDescription.length,
    missing: rows.length,
    qualityIssueCount: issues.length,
    qualityIssues: issues.slice(0, 40),
    updates: rows,
  };
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  const counts = rows.map((row) => wordCount(row.description));
  console.log(
    JSON.stringify({
      table: TABLE,
      totalProducts: products.length,
      alreadyDescribed: withDescription.length,
      missing: rows.length,
      qualityIssueCount: issues.length,
      wordMin: counts.length ? Math.min(...counts) : 0,
      wordMax: counts.length ? Math.max(...counts) : 0,
      sampleIssues: issues.slice(0, 12),
    })
  );
  if (!APPLY) {
    console.log("dry-run only");
    return;
  }
  if (issues.length) {
    console.error("refusing to apply while quality issues remain");
    process.exit(1);
  }
  const result = await applyUpdates(doc, rows);
  report.applied = true;
  report.result = result;
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(result));
}

const isDirectRun = process.argv[1] && process.argv[1].includes("fill-missing-product-descriptions");
if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
