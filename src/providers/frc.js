const axios = require("axios");
const convert = require("xml-js");

const BASE_URL_TEMPLATE = "https://www.floatrates.com/daily/{base}.xml";

function buildUrl(baseCurrency, overrideUrl) {
  if (overrideUrl) return overrideUrl;
  return BASE_URL_TEMPLATE.replace("{base}", baseCurrency.toLowerCase());
}

function parseChannel(xml) {
  const data = convert.xml2js(xml, { compact: true, spaces: 2 });
  const channel = data.channel;
  if (!channel) {
    throw new Error("Unexpected FloatRates XML structure");
  }
  const items = channel.item;
  const collection = Array.isArray(items) ? items : items ? [items] : [];
  const rates = {};
  for (const entry of collection) {
    const code = entry?.targetCurrency?._text;
    const rate = entry?.exchangeRate?._text;
    if (!code || !rate) continue;
    rates[code.toUpperCase()] = Number(rate);
  }
  const pubDate = channel.pubDate?._text || channel.lastBuildDate?._text;
  return { rates, pubDate };
}

async function fetchRates(baseCurrency = "EUR", options = {}) {
  const base = baseCurrency.toUpperCase();
  const { url, fetcher } = options;
  const requestUrl = buildUrl(base, url);

  const request =
    typeof fetcher === "function"
      ? fetcher(requestUrl)
      : axios.get(requestUrl, {
          headers: {
            accept: "application/xml",
          },
        }).then((response) => {
          if (response.status !== 200) {
            throw new Error(
              `Currency fetch error ${response.status}: ${response.statusText}`,
            );
          }
          return response.data;
        });

  const xml = await request;
  const { rates, pubDate } = parseChannel(xml);
  rates[base] = 1;

  const timestamp = pubDate ? new Date(pubDate) : new Date();
  const date = Number.isNaN(timestamp.getTime())
    ? new Date().toISOString().slice(0, 10)
    : timestamp.toISOString().slice(0, 10);

  return {
    status: "OK",
    fetchedAt: new Date().toISOString(),
    source: requestUrl,
    date,
    base,
    rates,
  };
}

module.exports = {
  fetchRates,
};
