#!/usr/bin/env node

const fetcher = require("..");

function usage() {
  console.error("Usage: node test-currency.js <ecb|frc|oxr> [currency]");
  process.exit(1);
}

async function run() {
  const provider = (process.argv[2] || "").toLowerCase();
  if (!provider || !["ecb", "frc", "oxr"].includes(provider)) {
    usage();
  }

  const targetCurrency = (process.argv[3] || "NOK").toUpperCase();

  const baseCurrency = provider === "oxr" ? "USD" : "EUR";
  const options =
    provider === "oxr"
      ? {
          appId: process.env.OXR_TOKEN,
        }
      : {};

  if (provider === "oxr" && !options.appId) {
    console.error("Missing OXR_TOKEN environment variable for oxr provider");
    process.exit(1);
  }

  try {
    const currencies = await fetcher.fetchCurrencies(provider, baseCurrency, options);
    const single = await fetcher.fetchCurrency(provider, targetCurrency, baseCurrency, options);
    console.log(JSON.stringify({ provider, baseCurrency, currencies, single }, null, 2));
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

run();
