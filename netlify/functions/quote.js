/**
 * Netlify Serverless Function: /.netlify/functions/quote
 * Proxies 0x Allowance Holder swap quotes on the server so ZEROX_API_KEY
 * stays secret, and attaches Oren DEX's EVM fee recipient and fee percentage.
 */
export async function handler(event) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, 0x-api-key'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  const rawQs = event.rawQueryString || '';
  const params = new URLSearchParams(rawQs);

  const apiKey = (process.env.ZEROX_API_KEY || '').trim();
  const feeRecipient = (process.env.FEE_RECIPIENT_EVM || '0x705ab270a050bb6c1813166c08ce8d0581cb12fc').trim();
  const feeBps = Number(process.env.SWAP_FEE_BPS || '25');

  if (!apiKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'ZEROX_API_KEY is not configured in Netlify environment variables.'
      })
    };
  }

  if (feeRecipient && Number.isFinite(feeBps) && feeBps > 0) {
    if (!params.has('feeRecipient')) {
      params.set('feeRecipient', feeRecipient);
    }
    if (!params.has('sellTokenPercentageFee')) {
      params.set('sellTokenPercentageFee', String(feeBps / 10000));
    }
  }

  try {
    const upstreamUrl = `https://api.0x.org/swap/allowance-holder/quote?${params.toString()}`;
    const res = await fetch(upstreamUrl, {
      headers: { '0x-api-key': apiKey }
    });
    const text = await res.text();

    return {
      statusCode: res.status,
      headers,
      body: text
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({
        error: err?.message || 'Upstream 0x quote request failed.'
      })
    };
  }
}
